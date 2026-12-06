import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.BAYADPO_BASE_URL ?? "http://127.0.0.1:5173";
const outDir = process.env.BAYADPO_OUT_DIR ?? ".taste-skill/responsive";
const widths = [320, 360, 390, 412, 430, 1440];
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
const results = [];

async function measure(label) {
  await page.waitForTimeout(250);
  const data = await page.evaluate(() => {
    const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    const controls = [...document.querySelectorAll("button, a, input, select, textarea")]
      .filter((node) => {
        const style = getComputedStyle(node);
        if (style.display === "none" || style.visibility === "hidden") return false;
        if (node.tabIndex < 0) return false;
        if (
          node instanceof HTMLInputElement &&
          (node.type === "checkbox" || node.type === "radio")
        ) {
          const label = node.closest("label");
          if (label && label.getBoundingClientRect().height >= 44) return false;
        }
        return true;
      })
      .map((node) => {
        const rect = node.getBoundingClientRect();
        return {
          tag: node.tagName.toLowerCase(),
          text: (node.textContent ?? node.getAttribute("aria-label") ?? "").trim().slice(0, 40),
          height: Math.round(rect.height)
        };
      });
    const header = document.querySelector(".page-header");
    const copy = header?.querySelector(".page-header__copy")?.getBoundingClientRect();
    const actions = header?.querySelector(".page-header__actions")?.getBoundingClientRect();
    const headerOverlap = Boolean(
      copy &&
      actions &&
      copy.width > 0 &&
      actions.width > 0 &&
      !(
        copy.right <= actions.left ||
        actions.right <= copy.left ||
        copy.bottom <= actions.top ||
        actions.bottom <= copy.top
      )
    );
    return {
      url: location.pathname,
      title: document.title,
      h1: document.querySelector("h1")?.textContent?.trim() ?? null,
      overflow: wide,
      headerOverlap,
      smallControls: controls.filter((control) => control.height > 0 && control.height < 44)
    };
  });
  results.push({ label, ...data });
}

await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await page.locator("#signin-email").fill("ada@bayadpo.test");
await page.locator("#signin-password").fill("BayadPo123!");
await page.getByRole("button", { name: "Sign in", exact: true }).click();
await page.waitForURL(`${base}/`, { timeout: 15_000 });

for (const width of widths) {
  await page.setViewportSize({ width, height: 900 });

  for (const route of ["/", "/friends", "/activity", "/settings", "/add"]) {
    await page.goto(`${base}${route}`, { waitUntil: "networkidle" });
    await page.locator("h1").first().waitFor();
    await measure(`${route}@${width}`);
  }

  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: /You're owed|You owe|All square/ }).waitFor();
  await page
    .getByRole("link", { name: /Baguio Trip/ })
    .first()
    .click();
  await page.getByRole("heading", { name: "Who pays whom" }).waitFor();
  await measure(`/groups/:id@${width}`);

  if (width <= 640) {
    await page.getByRole("button", { name: "Expenses" }).click();
  }
  await page.locator(".expense-row__link").filter({ hasText: "Dinner" }).click();
  await page.getByRole("heading", { name: "Who owes what" }).waitFor();
  await measure(`/expenses/:id@${width}`);

  await page.goto(`${base}/friends`, { waitUntil: "networkidle" });
  await page.locator(".list-row__link").first().click();
  await page.getByRole("heading", { name: "Shared groups" }).waitFor();
  await measure(`/friends/:id@${width}`);

  await page.screenshot({ path: `${outDir}/friend-${width}.png`, fullPage: true });
}

await writeFile(`${outDir}/report.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
await browser.close();
