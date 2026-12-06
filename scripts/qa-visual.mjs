import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.BAYADPO_BASE_URL ?? "http://127.0.0.1:5173";
const outDir = process.env.BAYADPO_OUT_DIR ?? ".taste-skill/review";
const email = "ada@bayadpo.test";
const password = "BayadPo123!";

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

const consoleErrors = [];
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  serviceWorkers: "block"
});
const page = await context.newPage();
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text());
});
page.on("pageerror", (error) => consoleErrors.push(error.message));

async function shot(name, fullPage = true) {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    const link = document.querySelector(".skip-link");
    if (link instanceof HTMLElement) link.style.visibility = "hidden";
  });
  await page.screenshot({ path: `${outDir}/${name}.png`, fullPage });
  await page.evaluate(() => {
    const link = document.querySelector(".skip-link");
    if (link instanceof HTMLElement) link.style.visibility = "";
  });
}

async function measure(label) {
  return page.evaluate((currentLabel) => {
    const h1s = [...document.querySelectorAll("h1")].map((node) => node.innerText.trim());
    const cards = [...document.querySelectorAll(".card")];
    const shadows = [...new Set(cards.map((card) => getComputedStyle(card).boxShadow))];
    const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    const body = getComputedStyle(document.body);
    const h1 = h1s[0] ? document.querySelector("h1") : null;
    const h1Style = h1 ? getComputedStyle(h1) : null;
    const buttons = [...document.querySelectorAll("button, a.button")].map((button) => ({
      text: button.textContent?.trim() ?? "",
      height: Math.round(button.getBoundingClientRect().height)
    }));
    const smallTargets = buttons.filter((button) => button.height < 44 && button.text.length > 0);
    return {
      label: currentLabel,
      url: location.href,
      title: document.title,
      h1s,
      h1Count: h1s.length,
      h1Size: h1Style?.fontSize ?? null,
      h1Family: h1Style?.fontFamily ?? null,
      bodyFamily: body.fontFamily,
      overflow,
      cardShadows: shadows,
      smallTargets,
      bodyText: document.body.innerText.slice(0, 1800)
    };
  }, label);
}

// Public surfaces
await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await shot("login-1440", false);
const loginMetrics = await measure("login-1440");

await page.goto(`${base}/signup`, { waitUntil: "networkidle" });
await shot("signup-1440", false);
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${base}/signup`, { waitUntil: "networkidle" });
await shot("signup-390", true);
await page.setViewportSize({ width: 1440, height: 900 });

// Error state on sign in
await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await page.locator("#signin-email").fill(email);
await page.locator("#signin-password").fill("not-the-password");
await page.getByRole("button", { name: "Sign in", exact: true }).click();
await page.getByRole("alert").waitFor({ timeout: 10_000 });
await shot("login-error-1440", false);
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await page.locator("#signin-email").fill(email);
await page.locator("#signin-password").fill("not-the-password");
await page.getByRole("button", { name: "Sign in", exact: true }).click();
await page.getByRole("alert").waitFor({ timeout: 10_000 });
await shot("login-error-390", true);
await page.setViewportSize({ width: 1440, height: 900 });

// Sign in for the app surfaces
await page.locator("#signin-password").fill(password);
await page.getByRole("button", { name: "Sign in", exact: true }).click();
await page.waitForURL(`${base}/`, { timeout: 15_000 });
await page.getByRole("heading", { name: /You're owed|You owe|All square/ }).waitFor();
await page.waitForLoadState("networkidle");
await page.waitForTimeout(900);
await shot("home-1440", true);
await shot("home-1440-viewport", false);
const homeMetrics = await measure("home-1440");

// Open the settle dialog to prove the button has a real state.
await page.getByRole("button", { name: "Record payment", exact: true }).click();
await page.getByRole("dialog").waitFor();
await page.waitForTimeout(260);
await shot("home-dialog-1440", false);
await page.keyboard.press("Escape");

// Account menu
await page.getByRole("button", { name: /Account menu for/ }).click();
await page.getByRole("menu").waitFor();
await page.waitForTimeout(220);
await shot("home-menu-1440", false);
await page.keyboard.press("Escape");

// Other app screens
await page.goto(`${base}/friends`, { waitUntil: "networkidle" });
await page.waitForTimeout(500);
await shot("friends-1440", true);
await page.setViewportSize({ width: 768, height: 1024 });
await page.goto(`${base}/friends`, { waitUntil: "networkidle" });
await page.waitForTimeout(400);
await shot("friends-768", true);
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${base}/friends`, { waitUntil: "networkidle" });
await page.waitForTimeout(400);
await shot("friends-390", true);
await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(`${base}/activity`, { waitUntil: "networkidle" });
await page.waitForTimeout(500);
await shot("activity-1440", true);
await page.goto(`${base}/settings`, { waitUntil: "networkidle" });
await page.waitForTimeout(500);
await shot("settings-1440", true);

