import { chromium } from "@playwright/test";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");
const base = process.env.BAYADPO_BASE_URL ?? "http://127.0.0.1:5173";
const outDir = process.env.BAYADPO_OUT_DIR ?? ".taste-skill/a11y";
await mkdir(outDir, { recursive: true });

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
  viewport: { width: 1440, height: 900 },
  serviceWorkers: "block"
});
const page = await context.newPage();
const reports = [];

async function scan(name) {
  await page.addScriptTag({ path: axePath });
  const result = await page.evaluate(async () => {
    return window.axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"]
      }
    });
  });
  reports.push({
    page: name,
    url: page.url(),
    violations: result.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.map((node) => ({
        target: node.target,
        failureSummary: node.failureSummary
      }))
    }))
  });
}

async function login() {
  await page.goto(`${base}/login`, { waitUntil: "networkidle" });
  await page.locator("#signin-email").fill("ada@bayadpo.test");
  await page.locator("#signin-password").fill("BayadPo123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(`${base}/`, { timeout: 15_000 });
  await page.getByRole("heading", { name: /You're owed|You owe|All square/ }).waitFor();
  await page.waitForTimeout(700);
}

await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await scan("login-1440");
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await scan("login-390");

await page.setViewportSize({ width: 1440, height: 900 });
await login();
await scan("home-1440");
await page.goto(`${base}/friends`, { waitUntil: "networkidle" });
await page.waitForTimeout(500);
await scan("friends-1440");
await page.goto(`${base}/activity`, { waitUntil: "networkidle" });
await page.waitForTimeout(500);
await scan("activity-1440");
await page.goto(`${base}/settings`, { waitUntil: "networkidle" });
await page.waitForTimeout(500);
await scan("settings-1440");

await page.goto(`${base}/friends`, { waitUntil: "networkidle" });
await page.locator(".list-row__link").first().click();
await page.getByRole("heading", { name: "Shared groups" }).waitFor();
await page.waitForTimeout(400);
await scan("friend-1440");

await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: /You're owed|You owe|All square/ }).waitFor();
await page
  .getByRole("link", { name: /Baguio Trip/ })
  .first()
  .click();
await page.getByRole("heading", { name: "Who pays whom" }).waitFor();
await page.waitForTimeout(400);
await scan("group-1440");
await page.locator(".expense-row__link").filter({ hasText: "Dinner" }).click();
await page.getByRole("heading", { name: "Who owes what" }).waitFor();
await page.waitForTimeout(400);
await scan("expense-1440");

await page.goto(`${base}/add`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: "Add expense" }).waitFor();
await page.getByText("Baguio Trip", { exact: true }).first().waitFor();
await page.waitForTimeout(400);
await scan("add-1440");
await page.getByRole("tab", { name: "Percentages" }).click();
await page.getByLabel("Percentage for Ada").fill("40");
await page.getByLabel("Percentage for Ben").fill("30");
await page.getByLabel("Percentage for Cy").fill("30");
await page.waitForTimeout(300);
await scan("add-percent-1440");

await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: /You're owed|You owe|All square/ }).waitFor();
await page.waitForTimeout(500);
await scan("home-390");

await page.goto(`${base}/add`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: "Add expense" }).waitFor();
await page.waitForTimeout(400);
await scan("add-390");

await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: /You're owed|You owe|All square/ }).waitFor();
await page
  .getByRole("link", { name: /Baguio Trip/ })
  .first()
  .click();
await page.getByRole("heading", { name: "Who pays whom" }).waitFor();
await page.waitForTimeout(400);
await scan("group-390-balances");
await page.getByRole("button", { name: "Expenses" }).click();
await page.waitForTimeout(250);
await scan("group-390-expenses");
await page.getByRole("button", { name: "Activity" }).click();
await page.waitForTimeout(250);
await scan("group-390-activity");

await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Record payment", exact: true }).click();
await page.getByRole("dialog").waitFor();
await scan("home-dialog-1440");

await writeFile(`${outDir}/axe-report.json`, JSON.stringify(reports, null, 2));
console.log(JSON.stringify(reports, null, 2));
await browser.close();
