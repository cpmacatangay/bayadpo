import { expect, test } from "@playwright/test";

const email = "ada@bayadpo.test";
const password = "BayadPo123!";

type Account = {
  email: string;
  password: string;
};

async function signIn(
  page: import("@playwright/test").Page,
  target = "/",
  account: Account = { email, password }
) {
  await page.goto("/login");
  await page.locator("#signin-email").fill(account.email);
  await page.locator("#signin-password").fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((url) => new URL(url).pathname === target, { timeout: 15_000 });
}

test("a signed-out visitor is returned to the page they asked for", async ({ page }) => {
  await page.goto("/friends");
  await expect(page).toHaveURL(/\/login$/);

  await page.locator("#signin-email").fill(email);
  await page.locator("#signin-password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page).toHaveURL(/\/friends$/);
  await expect(page.getByRole("heading", { name: "Friends", exact: true })).toBeVisible();
  await expect(page.getByText("Baguio Trip")).toHaveCount(0);
});

test("the seeded home shows the live Baguio tab", async ({ page }) => {
  await signIn(page);

  await expect(page.getByRole("heading", { name: "Your tab" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "You're owed" })).toBeVisible();
  await expect(page.getByText("Baguio Trip", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Ben", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent activity" })).toBeVisible();
  await expect(page.getByText(/Ada added Dessert/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Add expense" })).toBeVisible();
});

test("bad credentials produce a recoverable error and keep the form", async ({ page }) => {
  await page.goto("/login");
  await page.locator("#signin-email").fill(email);
  await page.locator("#signin-password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page.getByRole("alert")).toContainText("don't match");
  await expect(page.locator("#signin-email")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
});

test("sign out returns to the sign-in screen", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: /Account menu for/ }).click();
  await page.getByRole("menu").waitFor();
  await page.getByRole("menuitem", { name: "Sign out" }).click();

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Keep the tab honest." })).toBeVisible();
});

test("a member who owes sees the opposite money direction", async ({ page }) => {
  await signIn(page, "/", { email: "ben@bayadpo.test", password });

  await expect(page.getByRole("heading", { name: "You owe" })).toBeVisible();
  await expect(page.getByText("You owe Ada and Cy.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Settle up" })).toBeVisible();
});

test("the expense form previews an equal split without saving", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Add expense" }).click();

  await expect(page).toHaveURL(/\/add/);
  await expect(page.getByRole("heading", { name: "Add expense" })).toBeVisible();
  await page.locator("#expense-description").fill("Dinner at 50s");
  await page.locator("#expense-cost").fill("1240");

  await expect(page.getByRole("heading", { name: "Split preview" })).toBeVisible();
  await expect(page.locator(".expense-preview--aside")).toContainText("₱1,240.00");
  await expect(page.locator(".expense-preview--aside")).toContainText("₱413.34");
});
