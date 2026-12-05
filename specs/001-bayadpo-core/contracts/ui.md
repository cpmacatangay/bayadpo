# UI Contracts: BayadPo Core MVP

**Feature**: `001-bayadpo-core` | **Date**: 2026-11-30

## Routes

| Route                  | Screen           | Access                               | Notes                                          |
| ---------------------- | ---------------- | ------------------------------------ | ---------------------------------------------- |
| `/login`               | Sign in          | Public                               | Redirects to `/` when signed in                |
| `/signup`              | Create account   | Public                               | Email/password or Google                       |
| `/auth/callback`       | OAuth callback   | Public                               | Exchanges the code, then redirects             |
| `/`                    | Dashboard        | Authenticated                        | Totals, groups, friends, recent activity       |
| `/groups/:groupId`     | Group detail     | Active member                        | Tabs: Balances, Expenses, Activity             |
| `/friends`             | Friends          | Authenticated                        | List with pairwise net                         |
| `/friends/:userId`     | Friend detail    | Friend                               | Shared groups and expenses                     |
| `/expenses/:expenseId` | Expense detail   | Participant or active group member   | Comments and history                           |
| `/add`                 | Expense composer | Authenticated                        | `?groupId=` or `?friendId=`                    |
| `/settle`              | Settle sheet     | Authenticated                        | `?groupId=` or `?friendId=`; optional `amount` |
| `/activity`            | Activity         | Authenticated                        | Cross-group feed                               |
| `/settings`            | Settings         | Authenticated                        | Profile, account, defaults                     |
| `/join/:token`         | Join group       | Public preview; accept requires auth | Limited preview before sign-in                 |
| `*`                    | Not found        | Public                               | Calm 404 with a link home                      |

## Shell

### Desktop (>= 1024px)

- Left sidebar (240px): BayadPo wordmark, **Home**, **Friends**, **Activity**, and **Settings** at the
  bottom. The overview's primary **Add expense** action lives in the balance ticket.
- Main column: page header, content, max width about 1120px.
- Right rail (optional, >= 1280px): recent activity or group summary. The MVP MAY keep this as a
  collapsible panel rather than a permanent rail.

### Mobile (< 1024px)

- Top bar: BayadPo wordmark and account menu; the page title and back action sit below.
- Bottom navigation: **Home**, **Friends**, **Activity**, **Settings**.
- Primary action: the **Add expense** button in the balance ticket, above the bottom nav with safe-area
  padding.
- The composer and settle sheet are full-screen pages with a sticky save bar.

## Screens

### 1. Sign in / Sign up

- BayadPo mark and a one-line value statement.
- **Continue with Google** is the production sign-in. The email/password form is shown only when
  Supabase reports the email provider enabled (local demo and E2E).
- Inline field errors, a disabled submit while pending, and a recoverable error message.
- Link between sign-in and sign-up.
- No marketing carousel, no social proof, no Splitwise references.

### 2. Dashboard

- Greeting and one-line sub.
- **Balance ticket**: total owed, total owed to you, net position. One number leads; the other two are
  secondary. **Add expense** is the ticket's one primary action.
- **Settle next**: the open person balances, largest first, with the next payment action at the card's
  foot. BayadPo records payments; it never moves money.
- **Groups** panel: one row per active group with name, member count, and the viewer's net.
- **Friends** panel: one row per friend with pairwise net and shared group count, collapsed to the top
  five with **Open friends** in the card footer.
- **Recent activity**: four events with actor, summary, group, and relative time; **Open activity**
  leads to the full feed.
- Empty state: "No groups yet." with an honest next step once group creation exists.
- Archived groups are hidden.

### 3. Group detail

Header:

- Group name, type chip, member avatars/initials, member count.
- Overflow menu: Invite, Add member, Group settings (owner), Archive (owner).

Balances tab:

- Balance ticket for the viewer within the group.
- **Simplify debts** view switch (local view; the saved default is owner-controlled).
- Debt rows: from → to, amount, **Settle** action.
- Member net list, including zero balances.
- Empty state: "All square." with the last activity time.

Expenses tab:

- Newest first, grouped by month.
- Row: description, date, total, payer(s), the viewer's share, comment count.
- Tap opens the expense detail.
- Empty state: "No expenses yet. Add the first one."

Activity tab:

- Group events in reverse chronological order, with cursor pagination.
- Invite/member changes, expense changes, settlements, and comments.

Group settings (owner):

- Name, type, simplify default, archive.
- Member management with removal blocked by a non-zero balance.
- Invite link with copy, expiry, and rotate.

### 4. Expense composer

Fields:

