import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

const email = "ada@bayadpo.test";
const benEmail = "ben@bayadpo.test";
const cyEmail = "cy@bayadpo.test";
const password = "BayadPo123!";

async function signIn(page: Page, target = "/", account = email) {
  await page.goto("/login");
  await page.locator("#signin-email").fill(account);
  await page.locator("#signin-password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((url) => new URL(url).pathname === "/", { timeout: 15_000 });
  if (target !== "/") {
    await page.goto(target, { waitUntil: "networkidle" });
  }
}

test("the composer previews equal, exact, percent, and share splits", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Add expense" }).click();
  await expect(page).toHaveURL(/\/add/);
  await expect(page.locator('[role="tabpanel"]:not([hidden])')).toHaveCount(1);

  await page.locator("#expense-description").fill("Split method check");
  await page.locator("#expense-cost").fill("1000");

  const preview = page.locator(".expense-preview--aside");
  await expect(preview).toContainText("₱333.34");

  await page.getByRole("tab", { name: "Equal" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Exact amounts" })).toHaveAttribute(
    "aria-selected",
    "true"
  );

  await page.getByRole("tab", { name: "Exact amounts" }).click();
  await page.getByLabel("Exact share for Ada").fill("1000");
  await page.getByLabel("Exact share for Ben").fill("0");
  await page.getByLabel("Exact share for Cy").fill("0");
  await expect(preview).toContainText("₱1,000.00");

  await page.getByRole("tab", { name: "Percentages" }).click();
  await page.getByLabel("Percentage for Ada").fill("33.33");
  await page.getByLabel("Percentage for Ben").fill("33.33");
  await page.getByLabel("Percentage for Cy").fill("33.34");
  await expect(preview).toContainText("₱333.30");
  await expect(preview).toContainText("₱333.40");

  await page.getByRole("tab", { name: "Shares" }).click();
  await page.getByLabel("Shares for Ada").fill("1");
  await page.getByLabel("Shares for Ben").fill("2");
  await page.getByLabel("Shares for Cy").fill("3");
  await expect(preview).toContainText("₱166.67");
  await expect(preview).toContainText("₱500.00");
});

test("an invalid friend email is marked, described, and focused", async ({ page }) => {
  await signIn(page, "/friends");
  await page.getByRole("button", { name: "Add friend" }).click();

  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Add friend" }).click();

  const input = page.locator("#friend-email");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toHaveAttribute("aria-describedby", /friend-email-hint friend-email-error/);
  await expect(input).toBeFocused();
  await expect(dialog.getByText("Enter the email they use for BayadPo.")).toBeVisible();
});

test("the settle sheet lists the friend and the shared group balance", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Record payment", exact: true }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Record a payment" })).toBeVisible();
  await expect(dialog.getByText("Who are you settling with?")).toBeVisible();

  await dialog.locator(".settle-friend").filter({ hasText: "Ben" }).click();
  await expect(dialog.locator(".settle-context").filter({ hasText: "Baguio Trip" })).toBeVisible();

  await dialog.locator(".settle-context").filter({ hasText: "Baguio Trip" }).click();
  await expect(dialog.getByText("Outstanding:")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Record payment", exact: true })).toBeFocused();
});

test("duplicate toasts collapse and a toast can be dismissed", async ({ page }) => {
  await signIn(page);
  const refresh = page.getByRole("button", { name: "Refresh balances" });
  await expect(refresh).toBeVisible();

  await refresh.click();
  const toast = page.locator(".toast").filter({ hasText: "Balances refreshed." });
  await expect(toast).toHaveCount(1);
  await expect(refresh).toBeEnabled();

  await refresh.click();
  await expect(toast).toHaveCount(1);

  await page.getByRole("button", { name: /Dismiss: Balances refreshed/ }).click();
  await expect(toast).toHaveCount(0);
});

