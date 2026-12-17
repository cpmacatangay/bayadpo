/* global PerformanceObserver, URL, requestAnimationFrame, window */
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.BAYADPO_BASE_URL ?? "http://127.0.0.1:5173";
const groupId = process.argv[2] ?? process.env.PERF_GROUP_ID;
if (!groupId) {
  console.error("Usage: node scripts/perf-browser.mjs <group-id>");
  process.exit(1);
}
const outDir = process.env.BAYADPO_OUT_DIR ?? ".taste-skill/perf";
await mkdir(outDir, { recursive: true });

const LOAD_SAMPLES = 5;
const INTERACTION_SAMPLES = 5;

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

function summary(values) {
  return {
    p50: Number(percentile(values, 50).toFixed(1)),
    p95: Number(percentile(values, 95).toFixed(1)),
    min: Number(Math.min(...values).toFixed(1)),
    max: Number(Math.max(...values).toFixed(1))
  };
}

const browser = await chromium.launch({
  executablePath:
    process.env.BAYADPO_CHROME ??
    (process.platform === "win32"
      ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
      : "/usr/bin/google-chrome"),
  headless: true,
  args: ["--no-sandbox"]
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  hasTouch: true,
  isMobile: true,
  serviceWorkers: "block"
});
await context.addInitScript(() => {
  window.__longTasks = [];
  if (!("PerformanceObserver" in window)) return;
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.__longTasks.push(entry.duration);
    }).observe({ entryTypes: ["longtask"] });
  } catch {
    // longtask is Chromium-only; leave the list empty elsewhere.
  }
});
const page = await context.newPage();
const consoleErrors = [];
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text());
});

async function settlePaint() {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      })
  );
}

async function resetLongTasks() {
  await page.evaluate(() => {
    window.__longTasks = [];
  });
}

async function readLongTasks() {
  return page.evaluate(() => {
    const tasks = window.__longTasks ?? [];
    return {
      count: tasks.length,
      totalMs: Math.round(tasks.reduce((sum, value) => sum + value, 0)),
      maxMs: Math.round(Math.max(0, ...tasks))
    };
  });
}

async function record(samples, action) {
  await resetLongTasks();
  const start = Date.now();
  await action();
  await settlePaint();
  const ms = Date.now() - start;
  await page.waitForTimeout(25);
  samples.push({ ms, ...(await readLongTasks()) });
}

await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await page.locator("#signin-email").fill("ada@bayadpo.test");
await page.locator("#signin-password").fill("BayadPo123!");
await page.getByRole("button", { name: "Sign in", exact: true }).click();
await page.waitForURL((url) => new URL(url).pathname === "/", { timeout: 15_000 });
await page.getByRole("heading", { name: /You're owed|You owe|All square/ }).waitFor();

const dashboardSamples = [];
const groupSamples = [];
for (let i = 0; i < LOAD_SAMPLES; i++) {
  await record(dashboardSamples, async () => {
    await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    await page.locator(`a[href="/groups/${groupId}"]`).waitFor({ state: "visible" });
  });
  await record(groupSamples, async () => {
    await page.goto(`${base}/groups/${groupId}`, { waitUntil: "domcontentloaded" });
    await page.locator(".group-hero").waitFor({ state: "visible" });
  });
}

const tabSwitchSamples = [];
const selectModeSamples = [];
for (let i = 0; i < INTERACTION_SAMPLES; i++) {
  await page.getByRole("button", { name: "Balances", exact: true }).click();
  await page.locator(".group-mobile-panel[data-active='true'] .group-hero").waitFor();
  await record(tabSwitchSamples, async () => {
    await page.getByRole("button", { name: "Expenses", exact: true }).click();
    await page.locator(".group-mobile-panel[data-active='true'] .expense-list").waitFor();
  });
  await record(selectModeSamples, async () => {
    await page.getByRole("button", { name: "Select", exact: true }).click();
    await page.locator(".expense-list--selecting").waitFor({ state: "visible" });
  });
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.locator(".expense-list--selecting").waitFor({ state: "detached" });
}

const expenseOpenSamples = [];
for (let i = 0; i < INTERACTION_SAMPLES; i++) {
  await page.goto(`${base}/groups/${groupId}`, { waitUntil: "domcontentloaded" });
  await page.locator(".group-hero").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Expenses", exact: true }).click();
  await page
    .locator(".group-mobile-panel[data-active='true'] .expense-row__link")
    .first()
    .waitFor();
  await record(expenseOpenSamples, async () => {
    await page
      .locator(".group-mobile-panel[data-active='true'] .expense-row__link")
      .first()
      .click();
    await page.getByRole("heading", { name: "Who owes what" }).waitFor();
  });
}

function longTasks(samples) {
  return {
    p50_count: percentile(
      samples.map((sample) => sample.count),
      50
    ),
    max_ms: Math.max(...samples.map((sample) => sample.maxMs))
  };
}

const report = {
  at: new Date().toISOString(),
  url: base,
  group_id: groupId,
  viewport: { width: 390, height: 844 },
  samples: { load: LOAD_SAMPLES, interaction: INTERACTION_SAMPLES },
  dashboard_ms: summary(dashboardSamples.map((sample) => sample.ms)),
  group_ms: summary(groupSamples.map((sample) => sample.ms)),
  tab_switch_ms: summary(tabSwitchSamples.map((sample) => sample.ms)),
  select_mode_ms: summary(selectModeSamples.map((sample) => sample.ms)),
  expense_open_ms: summary(expenseOpenSamples.map((sample) => sample.ms)),
  long_tasks: {
    dashboard: longTasks(dashboardSamples),
    group: longTasks(groupSamples),
    tab_switch: longTasks(tabSwitchSamples),
    select_mode: longTasks(selectModeSamples),
    expense_open: longTasks(expenseOpenSamples)
  },
  consoleErrors
};
await writeFile(`${outDir}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
