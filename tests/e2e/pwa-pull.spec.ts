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

async function startPull(page: Page, endY: number) {
  await page.evaluate((endY) => {
    const point = (y: number) =>
      new Touch({ identifier: 1, target: document.body, clientX: 120, clientY: y });
    const fire = (type: string, touches: Touch[], y: number) =>
      window.dispatchEvent(
        new TouchEvent(type, {
          bubbles: true,
          cancelable: true,
          touches,
          changedTouches: [point(y)]
        })
      );
    fire("touchstart", [point(100)], 100);
    fire("touchmove", [point(endY)], endY);
  }, endY);
}

async function endPull(page: Page, endY: number) {
  await page.evaluate((endY) => {
    const point = (y: number) =>
      new Touch({ identifier: 1, target: document.body, clientX: 120, clientY: y });
    window.dispatchEvent(
      new TouchEvent("touchend", {
        bubbles: true,
        cancelable: true,
        touches: [],
        changedTouches: [point(endY)]
      })
    );
  }, endY);
}

test("an installed PWA pulls down to reload", async ({ page }) => {
  await page.addInitScript(installStandalone);

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Keep the tab honest." })).toBeVisible();

  await startPull(page, 130);
  await expect(page.locator(".pull-reload")).toHaveAttribute("data-ready", "false");
  await page.evaluate(() => {
    window.dispatchEvent(new TouchEvent("touchcancel", { bubbles: true, cancelable: true }));
  });
  await expect(page.locator(".pull-reload")).toHaveCount(0);

  const reloaded = page.waitForEvent("framenavigated", (frame) => frame === page.mainFrame());
  await startPull(page, 260);
  await expect(page.locator(".pull-reload")).toHaveAttribute("data-ready", "true");
  await endPull(page, 260);
  await reloaded;
  await expect(page.getByRole("heading", { name: "Keep the tab honest." })).toBeVisible();
});

test("a browser tab does not intercept a pull", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Keep the tab honest." })).toBeVisible();

  await startPull(page, 260);
  await endPull(page, 260);
  await expect(page.locator(".pull-reload")).toHaveCount(0);
});

test("a pull inside an open dialog does not reload", async ({ page }) => {
  await page.addInitScript(installStandalone);
  await signIn(page);

  await page.getByRole("button", { name: "Record payment", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await dialog.evaluate((element) => {
    const point = (y: number) =>
      new Touch({ identifier: 1, target: element, clientX: 120, clientY: y });
    const fire = (type: string, touches: Touch[], y: number) =>
      element.dispatchEvent(
        new TouchEvent(type, {
          bubbles: true,
          cancelable: true,
          touches,
          changedTouches: [point(y)]
        })
      );
    fire("touchstart", [point(100)], 100);
    fire("touchmove", [point(260)], 260);
    fire("touchend", [], 260);
  });

  await page.waitForTimeout(400);
  await expect(dialog).toBeVisible();
  await expect(page.locator(".pull-reload")).toHaveCount(0);
});

test("a pull moves the app content", async ({ page }) => {
  await page.addInitScript(installStandalone);
  await signIn(page);

  await startPull(page, 220);
  const pulled = await page.evaluate(() =>
    Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--pull-offset"))
  );
  expect(pulled).toBeGreaterThan(0);

  await page.evaluate(() => {
    window.dispatchEvent(new TouchEvent("touchcancel", { bubbles: true, cancelable: true }));
  });
  await expect
    .poll(() =>
      page.evaluate(() =>
        Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue("--pull-offset")
        )
      )
    )
    .toBe(0);
});