- Context: group name or friend name, changeable before save.
- Description (required, 1-120).
- Cost (required, positive, PHP).
- Date (default today in Manila).
- Category (optional).
- Notes (optional, 0-1000).
- Paid by: one or more participants with paid amounts; the total must equal the cost. A single payer is
  the default. **Split payment** reveals per-person paid amounts.
- Participants: active group members or friends; at least 2, at most 20. The payer is always included.
- Split method tabs: **Equally**, **Exact amounts**, **Percentages**, **Shares**.
- Per-person input for the selected method:
  - Equally: no input; show computed shares.
  - Exact: owed amount per person.
  - Percentages: percentage per person, displayed with two decimals but stored as basis points.
  - Shares: positive integer weight per person.
- Live preview: total paid, total owed, each person's net, and a warning when the totals do not match.
- Save: primary, disabled while invalid or pending. A stale save opens a dialog with **Load latest** and
  **Keep editing**.
- Cancel: returns to the previous screen; warn about unsaved changes.

Validation copy names the exact problem and the remaining amount/percentage.

### 5. Expense detail

- Description, date, category, total, payer(s), and group/friend context.
- Split breakdown: each participant's paid and owed amounts, plus the viewer's net.
- Per-expense repayments, collapsed when the group view is simplified.
- Comments: list, composer, author-only delete.
- History: creation, edits with changed fields, deletion, settlements if relevant.
- Edit and Delete actions for people allowed by the server. Delete opens a confirmation dialog.
- A deleted expense is not reachable; the activity feed keeps the deletion event.

### 6. Settle sheet

- Context: group or friend.
- Direction: **I paid** / **They paid**, defaulted from the viewer's balance.
- Counterparty: prefilled when opened from a debt row; otherwise a picker.
- Amount: prefilled with the full outstanding amount, editable up to that amount.
- Date, note (optional).
- Save: records the settlement and returns to the balance view.
- Undo: available from the settlement's activity entry for either party.
- Copy: "This records a payment. BayadPo does not move money."

### 7. Friends

- Search/filter is deferred; the list is alphabetical with net amounts.
- **Add friend** opens a sheet with an email field. Existing accounts only; a non-account email explains
  that a group invite is the way to bring a new person in.
- Friend row: name, net direction, shared group count.
- Friend detail: total pairwise net, a breakdown by group and the direct (non-group) context, shared
  expenses, activity, and a **Settle** action per context.
- Remove friend is available only when the total pairwise net is zero.

### 8. Activity

- Cross-group feed, newest first.
- Filter chips: All, Expenses, Settlements, Comments. Group filter is available from a group context.
- Each item links to the group or expense when the viewer can read it.
- Empty state explains that activity appears after the first expense.

### 9. Settings

- Profile: display name (editable), email (read-only), avatar (optional; deferred if not built).
- Default currency: PHP, read-only with a "More currencies later" note.
- Groups: a list of groups with the owner's settings shortcut.
- Account: sign out, delete account. Deletion is blocked with a non-zero balance and names the amount.
- About: version, privacy note, "BayadPo does not move money."

### 10. Join group

- Limited preview: group name, type, member count, inviter, expiry.
- Signed-out: **Sign in to join**; after auth, return to the same token.
- Signed-in: **Join group** primary; already a member shows **Open group**.
- Expired/revoked: clear message with a request-new-link instruction; no group details leak.

## Components

| Component           | Responsibility                                                                      |
| ------------------- | ----------------------------------------------------------------------------------- |
| `AppShell`          | Sidebar/bottom nav, page frame, skip link, safe areas                               |
| `BalanceTicket`     | One lead number, two secondary figures, currency formatting, the one primary action |
| `SplitLine`         | Debtor and creditor around one amount, direction in words, pastel identity tile     |
| `DebtRow`           | Direction, counterparty, amount, settle action                                      |
| `GroupRow`          | Group name, member count, viewer net, last activity                                 |
| `FriendRow`         | Name, pairwise net, shared group count, detail link                                 |
| `ExpenseRow`        | Description, date, total, payer, viewer share, comment count                        |
| `MoneyInput`        | Integer-centavos input with locale formatting and validation                        |
| `ParticipantPicker` | Member/friend selection with disabled invalid options                               |
| `PayerEditor`       | Single/multiple payer mode and paid amounts                                         |
| `SplitTabs`         | Four split methods with method-specific inputs                                      |
| `SplitPreview`      | Paid/owed/net preview and mismatch warnings                                         |
| `ActivityItem`      | Actor avatar, summary, group, relative time, link                                   |
| `CommentThread`     | Comment list, composer, author delete                                               |
| `EmptyState`        | Named empty state with one next action                                              |
| `ErrorState`        | Named error with retry and support-safe copy                                        |
| `OfflineBanner`     | Thin strip; writes disabled with a clear message                                    |
| `ConfirmDialog`     | Destructive confirmation with the object named                                      |
| `Sheet`             | Mobile bottom sheet / desktop centered dialog                                       |

