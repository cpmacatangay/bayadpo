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

test("Google sign-in starts the Supabase redirect and keeps the return path", async ({ page }) => {
  await page.goto("/login");
  await page.route("**/auth/v1/settings", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ external: { google: true } })
    });
  });

  let authorizeUrl = "";
  await page.route("**/auth/v1/authorize**", async (route) => {
    authorizeUrl = route.request().url();
    await route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<html><body>Google redirect</body></html>"
    });
  });

  await page.getByRole("button", { name: "Continue with Google" }).click();

  await expect.poll(() => authorizeUrl).toContain("provider=google");
  const url = new URL(authorizeUrl);
  expect(url.searchParams.get("redirect_to")).toContain("/auth/callback");
});

test("Google sign-in gives a recoverable message when the provider is off", async ({ page }) => {
  await page.route("**/auth/v1/settings", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ external: { google: false } })
    });
  });

  await page.goto("/login");
  await page.getByRole("button", { name: "Continue with Google" }).click();

  await expect(page.getByRole("alert")).toContainText("Google sign-in isn't enabled");
  await expect(page).toHaveURL(/\/login$/);
});

test("an invite keeps the join path through Google", async ({ page }) => {
  await page.route("**/auth/v1/settings", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ external: { google: true, email: false } })
    });
  });

  let authorizeUrl = "";
  await page.route("**/auth/v1/authorize**", async (route) => {
    authorizeUrl = route.request().url();
    await route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<html><body>Google redirect</body></html>"
    });
  });

  await page.goto("/join/fake-token");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("button", { name: "Continue with Google" }).click();

  await expect.poll(() => authorizeUrl).toContain("provider=google");
  const redirect = new URL(authorizeUrl).searchParams.get("redirect_to") ?? "";
  expect(decodeURIComponent(redirect)).toContain("next=/join/fake-token");
});

test("email sign-in is hidden when the project is Google-only", async ({ page }) => {
  await page.route("**/auth/v1/settings", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ external: { google: true, email: false } })
    });
  });

  await page.goto("/login");

  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await expect(page.locator("#signin-email")).toHaveCount(0);
  await expect(page.getByText("BayadPo records payments. It never moves money.")).toBeVisible();
});

test("the installed PWA shows a launch splash until the app mounts", async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = ((query: string) => {
      if (query === "(display-mode: standalone)") {
        return {
          matches: true,
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false
        } as MediaQueryList;
      }
      return original(query);
    }) as typeof window.matchMedia;
  });

  await page.route("**/src/main.tsx**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.continue();
  });

  await page.goto("/login", { waitUntil: "commit" });
  await expect(page.locator("#app-splash")).toBeVisible();
  await expect(page.locator("#app-splash")).toHaveCount(0, { timeout: 15_000 });
});

test("the OAuth callback recovers when the link has no code", async ({ page }) => {
  await page.goto("/auth/callback");

  await expect(page.getByRole("heading", { name: "We couldn't finish signing in." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to sign in" })).toBeVisible();
});

test("the public privacy page states the retention rule", async ({ page }) => {
  await page.goto("/privacy");

  await expect(page.getByRole("heading", { name: "Privacy and retention" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Retention and account closure" })).toBeVisible();
  await expect(page.getByText("deleted")).toBeVisible();
});

test("the seeded home shows the live Baguio tab", async ({ page }) => {
  await signIn(page);

  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "You're owed" })).toBeVisible();
  await expect(page.getByText("Baguio Trip", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Ben", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent activity" })).toBeVisible();
  const feed = page.getByRole("list", { name: "Recent activity" });
  await expect(feed).toBeVisible();
  await expect(feed.getByRole("listitem").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Add expense" })).toBeVisible();
});

test("settle next rows open the payment sheet for that friend", async ({ page }) => {
  await signIn(page);

  const row = page.locator(".settle-list .split-line--button").first();
  await expect(row).toBeVisible();
  await row.click();

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Record a payment" })).toBeVisible();
  await expect(dialog.locator(".settle-context--selected")).toHaveCount(1);
  await expect(dialog.getByRole("button", { name: "Record payment" })).toBeEnabled();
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
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: /Account menu for/ }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Settings" })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Sign out" }).click();

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("a member who owes sees the opposite money direction", async ({ page }) => {
  await signIn(page, "/", { email: "ben@bayadpo.test", password });

  await expect(page.getByRole("heading", { name: "You owe" })).toBeVisible();
  await expect(page.getByText("You owe Ada and Cy.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Record payment", exact: true })).toBeVisible();
});

test("the expense form previews an equal split without saving", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Add expense" }).click();

  await expect(page).toHaveURL(/\/add/);
  await expect(page.getByRole("heading", { name: "Add expense" })).toBeVisible();
  await expect(page.getByText(/Date · /)).toBeVisible();
  await page.locator("#expense-description").fill("Dinner at 50s");
  await page.locator("#expense-cost").fill("1240");

  await expect(page.getByRole("heading", { name: "Split preview" })).toBeVisible();
  await expect(page.locator(".expense-preview--aside")).toContainText("₱1,240.00");
  await expect(page.locator(".expense-preview--aside")).toContainText("₱413.34");
});
