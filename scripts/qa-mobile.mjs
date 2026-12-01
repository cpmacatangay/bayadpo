import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.BAYADPO_BASE_URL ?? "http://127.0.0.1:5173";
const outDir = process.env.BAYADPO_OUT_DIR ?? ".taste-skill/mobile";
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
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  hasTouch: true,
  isMobile: true
});
const page = await context.newPage();
const consoleErrors = [];
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text());
});

async function shot(name, fullPage = true) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}/${name}.png`, fullPage });
}

await page.goto(`${base}/login`, { waitUntil: "networkidle" });
const login = await page.evaluate(() => {
  const input = document.querySelector("#signin-email");
  const html = getComputedStyle(document.documentElement);
  const button = document.querySelector("button");
  return {
    viewport: document.querySelector('meta[name="viewport"]')?.getAttribute("content"),
    appleCapable: document
      .querySelector('meta[name="apple-mobile-web-app-capable"]')
      ?.getAttribute("content"),
    appleIcon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href"),
    manifest: document.querySelector('link[rel="manifest"]')?.getAttribute("href"),
    themeColor: document.querySelector('meta[name="theme-color"]')?.getAttribute("content"),
    emailFontSize: input ? getComputedStyle(input).fontSize : null,
    overscroll: html.overscrollBehavior,
    tapHighlight: html.webkitTapHighlightColor,
    buttonTouchAction: button ? getComputedStyle(button).touchAction : null,
    buttonUserSelect: button ? getComputedStyle(button).userSelect : null
  };
});
await shot("login-390", false);

await page.locator("#signin-email").fill("ada@bayadpo.test");
await page.locator("#signin-password").fill("BayadPo123!");
await page.getByRole("button", { name: "Sign in", exact: true }).click();
await page.waitForURL((url) => new URL(url).pathname === "/", { timeout: 15_000 });
await page.getByRole("heading", { name: /You're owed|You owe|All square/ }).waitFor();
await page.waitForTimeout(500);
await shot("home-390");

const home = await page.evaluate(() => {
  const nav = document.querySelector(".bottom-nav");
  return {
    bottomNavDisplay: nav ? getComputedStyle(nav).display : null,
    bottomNavLinks: nav?.querySelectorAll("a").length ?? 0,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
  };
});

const manifest = await page.evaluate(async () => {
  const response = await fetch("/manifest.webmanifest");
  return response.json();
});

await page
  .getByRole("link", { name: /Baguio Trip/ })
  .first()
  .click();
await page.getByRole("heading", { name: "Who pays whom" }).waitFor();
await page.getByRole("button", { name: "Balances" }).waitFor();
await shot("group-balances-390");
await page.getByRole("button", { name: "Expenses" }).click();
await page.waitForTimeout(250);
await shot("group-expenses-390");
const tabs = await page.evaluate(() => ({
  tabsVisible: [...document.querySelectorAll(".group-mobile-tab")].filter(
    (node) => getComputedStyle(node).display !== "none"
  ).length,
  activeSection:
    document
      .querySelector(".group-mobile-panel[data-active='true'] .card__title")
      ?.textContent?.trim() ?? null,
  membersVisible: [...document.querySelectorAll("h2")].some(
    (node) => node.textContent === "Members" && node.getBoundingClientRect().height > 0
  )
}));

await page.goto(`${base}/add`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: "Add expense" }).waitFor();
await page.waitForTimeout(300);
await shot("add-390");
const composer = await page.evaluate(() => ({
  backLinkVisible: Boolean(
    [...document.querySelectorAll("a")].find((node) => node.textContent?.trim() === "Back")
  ),
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
}));

const report = {
  url: base,
  login,
  home,
  manifest: {
    name: manifest.name,
    display: manifest.display,
    themeColor: manifest.theme_color,
    icons: manifest.icons
  },
  tabs,
  composer,
  consoleErrors
};
await writeFile(`${outDir}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
