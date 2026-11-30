# Quickstart Validation: BayadPo Core MVP

**Feature**: `001-bayadpo-core` | **Date**: 2026-11-30

This guide proves the MVP works end to end. It validates the feature; it is not an implementation
tutorial. Run it from the BayadPo repository root.

## Prerequisites

- Windows 11 with WSL2 or a native shell
- Node.js 20 LTS and npm 10+
- Docker Desktop (for local Supabase)
- Supabase CLI (`npx supabase --version` or a global `supabase`)
- Google Chrome for Linux, used by Playwright through `channel: 'chrome'` because the bundled
  Chromium installer does not support Ubuntu 26.04
- Two browser profiles or one normal + one private window for two-user tests
- No Splitwise account or API access is required for the app's own validation; the separate REA
  research plan requires the owner's own account with synthetic data

## Setup

```bash
cd /home/cpm/bayadpo
npm install
npx supabase start
npx supabase db reset
cp .env.example .env.local
npm run dev
```

Local Supabase prints the API URL and keys. Put them in `.env.local`:

```text
VITE_SUPABASE_URL=http://127.0.0.1:55321
VITE_SUPABASE_ANON_KEY=<local anon key>

# Local-only, used by scripts/seed-demo.mjs. Never expose this in the browser.
SUPABASE_SERVICE_ROLE_KEY=<local service role key>
```

The seed creates three local accounts with fake emails and known passwords (documented in
`README.md`), one group, six expenses, two settlements, comments, and activity. Run
`npm run seed:demo` once after reset; keep the service-role key out of every `VITE_` variable.

## Commands

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npm run test:e2e
npx supabase test db
```

Expected: all commands pass with zero errors. E2E runs against a fresh local Supabase database.

## Validation scenarios

### 1. Two-user equal split

1. Sign in as **Ada** and create a group "Baguio Trip" with **Ben** and **Cy**.
2. Add a ₱1,000.00 expense "Dinner", paid by Ada, split equally among the three.
3. Save.
4. Sign in as Ben in the second browser profile and open the group.

Expected:

- The three owed shares are ₱333.34, ₱333.33, and ₱333.33 in the deterministic order; the sum is
  exactly ₱1,000.00.
- The payer's net is the sum of the other two shares (₱666.66 or ₱666.67, depending on which
  participant receives the extra cent), and every net in the group sums to zero.
- Both users see the same expense and balances.

### 2. Unequal splits

Create three expenses in the same group:

- **Rental**, ₱3,000.00, exact amounts: Ada ₱1,500.00, Ben ₱1,000.00, Cy ₱500.00.
- **Groceries**, ₱1,200.00, percentages: 50%, 30%, 20%.
- **Gas**, ₱900.00, shares: Ada 1, Ben 2, Cy 3.

Expected:

- Rental owed amounts are exactly ₱1,500.00 / ₱1,000.00 / ₱500.00.
- Groceries owed amounts are ₱600.00 / ₱360.00 / ₱240.00.
- Gas owed amounts are ₱150.00 / ₱300.00 / ₱450.00.
- Every expense detail shows totals that sum exactly to its cost.

### 3. Settle up

1. As Ben, open the group balances, switch the debt view to **Original**, and choose **Settle** on the
   pairwise debt to Ada.
2. The amount is prefilled with Ben's outstanding pairwise balance.
3. Save.

Expected:

- The active pairwise debt between Ben and Ada clears or reduces by exactly the settlement amount.
- The settlement appears in group activity and both users' dashboards.
- Either user can undo it; undoing restores the previous balance and leaves an undo event.
- Trying to enter an amount above the outstanding balance is blocked with the maximum named.
- The simplified view is a recommendation only; it never offers a payment that would overpay the
  underlying pair.

### 4. Simplify debts

1. Create a group where A owes B ₱100, B owes C ₱100, and C owes A ₱0.
2. Toggle **Simplify debts** on and off.

Expected:

- The original view shows the pairwise edges and is where payments are recorded.
- The simplified view shows the fewest recommended transfers; it is not a settlement context.
- Toggling the view does not change any expense or settlement record.

### 5. Access and privacy

1. Create a fourth account **Dee** who is not in the group.
2. As Dee, request the group URL, an expense URL, and the comments endpoint directly.

Expected:

- Every request returns not found, with no group name, member name, amount, or existence hint.
- Dee cannot add an expense to the group or accept a revoked invite.
- An expired invite shows a clear expiry message and creates no membership.

### 6. Edit and delete

1. As Ada, edit the Dinner cost from ₱1,000.00 to ₱1,200.00.
2. Save, then open the expense history.
3. Delete the expense and confirm.

Expected:

- Balances update immediately for all three members.
- The history shows the before/after cost and the actor.
- The deleted expense disappears from the group list and balances.
- The activity feed still shows the deletion event.
- A second browser editing the old version receives a stale-version error and the latest values.

### 7. Duplicate save and retry

1. Double-tap **Save** on a new expense, or retry the same request.
2. Open the group list.

Expected:

- Exactly one expense exists. The duplicate `client_request_id` returns the first expense instead of
  creating a second.

### 8. Responsive and accessibility

1. Open the dashboard, group detail, composer, expense detail, and settle sheet at 360px, 390px, 412px,
   430px, and 1440px.
2. Tab through the composer and the settle sheet.

Expected:

- No horizontal scrolling or clipped primary actions.
- Focus is visible; the first invalid field receives focus on submit.
- Sheets trap focus and close on Escape.
- Reduced motion removes motion.
- Debt direction is readable without color.

## Expected database invariants

Run `npx supabase test db`. The suite proves:

- Every non-deleted expense has `sum(paid) = cost` and `sum(owed) = cost`.
- Percent splits sum to 10000 basis points; share weights are positive.
- A group has at most 20 active members; an expense has at most 20 participants.
- A member with a non-zero balance cannot be removed.
- A settlement cannot exceed the outstanding balance in its context.
- A non-member cannot read a group, expense, comment, settlement, or activity row.
- A non-participant cannot read a non-group expense.
- A deleted expense is excluded from every balance and list.
- An undone settlement is excluded from balances but remains in history.

## Cleanup

```powershell
npx supabase stop --no-backup
```

Do not point the BayadPo app or migrations at Salo's Supabase project. Use a separate BayadPo cloud
project for deployment.

## Validation log

Date: 2026-11-30

- Scenarios 1–8 were exercised through the Playwright journeys, pgTAP suite, axe scan, and the
  responsive audit. Results are recorded in docs/qa/final-pass.md, docs/qa/responsive-audit.md,
  and docs/qa/accessibility-audit.md.
- The composer supports equal, exact, percentage, and share splits, multiple payers, group and
  direct-friend contexts, categories, notes, create, and edit.
- Settlement create, undo, context selection, and the no-money-movement copy are live.
- Comments are live on expense detail; the author can delete their own comment.
- Invite links, join preview, acceptance, rotation, and expiry are covered by pgTAP and the group UI.
- Account closure is gated by `account_closure_status` and an Edge Function. The destructive path
  was not run against the demo seed; the gate is covered by pgTAP.
- Known deviations: Google OAuth remains deferred; the 20-member/500-expense performance fixture is
  not built; screen-reader review with VoiceOver/NVDA is still manual.
