import { expect, test, type Page } from "@playwright/test";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2ZQAAAABJRU5ErkJggg==",
  "base64"
);

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.locator("#signin-email").fill(email);
  await page.locator("#signin-password").fill("BayadPo123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((url) => new URL(url).pathname === "/", { timeout: 15_000 });
  await page.getByRole("heading", { name: "Home" }).waitFor();
}

test("a payer sees the payee's payment QR in the settle sheet", async ({ browser }) => {
  const adaContext = await browser.newContext();
  const ada = await adaContext.newPage();
  await signIn(ada, "ada@bayadpo.test");
  await ada.goto("/settings");
  await ada.locator('input[type="file"]').setInputFiles({
    name: "qr.png",
    mimeType: "image/png",
    buffer: png
  });
  const ownQr = ada.getByAltText("Your payment QR");
  await expect(ownQr).toBeVisible();
  await expect
    .poll(() => ownQr.evaluate((image) => (image as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);

  await ada.getByRole("button", { name: "Preview your full payment QR" }).click();
  const preview = ada.getByRole("dialog");
  await expect(preview.getByAltText("Your full payment QR")).toBeVisible();
  await preview.getByRole("button", { name: "Close" }).last().click();
  await expect(preview).toBeHidden();

  await ada.goto("/");
  await ada.getByRole("heading", { name: "Home" }).waitFor();
  await ada.getByRole("button", { name: "Record payment", exact: true }).click();
  const receivables = ada.getByRole("dialog");
  await receivables.locator(".settle-friend").filter({ hasText: "Ben" }).click();
  await expect(receivables.locator(".settle-qr")).toHaveCount(0);
  await ada.keyboard.press("Escape");

  const benContext = await browser.newContext();
  const ben = await benContext.newPage();
  await signIn(ben, "ben@bayadpo.test");
  await ben.getByRole("button", { name: "Record payment", exact: true }).click();
  const dialog = ben.getByRole("dialog");
  await dialog.locator(".settle-friend").filter({ hasText: "Ada" }).click();
  const payeeQr = dialog.getByAltText("Payment QR for Ada");
  await expect(payeeQr).toBeVisible();
  await expect
    .poll(() => payeeQr.evaluate((image) => (image as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);

  await ada.goto("/settings");
  await ada.getByAltText("Your payment QR").waitFor();
  await ada.getByRole("button", { name: "Remove" }).click();
  await expect(ada.getByText("No payment QR uploaded.")).toBeVisible();

  await adaContext.close();
  await benContext.close();
});