## State and query contracts

Query keys:

```ts
["profile"]["dashboard"][("group", groupId)][("friend", userId)][
  ("expenses", { groupId: string | null, friendId: string | null, cursor: object | null })
][("expense", expenseId)][("activity", { groupId: string | null, before: string | null })][
  ("join", token)
];
```

Invalidation:

| Mutation                         | Invalidates                                                                |
| -------------------------------- | -------------------------------------------------------------------------- |
| Create/update/delete expense     | `dashboard`, `group`, `expenses`, `expense`, affected `friend`, `activity` |
| Create/delete settlement         | `dashboard`, `group`/`friend`, `activity`                                  |
| Create/update/archive group      | `dashboard`, `group`                                                       |
| Add/remove member, accept invite | `dashboard`, `group`, `activity`                                           |
| Add/remove friend                | `dashboard`, `friend`                                                      |
| Add/delete comment               | `expense`, `group`, `dashboard`, `activity`                                |
| Update profile                   | `profile`, `dashboard`                                                     |

Optimistic updates are allowed for comments and settlements, with rollback on error. Expense saves wait
for the server response because the server computes shares and increments the version.

## States

- **Loading**: a short line or skeleton that preserves layout; no spinner storm.
- **Empty**: one sentence and one next action.
- **Error**: named message, retry, and a path back. Authorization errors use the not-found screen.
- **Offline**: reads may use cached data; saves are blocked with "You're offline. Try again when
  connected."
- **Stale**: a dialog that shows the latest version and offers **Load latest** or **Keep editing**.
- **Permission denied**: a calm 404, never a hint that the record exists.
- **Deleted**: removed from lists; a direct link shows not found.

## Accessibility

- Every input has a visible label and an accessible description for errors.
- Focus moves to the first invalid field on submit.
- Dialogs and sheets trap focus, close on Escape, and restore focus.
- Debt direction is conveyed by text, not color alone.
- Amounts use tabular numerals and include a currency symbol and accessible label.
- 44-point minimum targets; visible focus rings; no hover-only actions.
- `prefers-reduced-motion` removes transform/opacity motion rather than shortening it.
- Color contrast meets WCAG AA for text and essential controls.

## Visual direction

BayadPo is its own brand and uses the **pastel consumer** app direction:

- **Name**: BayadPo, from the everyday "Bayad po" (here is my payment).
- **Mark**: a receipt torn at the bottom and split into two halves, ink on the left and a pale data
  tint on the right. No pesos-sign cliché, no Splitwise-like green circle.
- **Ground**: cool pale grey `#f3f5f7`; white cards at a 20px radius; flat surfaces with no shadow at
  rest. Depth appears only on menus, dialogs, sheets, and toasts.
- **Ink and chrome**: near-black `#1b1d1f` for primary actions and body text; muted `#5c6064` for
  secondary text; the wordmark is the only blue in the chrome.
- **Data colour**: pale same-hue person and group tiles with the dark of their own hue as ink. The
  viewer is always blue; other people take stable pale green, amber, rose, or plum hues at least 60°
  apart. Cobalt `#1d5fd6` is reserved for links, selection, and focus; positive money is dark green;
  ordinary outgoings stay in ink; red is for destructive actions only.
- **Type**: Manrope Variable for everything, tabular numerals for money. No mono costume, no tracked
  uppercase labels.
- **Shape**: one large 20px card radius, 12px identity tiles, 10px controls, 8px menu rows.
- **Texture**: flat pale tiles and real data, never gradients, glows, glass, icon KPI cards,
  sparklines, or fake charts.
- **Motion**: feedback only, 120–240ms with a strong ease-out; press scale 0.97, menu and dialog
  entrances from 0.96, sheets from their edge. No entrance animation on working screens and no motion
  on functional figures. Reduced motion removes travel and scale.
- **Auth**: a pale blue brand field with the wordmark, the "Keep the tab honest" statement, and an
  example split; the white form card sits on the right. Google is an honest note, not a dead button.
- **Copy**: buttons name the action; errors name the problem and the recovery; BayadPo records
  payments and never moves money.

## Copy rules

- Use "people", "friends", "groups", "expenses", "settle up".
- Never use "Splitwise" in the interface.
- Say "records a payment" or "marks it settled", not "pays" or "transfers".
- Name the exact amount and direction in confirmation and error copy.
- Keep Filipino flavor light and optional; the default is plain English.
