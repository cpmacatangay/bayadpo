import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

function installStandalone() {
  const native = window.matchMedia.bind(window);
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (query: string) =>
      query.includes("display-mode: standalone")
        ? ({
            matches: true,
            media: query,
            onchange: null,
            addListener() {},
            removeListener() {},
            addEventListener() {},
            removeEventListener() {},
            dispatchEvent: () => false
          } as unknown as MediaQueryList)
        : native(query)
  });
}

async function signIn(page: Page) {
  await page.goto("/login");
  await page.locator("#signin-email").fill("ada@bayadpo.test");
  await page.locator("#signin-password").fill("BayadPo123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((url) => new URL(url).pathname === "/", { timeout: 15_000 });
  await page.getByRole("heading", { name: "Home" }).waitFor();
}

test("an installed PWA knows it is installed", async ({ page }) => {
  await page.addInitScript(installStandalone);
  await signIn(page);
  await page.goto("/settings");

  await expect(page.getByText("BayadPo is installed.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Install app" })).toHaveCount(0);
});

test("an install prompt fired before Settings opens is kept", async ({ page }) => {
  await signIn(page);
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(event, {
      prompt: async () => undefined,
      userChoice: Promise.resolve({ outcome: "accepted" })
    });
    window.dispatchEvent(event);
  });

  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("heading", { name: "Settings", exact: true }).waitFor();
  await expect(page.getByRole("button", { name: "Install app" })).toBeVisible();
});