// Friend and group detail (read-only)
await page.goto(`${base}/friends`, { waitUntil: "networkidle" });
await page.locator(".list-row__link").first().click();
await page.getByRole("heading", { name: "Shared groups" }).waitFor();
await page.waitForTimeout(400);
await shot("friend-1440", true);
await page.getByRole("button", { name: "Record payment", exact: true }).click();
await page.getByRole("dialog").waitFor();
await page.waitForTimeout(240);
await shot("friend-settle-1440", false);
await page.keyboard.press("Escape");

await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: /You're owed|You owe|All square/ }).waitFor();
await page
  .getByRole("link", { name: /Baguio Trip/ })
  .first()
  .click();
await page.getByRole("heading", { name: "Who pays whom" }).waitFor();
await page.waitForTimeout(400);
await shot("group-1440", true);
await page.locator(".expense-row__link").filter({ hasText: "Dinner" }).click();
await page.getByRole("heading", { name: "Who owes what" }).waitFor();
await page.waitForTimeout(400);
await shot("expense-1440", true);

// Composer (read-only; do not save)
await page.goto(`${base}/add`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: "Add expense" }).waitFor();
await page.getByText("Baguio Trip", { exact: true }).first().waitFor();
await page.locator("#expense-description").fill("Dinner at 50s");
await page.locator("#expense-cost").fill("1240");
await page.waitForTimeout(300);
await shot("add-1440", true);
await page.getByRole("tab", { name: "Percentages" }).click();
await page.getByLabel("Percentage for Ada").fill("40");
await page.getByLabel("Percentage for Ben").fill("30");
await page.getByLabel("Percentage for Cy").fill("30");
await page.waitForTimeout(300);
await shot("add-percent-1440", true);
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${base}/add`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: "Add expense" }).waitFor();
await page.locator("#expense-description").fill("Dinner at 50s");
await page.locator("#expense-cost").fill("1240");
await page.waitForTimeout(300);
await shot("add-390", true);
await page.setViewportSize({ width: 1440, height: 900 });

// Empty state: intercept the dashboard payload so the layout is exercised without data.
await page.route("**/rest/v1/rpc/get_dashboard", async (route) => {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      profile: {
        id: "00000000-0000-0000-0000-000000000001",
        display_name: "Ada",
        default_currency: "PHP",
        locale: "en-PH"
      },
      totals: { currency_code: "PHP", owed_minor: 0, owing_minor: 0, net_minor: 0 },
      groups: [],
      friends: [],
      settle_counterparties: [],
      recent_activity: []
    })
  });
});
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.getByText("No groups yet.").waitFor();
await page.waitForTimeout(400);
await shot("home-empty-1440", true);
await page.unroute("**/rest/v1/rpc/get_dashboard");
await page.reload({ waitUntil: "networkidle" });
await page.getByRole("heading", { name: /You're owed|You owe|All square/ }).waitFor();

// Offline state while cached data is on screen.
await page.waitForTimeout(600);
await context.setOffline(true);
await page.getByText("You're offline. Showing the last balances we have.").waitFor();
await page.waitForTimeout(2400);
await shot("home-offline-1440", true);
await context.setOffline(false);
await page.waitForTimeout(600);

// Tablet
await page.setViewportSize({ width: 768, height: 1024 });
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: /You're owed|You owe|All square/ }).waitFor();
await page.waitForTimeout(700);
await shot("home-768", true);
const tabletMetrics = await measure("home-768");

// Phone
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: /You're owed|You owe|All square/ }).waitFor();
await page.waitForTimeout(700);
await shot("home-390", true);
await shot("home-390-viewport", false);
const phoneMetrics = await measure("home-390");

const mobileContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  serviceWorkers: "block"
});
const mobileLoginPage = await mobileContext.newPage();
await mobileLoginPage.goto(`${base}/login`, { waitUntil: "networkidle" });
await mobileLoginPage.screenshot({ path: `${outDir}/login-390.png`, fullPage: true });
await mobileContext.close();

// Focus pass: tab once and check that a visible focus ring exists.
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: /You're owed|You owe|All square/ }).waitFor();
await page.keyboard.press("Tab");
const focusInfo = await page.evaluate(() => {
  const element = document.activeElement;
  if (!element) return null;
  const style = getComputedStyle(element);
  return {
    tag: element.tagName,
    text: element.textContent?.trim().slice(0, 60) ?? "",
    outlineStyle: style.outlineStyle,
    outlineWidth: style.outlineWidth,
    outlineColor: style.outlineColor
  };
});

const report = {
  loginMetrics,
  homeMetrics,
  tabletMetrics,
  phoneMetrics,
  focusInfo,
  consoleErrors
};

await writeFile(`${outDir}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

await browser.close();