test("touch toast hides the close, reveals it on keyboard, and follows the swipe", async ({
  browser
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true
  });
  const page = await context.newPage();
  await signIn(page);

  const refresh = page.getByRole("button", { name: "Refresh balances" });
  await refresh.click();
  await expect(page.locator(".toast__close")).toHaveCSS("opacity", "0");

  await page.keyboard.press("F8");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.locator(".toast__close")).toHaveCSS("opacity", "1");
  await page.keyboard.press("Enter");
  await expect(page.locator(".toast")).toHaveCount(0);

  await refresh.click();
  await expect(page.locator(".toast")).toHaveCount(1);

  const toast = page.locator(".toast");
  const box = await toast.boundingBox();
  if (!box) throw new Error("The toast has no box.");
  await page.mouse.move(box.x + 40, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 180, box.y + box.height / 2, { steps: 6 });
  const moved = await toast.boundingBox();
  expect(moved?.x ?? box.x).toBeGreaterThan(box.x + 40);
  await page.mouse.move(box.x + 420, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator(".toast")).toHaveCount(0);
  await context.close();
});

test("group expenses support long-press bulk selection", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await page
    .getByRole("link", { name: /Baguio Trip/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Expenses", exact: true }).click();

  const list = page.getByRole("list", { name: "Group expenses" });
  await expect(list).toBeVisible();
  const first = list.locator(".expense-row__link").first();
  const box = await first.boundingBox();
  if (!box) throw new Error("The expense row is missing.");
  await page.mouse.move(box.x + 40, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();

  const bar = page.locator(".bulk-bar");
  await expect(bar).toBeVisible();
  await expect(bar).toContainText("1 expense selected");

  await list.locator(".expense-row__link--select").nth(1).click();
  await expect(bar).toContainText("2 expenses selected");

  await page.getByRole("button", { name: "Delete 2" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Delete 2 expenses?" })).toBeVisible();
  await dialog.getByRole("button", { name: "Keep it" }).click();
  await expect(dialog).toBeHidden();

  await bar.getByRole("button", { name: "Cancel" }).click();
  await expect(bar).toHaveCount(0);
});

test("friend detail brings together groups, expenses, and payments", async ({ page }) => {
  await signIn(page, "/friends");
  await expect(page.getByRole("heading", { name: "How balances work" })).toBeVisible();
  await page.getByRole("link", { name: /Ben/ }).first().click();

  await expect(page).toHaveURL(/\/friends\/[0-9a-f-]+$/);
  await expect(page.getByRole("heading", { name: "Ben", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Shared groups" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Direct expenses" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Payment history" })).toBeVisible();

  await page.getByRole("button", { name: "Record payment", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Which balance?")).toBeVisible();
  await expect(dialog.locator(".settle-context input[type='radio']").first()).toBeChecked();
  await expect(dialog.locator("#settle-amount")).toHaveValue(/[1-9]/);
  await page.keyboard.press("Escape");
});

test("group detail links to the expense record and its comments", async ({ page }) => {
  await signIn(page);
  await page
    .getByRole("link", { name: /Baguio Trip/ })
    .first()
    .click();

  await expect(page.getByRole("heading", { name: "Baguio Trip", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Who pays whom" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Members" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Payment history" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add expense" })).toHaveCount(1);

  await expect(page.locator(".expense-row__link").filter({ hasText: "Dinner" })).toBeVisible();
  await page.locator(".expense-row__link").filter({ hasText: "Dinner" }).click();
  await expect(page).toHaveURL(/\/expenses\/[0-9a-f-]+$/);
  await expect(page.getByRole("heading", { name: "Who owes what" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Comments" })).toBeVisible();
  await expect(page.getByText("I had the pasta.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Post comment" })).toBeVisible();
});

test("settling in a group asks for the actual pairwise balance", async ({ page }) => {
  await signIn(page);
  await page
    .getByRole("link", { name: /Baguio Trip/ })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: "Who pays whom" })).toBeVisible();

  // The header no longer picks a counterparty for you, and the sheet copy is
  // neutral in the Original view.
  await page.getByRole("button", { name: "Original" }).click();
  await expect(page.getByRole("heading", { name: "Original debts" })).toBeVisible();
  await page.getByRole("button", { name: "Choose a payment", exact: true }).click();
  let dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Record a payment" })).toBeVisible();
  await expect(dialog.getByText(/Choose the actual pairwise balance/)).toBeVisible();
  await expect(dialog.getByText(/simplified group view/i)).toHaveCount(0);
  await expect(dialog.getByText("Which balance?")).toBeVisible();
  await expect(dialog.locator(".settle-context--selected")).toHaveCount(1);
  await expect(dialog.getByRole("button", { name: "Record payment" })).toBeEnabled();

  // Two balances exist; picking the second must select that person, not the first.
  const contexts = dialog.locator(".settle-context");
  await expect(contexts).toHaveCount(2);
  const cyChoice = contexts.filter({ hasText: "Cy" });
  const cyAmount = (await cyChoice.innerText()).match(/([0-9][0-9,]*\.[0-9]{2})/)?.[1] ?? "";
  expect(cyAmount).not.toBe("");
  await cyChoice.click();
  await expect(dialog.locator(".settle-context--selected")).toHaveCount(1);
  await expect(dialog.locator(".settle-context--selected")).toContainText("Cy");
  await expect(dialog.locator(".settle-context--selected")).not.toContainText("Ben");
  await expect(dialog.locator("#settle-amount")).toHaveValue(cyAmount);
  await expect(dialog.locator(".settle-form__hint")).toContainText(cyAmount);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  // A simplified row opens the actual pair and explains the net figure.
  await page.getByRole("button", { name: "Simplified" }).click();
  await expect(page.getByRole("heading", { name: "Who pays whom" })).toBeVisible();
  const row = page
    .locator(".debt-row")
    .filter({ hasText: /net you pay|net pays you/ })
    .first();
  await row.getByRole("button", { name: /^Record ₱/ }).click();
  dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/Simplified view suggests/)).toBeVisible();
  await expect(dialog.locator(".settle-form__summary")).toHaveCount(0);
  await expect(dialog.locator("#settle-amount")).toHaveValue(/[1-9]/);
  await expect(dialog.getByRole("button", { name: "Record payment" })).toBeEnabled();
  await page.keyboard.press("Escape");
});

test("a full group journey creates, settles, comments, and cleans up", async ({
  page,
  browser
}) => {
  const groupName = `QA Trip ${Date.now()}`;
  await signIn(page, "/friends");

  await page.getByRole("link", { name: "New group" }).click();
  await page.locator("#group-name").fill(groupName);
  await page.locator("#group-members").fill(benEmail);
  await page.getByRole("button", { name: "Create group" }).click();
  await expect(page.getByRole("heading", { name: groupName, exact: true })).toBeVisible();
  await expect(page.getByText("Ben", { exact: true }).first()).toBeVisible();
  const groupUrl = page.url();

  // A second member opens the group before the expense exists.
  const benContext = await browser.newContext();
  const benPage = await benContext.newPage();
  await signIn(benPage, new URL(groupUrl).pathname, benEmail);
  await expect(benPage.getByRole("heading", { name: groupName, exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Add expense" }).first().click();
  await page.locator("#expense-description").fill("QA Equal Dinner");
  await page.locator("#expense-cost").fill("300");
  await page.getByRole("button", { name: "Add expense", exact: true }).last().click();
  await expect(page).toHaveURL(/\/$/);

  // The other member sees the save through the live refetch policy.
  await expect(benPage.getByText("QA Equal Dinner").first()).toBeVisible({ timeout: 6_000 });

  await page
    .getByRole("link", { name: new RegExp(groupName) })
    .first()
    .click();
  await expect(page.locator(".group-hero__label")).toHaveText("You're owed");
  await expect(page.locator(".debt-row").filter({ hasText: "Ben" })).toBeVisible();

  await page.getByRole("button", { name: "Choose a payment", exact: true }).click();
  const settle = page.getByRole("dialog");
  await expect(settle.getByText("Which balance?")).toBeVisible();
  await settle.locator(".settle-context").first().click();
  await expect(settle.getByText("Outstanding:")).toBeVisible();
  await settle.getByRole("button", { name: "Record payment" }).click();
  await expect(page.locator(".group-hero__label")).toHaveText("All square");

  await page.getByRole("button", { name: "Undo" }).click();
  const undo = page.getByRole("dialog");
  await undo.getByRole("button", { name: "Undo payment" }).click();
  await expect(page.locator(".group-hero__label")).toHaveText("You're owed");

  await page.getByRole("link", { name: /QA Equal Dinner/ }).click();
  await page.locator("#comment-body").fill("QA comment");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText("QA comment")).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const deleteComment = page.getByRole("dialog");
  await deleteComment.getByRole("button", { name: "Delete comment" }).click();
  await expect(page.getByText("QA comment")).toHaveCount(0);

  await page.getByRole("button", { name: "Delete expense" }).click();
  const deleteExpense = page.getByRole("dialog");
  await deleteExpense.getByRole("button", { name: "Delete expense" }).click();
  await expect(page.getByText("No expenses yet. Add the first one.")).toBeVisible();

  await page.getByRole("button", { name: "Invite" }).first().click();
  const inviteSheet = page.getByRole("dialog");
  await inviteSheet.getByRole("button", { name: "Create invite link" }).click();
  const inviteUrl = await inviteSheet.locator(".invite-link__value").innerText();
  await inviteSheet.locator(".dialog__footer").getByRole("button", { name: "Close" }).click();

  const cyContext = await browser.newContext();
  const cyPage = await cyContext.newPage();
  await signIn(cyPage, new URL(inviteUrl).pathname, cyEmail);
  await cyPage.getByRole("button", { name: "Join group" }).click();
  await expect(cyPage.getByRole("heading", { name: groupName, exact: true })).toBeVisible();
  await cyContext.close();

  await page.getByRole("button", { name: "Group settings" }).click();
  const settings = page.getByRole("dialog");
  await settings.getByRole("button", { name: "Archive group" }).click();
  const archive = page.getByRole("dialog").filter({ hasText: "The group leaves Home" });
  await archive.getByRole("button", { name: "Archive group" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("link", { name: new RegExp(groupName) })).toHaveCount(0);

  await benContext.close();
});

test("a save after another member's edit shows the stale-version dialog", async ({
  page,
  browser
}) => {
  const groupName = `QA Stale ${Date.now()}`;
  await signIn(page, "/friends");

  await page.getByRole("link", { name: "New group" }).click();
  await page.locator("#group-name").fill(groupName);
  await page.locator("#group-members").fill(benEmail);
  await page.getByRole("button", { name: "Create group" }).click();
  await expect(page.getByRole("heading", { name: groupName, exact: true })).toBeVisible();
  const groupUrl = page.url();

  await page.getByRole("link", { name: "Add expense" }).first().click();
  await page.locator("#expense-description").fill("Stale dinner");
  await page.locator("#expense-cost").fill("300");
  await page.getByRole("button", { name: "Add expense", exact: true }).last().click();
  await expect(page).toHaveURL(/\/$/);

  await page
    .getByRole("link", { name: new RegExp(groupName) })
    .first()
    .click();
  await page.getByRole("link", { name: /Stale dinner/ }).click();
  await page.getByRole("link", { name: "Edit expense" }).click();
  await page.locator("#expense-description").fill("Ada edit");

  const benContext = await browser.newContext();
  const benPage = await benContext.newPage();
  await signIn(benPage, new URL(groupUrl).pathname, benEmail);
  await benPage.getByRole("link", { name: /Stale dinner/ }).click();
  await benPage.getByRole("link", { name: "Edit expense" }).click();
  await benPage.locator("#expense-description").fill("Ben edit");
  await benPage.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(benPage).toHaveURL(/\/expenses\//);
  await expect(benPage.getByRole("heading", { name: "Ben edit" })).toBeVisible();
  await benContext.close();

  // Let the 2-second live poll pick up the new version before Ada saves.
  await page.bringToFront();
  await page.waitForTimeout(2_500);
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  const stale = page.getByRole("dialog").filter({ hasText: "This expense changed" });
  await expect(stale).toBeVisible();
  await stale.getByRole("button", { name: "Reload latest" }).click();
  await expect(page.locator("#expense-description")).toHaveValue("Ben edit");

  await page.getByRole("link", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Delete expense" }).click();
  await page
    .getByRole("dialog")
    .filter({ hasText: "Delete this expense?" })
    .getByRole("button", { name: "Delete expense" })
    .click();
  await expect(page.getByText("No expenses yet. Add the first one.")).toBeVisible();

  await page.getByRole("button", { name: "Group settings" }).click();
  const settings = page.getByRole("dialog");
  await settings.getByRole("button", { name: "Archive group" }).click();
  const archive = page.getByRole("dialog").filter({ hasText: "The group leaves Home" });
  await archive.getByRole("button", { name: "Archive group" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("the invite link stays in the group after the sheet closes", async ({ page }) => {
  await signIn(page);
  await page
    .getByRole("link", { name: /Baguio Trip/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Invite" }).first().click();

  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Create invite link" }).click();
  const inviteUrl = await sheet.locator(".invite-link__value").innerText();
  await sheet.locator(".dialog__footer").getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Invite" }).first().click();
  await expect(page.getByRole("dialog").locator(".invite-link__value")).toHaveText(inviteUrl);
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "Create invite link" })
  ).toHaveCount(0);
});

test("settings updates the display name and explains closure gates", async ({ page }) => {
  await signIn(page, "/settings");

  await expect(page.getByRole("button", { name: /Account menu for/ })).toHaveCount(0);
  await expect(page.locator("#settings-name")).toHaveAttribute(
    "aria-describedby",
    /settings-name-hint/
  );
  await page.locator("#settings-name").fill("Ada Cruz");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.locator(".settings__name")).toHaveText("Ada Cruz");

  await page.locator("#settings-name").fill("Ada");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.locator(".settings__name")).toHaveText("Ada");

  await page.getByRole("button", { name: "Close account" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Close your account" })).toBeVisible();
  await expect(dialog.getByText("Close these first")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Close account" })).toBeDisabled();
  await page.keyboard.press("Escape");
});

test("a tab change starts at the top", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await page.getByRole("heading", { name: /You're owed|You owe|All square/ }).waitFor();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  await page.getByRole("link", { name: "Activity" }).last().click();
  await expect(page.getByRole("heading", { name: "Activity" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("every signed-in route reflows at 200% text", async ({ page }) => {
  await signIn(page);
  const groupHref = await page
    .getByRole("link", { name: /Baguio Trip/ })
    .first()
    .getAttribute("href");
  if (!groupHref) throw new Error("Baguio Trip link is missing");
  expect(groupHref).toBeTruthy();

  await page.setViewportSize({ width: 320, height: 568 });
  for (const route of ["/", "/friends", "/activity", "/settings", "/add", groupHref]) {
    await page.goto(route, { waitUntil: "networkidle" });
    await page.addStyleTag({ content: "html { font-size: 32px !important; }" });
    await page.waitForTimeout(100);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      )
    ).toBe(0);
  }
});

test("mobile uses 16px fields and group section tabs", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true
  });
  const page = await context.newPage();
  await signIn(page);
  await page.getByRole("heading", { name: /You're owed|You owe|All square/ }).waitFor();
  const actionWidths = await page.locator(".balance-card__actions").evaluate((node) => {
    const width = Math.round(node.getBoundingClientRect().width);
    return [...node.querySelectorAll(".button")].map(
      (button) => Math.round(button.getBoundingClientRect().width) === width
    );
  });
  expect(actionWidths.length).toBeGreaterThan(0);
  expect(actionWidths.every(Boolean)).toBe(true);

  const headerCenters = await page.evaluate(() => {
    const center = (selector: string) => {
      const rect = document.querySelector(selector)?.getBoundingClientRect();
      return rect ? (rect.top + rect.bottom) / 2 : null;
    };
    return {
      brand: center(".page-header__brand"),
      actions: center(".page-header__actions")
    };
  });
  expect(headerCenters.brand).not.toBeNull();
  expect(headerCenters.actions).not.toBeNull();
  expect(Math.abs((headerCenters.brand ?? 0) - (headerCenters.actions ?? 0))).toBeLessThanOrEqual(
    1
  );
  const settleRows = await page.locator(".settle-card .split-line").evaluateAll((nodes) =>
    nodes.map((node) => ({
      height: Math.round(node.getBoundingClientRect().height),
      fontSize: getComputedStyle(node.querySelector(".money")).fontSize,
      borderTop: getComputedStyle(node).borderTopWidth
    }))
  );
  expect(settleRows.length).toBeGreaterThan(1);
  expect(new Set(settleRows.map((row) => row.height)).size).toBe(1);
  expect(new Set(settleRows.map((row) => row.fontSize)).size).toBe(1);
  expect(settleRows.every((row) => row.borderTop === "0px")).toBe(true);
  await expect(page.getByText("BayadPo never moves money.")).toHaveCount(0);

  await page.locator(".page-header__subtitle").tap();
  await expect(page.locator("main")).toHaveCSS("outline-style", "none");

  await page
    .getByRole("link", { name: /Baguio Trip/ })
    .first()
    .click();
  await expect(page.getByRole("button", { name: "Balances" })).toBeVisible();
  await page.getByRole("button", { name: "Expenses" }).click();
  await expect(page.getByRole("heading", { name: "Expenses" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Members" })).toBeHidden();

  await page.getByRole("button", { name: "Activity" }).click();
  await expect(page.getByRole("heading", { name: "Payment history" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Activity" })).toBeVisible();

  await page.goto("/add", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Add expense" })).toBeVisible();
  const fontSize = await page
    .locator("#expense-description")
    .evaluate((node) => getComputedStyle(node).fontSize);
  expect(fontSize).toBe("16px");

  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/", { waitUntil: "networkidle" });
  await page
    .getByRole("link", { name: /Baguio Trip/ })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: "Who pays whom" })).toBeVisible();
  const clippedNames = await page
    .locator(".split-line__name")
    .evaluateAll((nodes) => nodes.some((node) => node.scrollWidth > node.clientWidth + 1));
  expect(clippedNames).toBe(false);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
  ).toBe(0);

  await page.addStyleTag({ content: "html { font-size: 32px !important; }" });
  await expect(page.getByRole("heading", { name: "Who pays whom" })).toBeVisible();
  const scaledTitle = await page
    .locator(".page-header__title")
    .evaluate((node) => Number.parseFloat(getComputedStyle(node).fontSize));
  expect(scaledTitle).toBeGreaterThanOrEqual(48);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
  ).toBe(0);

  await page.goto("/settings", { waitUntil: "networkidle" });
  const settingsBrandCenter = await page.locator(".page-header__brand").evaluate((node) => {
    const rect = node.getBoundingClientRect();
    return (rect.top + rect.bottom) / 2;
  });
  expect(settingsBrandCenter).toBe(headerCenters.brand);

  await context.close();
});
