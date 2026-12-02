# Tasks: BayadPo Core MVP

**Input**: Design documents from `/specs/001-bayadpo-core/`

**Prerequisites**: plan.md, spec.md, research.md, research-plan.md, data-model.md, contracts/api.md, contracts/ui.md, quickstart.md

**Phase 0 gate**: Satisfied on 2026-11-30. `research-plan.md` R1-R6 were completed for the available account, and the project owner explicitly accepted wiki-style group editing. Missing percentage/share/multi-payer captures are accepted as spec assumptions and must be covered by deterministic tests.

**Tests**: Included because the BayadPo Constitution and plan require money, RLS, and end-to-end coverage. Write the tests first where a task says so and make them fail before implementation.

**Organization**: Tasks are grouped by user story so each story can be implemented, tested, and demonstrated independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1, US2, etc., only in user-story phases
- Every task includes an exact file path

## Path Conventions

- Single repository at the project root.
- Application: `src/`
- Database: `supabase/`
- Tests: `tests/e2e/`, `supabase/tests/`, and co-located `*.test.ts`
- Documentation: `docs/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the BayadPo project and make the toolchain runnable.

- [x] T001 Create the Vite React TypeScript scaffold with `package.json` (`dev`, `build`, `preview`, `typecheck`, `lint`, `format`, `test`, `test:e2e`, `seed:demo`), `index.html`, `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `.gitignore`, and `README.md`
- [x] T002 Install runtime dependencies in `package.json`: `react@19`, `react-dom@19`, `react-router-dom@7`, `@tanstack/react-query@5`, `zod@3`, `@supabase/supabase-js@2`, `@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-tabs`, `@radix-ui/react-toast`, and `@radix-ui/react-slot`
- [x] T003 Install development dependencies in `package.json`: `vite@7`, `@vitejs/plugin-react`, `typescript@5`, `eslint`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `prettier`, `vitest@3`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, and `@playwright/test`
- [x] T004 Configure Vite, TypeScript, ESLint, and Prettier in `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, and `.prettierrc`
- [x] T005 Configure Vitest and Testing Library in `vitest.config.ts` and `tests/setup.ts`
- [x] T006 Configure Playwright in `playwright.config.ts` with a `webServer` entry, two browser profiles for two-user tests, and the system Google Chrome via `channel: 'chrome'` or `executablePath: '/usr/bin/google-chrome'` because Playwright's bundled Chromium installer does not support Ubuntu 26.04
- [x] T007 Create the source structure `src/app`, `src/domain/money`, `src/domain/balances`, `src/features`, `src/ui/primitives`, `src/ui/tokens`, `src/ui/layout`, `src/lib`, `src/styles`, `src/pages`, `supabase/migrations`, `supabase/tests`, `supabase/functions`, `tests/e2e`, and `tests/fixtures`
- [x] T008 Add `.env.example` with `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and a commented local-only `SUPABASE_SERVICE_ROLE_KEY` for seeding, plus validated client environment access in `src/lib/env.ts`
- [x] T009 Initialize the local Supabase project with `npx supabase init` and `supabase/config.jsonc`
- [x] T010 Add the Supabase client and generated-type placeholder in `src/lib/supabase.ts` and `src/lib/database.types.ts`
- [x] T011 Add the shared error mapper and query-key registry in `src/lib/errors.ts` and `src/lib/queryKeys.ts`
- [x] T012 Add the global CSS reset, design tokens, typography, and reduced-motion rules in `src/styles/global.css` and `src/ui/tokens/tokens.css`
- [x] T013 Add the app entry, providers, router skeleton, and error boundaries in `src/main.tsx`, `src/app/App.tsx`, `src/app/providers.tsx`, `src/app/ErrorBoundary.tsx`, and `src/app/RouteErrorBoundary.tsx`
- [x] T014 Write run, environment, migration, seed, and verification instructions in `README.md`, then initialize git with the first commit

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database, auth, design system, and shared domain logic that every user story needs.

**CRITICAL**: No user story work can begin until this phase is complete.

### Database and access

- [x] T015 Create `supabase/migrations/0001_identity.sql`: `currencies` (`code char(3)` PK, `name`, `symbol`, `minor_unit 0-3`), `categories` (`id integer` PK, `name` unique 1-40 chars, `icon` 1-40, `sort`), and `profiles` (`id uuid` PK FK `auth.users(id)` on delete restrict, `display_name` 1-50 chars, `avatar_url` nullable, `default_currency char(3)` default `'PHP'`, `locale` 2-20 chars default `'en-PH'`, `deleted_at` nullable, timestamps), plus the auth-user trigger and updated-at trigger
- [x] T016 Create `supabase/migrations/0002_friends.sql`: `friendships` with `user_a <> user_b`, `user_a < user_b`, `unique (user_a, user_b)`, and the `is_friend_of(uuid, uuid)` helper
- [x] T017 Create `supabase/migrations/0003_groups.sql`: `group_type` enum (`home`, `trip`, `couple`, `other`), `groups` (`name` 1-80 chars, `default_currency`, `simplify_by_default`, `created_by`, `archived_at`), `group_members` (`left_at >= joined_at`, PK `(group_id, user_id)`), `group_invites` (`token_hash` 64 hex chars unique, optional email 3-254 chars, `expires_at` 7 days after creation, `accepted_at`, `accepted_by`, `revoked_at`), the 20-active-member limit trigger, and the `is_group_member` / `shares_group_with` helpers
- [x] T018 Create `supabase/migrations/0004_expenses.sql`: `split_method` enum (`equal`, `exact`, `percent`, `shares`), `expenses` (`description` 1-120 chars, `details` 0-1000 chars, `cost_minor > 0`, `currency_code`, `category_id`, `version > 0`, `unique (created_by, client_request_id)`, soft-delete fields), `expense_participants` (`paid_share_minor >= 0`, `owed_share_minor >= 0`, `split_value` nullable), indexes, and the `can_read_expense` helper
- [x] T019 Add the deferred expense invariant trigger in `supabase/migrations/0004_expenses.sql`: at least 2 and at most 20 participants; `sum(paid_share_minor) = cost_minor`; `sum(owed_share_minor) = cost_minor`; `percent` split values are 0-10000 and sum to 10000; `shares` values are positive integers; `exact` values sum to the cost; `equal` split values are null
- [x] T020 Create `supabase/migrations/0006_balances.sql` with `group_net`, `group_original_debts`, and `group_simplified_debts`: positive net means owed, negative means owes; largest-debtor/largest-creditor matching with ascending `user_id` tie-break
- [x] T021 Extend `supabase/migrations/0006_balances.sql` with `non_group_pair_net`, `friend_net` (group pairwise + direct non-group + direct settlements), and `dashboard_totals` computed once from all pairwise contexts without double-counting groups
- [x] T022 Create `supabase/migrations/0005_settlements.sql`: `from_user_id <> to_user_id`, `amount_minor > 0`, `note` 0-300 chars, optional `group_id`, soft-delete fields, indexes, and the sorted-pair advisory-lock helpers
- [x] T023 Create `supabase/migrations/0007_activity.sql`: `activity_type` enum, append-only `activity_events` (`metadata jsonb` max 8 KiB, `group_id`/`expense_id`/`settlement_id` nullable), and `comments` (`body` 1-1000 chars, soft-delete fields) with indexes
- [x] T024 Create `supabase/migrations/0008_rls.sql` read policies for `profiles`, `friendships`, `groups`, and `group_members`: related users only; active members for group rows; own row for historical membership. Revoke all direct client select on `group_invites` so neither `token_hash` nor `email` is readable; invite access goes through the RPCs only
- [x] T025 Extend `supabase/migrations/0008_rls.sql` with policies for `expenses`, `expense_participants`, `settlements`, `comments`, and `activity_events`: participant or active group member; group member or settlement party; `can_read_expense` for comments and event history
- [x] T026 Extend `supabase/migrations/0008_rls.sql` with table grants: revoke all writes from `anon`/`authenticated`; do not grant direct `select` on `group_invites`; grant only the table reads the UI needs; set `search_path = public, pg_temp` on every security-definer function; keep `categories`/`currencies` readable by `anon`. Except for the anon `get_join_preview` grant in T027, RPC execute grants are applied in T143 after every function exists.
- [x] T027 Create `supabase/migrations/0009_rpcs.sql` read functions: `get_dashboard` and `get_group` with the full totals, member-net, original-debt, and simplified-debt payloads in `contracts/api.md`, plus `list_expenses`, `get_expense`, and `get_join_preview`; grant `execute` on `get_join_preview(text)` to `anon`. US1 depends on these payloads, so do not leave balances for US3
- [x] T028 Extend `supabase/migrations/0009_rpcs.sql` with `add_friend`, `remove_friend`, `create_group`, `update_group`, `archive_group`, `add_group_member`, `remove_group_member`, `create_group_invite`, `accept_group_invite`, and `set_group_simplify`
- [x] T029 Extend `supabase/migrations/0009_rpcs.sql` with `create_expense`, `update_expense`, and `delete_expense`; every mutation writes its activity event in the same transaction. Run `supabase db reset` and smoke-test the expense RPCs
- [x] T030 Seed reference data in `supabase/seed.sql`: PHP plus USD/EUR/JPY currencies, the static category list, and no production personal data
- [x] T031 Create `scripts/seed-demo.mjs` and the `seed:demo` npm script: three local accounts, one group, six expenses covering every split method, two settlements, comments, and activity; use local-only fake emails and a local-only service-role key from the environment
- [x] T032 Create the pgTAP harness in `supabase/tests/helpers.sql` and `supabase/tests/README.md`: auth-claim impersonation, test-user creation, group/expense builders, and run instructions
- [x] T033 [P] Add SQL money vectors in `supabase/tests/money_vectors.test.sql`: ₱100 / 3, exact sums, 50/30/20 percentages, 1/2/3 shares, one-cent remainder, zero-weight rejection, multiple payers, paid/owed invariants
- [x] T034 [P] Add SQL invariant tests in `supabase/tests/invariants.test.sql`: 2-20 participants, 20-member limit, settlement amount limits, version increments, soft-delete exclusion, group owner self-removal block, and duplicate `client_request_id` idempotency
- [x] T035 [P] Add SQL access tests in `supabase/tests/access.test.sql`: group member, non-member, friend, non-friend, non-group participant, historical member, expired invite, closed profile, denied-without-existence, a non-friend group member cannot read `group_invites` or any invitee email, and account-lookup errors expose no group or expense data

### Authentication and application shell

- [x] T036 Create the auth provider and session hooks in `src/features/auth/AuthProvider.tsx`, `src/features/auth/useSession.ts`, and `src/features/auth/authApi.ts`: email/password sign-in and sign-up, session restore, and sign-out
- [x] T037 Create `src/features/auth/SignInPage.tsx` and `src/features/auth/SignUpPage.tsx` with field validation, pending states, and recoverable errors; Google sign-in is wired through Supabase OAuth and config-gated by provider credentials
- [x] T038 Create `src/app/RequireAuth.tsx` with redirect-to-login, post-login return path, and sign-out handling
- [x] T039 Create `src/ui/layout/AppShell.tsx`, `Sidebar.tsx`, `BottomNav.tsx`, `PageHeader.tsx`, and `SkipLink.tsx` with desktop sidebar and mobile four-tab navigation
- [x] T040 Create form primitives in `src/ui/primitives/Button.tsx`, `Input.tsx`, `Field.tsx`, `Select.tsx`, `Checkbox.tsx`, and `Textarea.tsx` with 44-point targets and accessible error wiring
- [x] T041 [P] Create Radix-based `src/ui/primitives/Dialog.tsx`, `Sheet.tsx`, `Tabs.tsx`, `DropdownMenu.tsx`, and `Toast.tsx` with focus trapping, Escape close, and focus restore
- [x] T042 [P] Create feedback primitives in `src/ui/primitives/EmptyState.tsx`, `ErrorState.tsx`, `OfflineBanner.tsx`, and `ConfirmDialog.tsx`
- [x] T043 [P] Create `src/ui/primitives/MoneyInput.tsx` and `src/lib/format.ts`: integer-centavos input, `Intl.NumberFormat('en-PH', { currency: 'PHP' })`, Manila date formatting, and tests in `src/lib/format.test.ts`
- [x] T044 [P] Create `src/domain/money/types.ts`, `allocateRemainder.ts`, and `allocateRemainder.test.ts`: floor allocation, largest fractional remainder, ascending `user_id` tie-break, and exact sum preservation
- [x] T045 [P] Create `src/domain/money/splitEqual.ts` and `splitEqual.test.ts`: ₱100 / 3, ₱1 / 3, one participation, and deterministic remainder order
- [x] T046 [P] Create `src/domain/balances/types.ts`, `netPositions.ts`, and `netPositions.test.ts`: `paid - owed`, settlement effects (`+amount` from, `-amount` to), and zero-sum group nets
- [x] T047 [P] Create `src/domain/balances/computeOriginalDebts.ts` and `computeOriginalDebts.test.ts`: per-expense debtor/creditor matching, aggregation, and settlement reduction
- [x] T048 [P] Create `src/domain/balances/simplifyDebts.ts` and `simplifyDebts.test.ts`: largest debtor/creditor matching, terminal zero balances, deterministic ties, and no more transfers than the original view
- [x] T049 Create the router shell, lazy-loading boundary, and not-found route in `src/app/routes.tsx` and `src/pages/NotFoundPage.tsx`; feature routes are wired in T066
- [x] T050 Create `src/lib/mutations.ts`, `src/lib/queryOptions.ts`, and the QueryClient defaults in `src/app/providers.tsx`: error normalization, retry policy, invalidation helpers, and `liveQueryOptions` with `refetchInterval: 2000` plus refetch-on-focus for dashboard, group, friend, and expense queries

**Checkpoint**: Local Supabase runs; auth works; the shell and primitives render; the schema, RPCs, RLS, money engine, and balance engine pass their tests.

---

## Phase 3: User Story 1 - Record a group expense and see who owes whom (Priority: P1) MVP

**Goal**: A member records an equal-split group expense and every member sees the expense and resulting balances.

**Independent Test**: Use the seeded group with three people, add a ₱100 expense paid by one person split equally, and verify each member's balance and the group expense list.

### Tests for User Story 1

- [x] T051 [P] [US1] Add SQL coverage for an equal group expense and resulting balances in `supabase/tests/us1_equal_expense.test.sql`
- [x] T052 [P] [US1] Add the Playwright equal-expense journey in `tests/e2e/us1-group-expense.spec.ts`: sign in as two users, open the seeded group, add the expense as Ada, verify Ada's balance immediately, and assert Ben's balance updates within 2 seconds through the live refetch policy

### Implementation for User Story 1

- [x] T053 [US1] Create typed expense API wrappers and query hooks in `src/features/expenses/api.ts`, `src/features/expenses/useExpenses.ts`, and `src/features/expenses/types.ts`
- [x] T054 [US1] Create the dashboard page shell and data hook in `src/features/dashboard/useDashboard.ts` and `src/pages/DashboardPage.tsx`: greeting, group rows, friend rows, and placeholders for the balance ticket and recent activity; live totals are wired in T100 and activity in T132
- [x] T055 [US1] Create the group page shell and data hook in `src/features/groups/useGroup.ts` and `src/pages/GroupPage.tsx`: header, member count, tabs, and primary actions
- [x] T056 [US1] Create `src/features/balances/BalanceTicket.tsx` and the group balances tab in `src/pages/GroupPage.tsx`: member net list and debt rows using the `get_group` payload
- [x] T057 [US1] Create `src/features/expenses/ExpenseRow.tsx` and the group expenses tab: description, date, payer, total, viewer share, comment count, and cursor pagination through `list_expenses`
- [x] T058 [US1] Create `src/features/expenses/ExpenseDetailPage.tsx` and `useExpense.ts`: header, paid/owed breakdown, repayments, and a history placeholder
- [x] T059 [US1] Create `src/features/expenses/ExpenseComposerPage.tsx` with context, description (1-120), cost, date, category, and notes (0-1000) fields
- [x] T060 [US1] Create `src/features/expenses/PayerEditor.tsx` for single and multiple payers; require every payer to be a participant, every paid share to be `>= 0`, and `sum(paid_share_minor) = cost_minor`
- [x] T061 [US1] Create `src/features/expenses/ParticipantPicker.tsx`: active group members for a group expense or friends for a direct expense, at least 2 and at most 20, no duplicates, payer included
- [x] T062 [US1] Create `src/features/expenses/SplitPreview.tsx` for equal shares: show each person's paid, owed, and net amounts, plus the deterministic remainder order
- [x] T063 [US1] Wire `create_expense` with `split_method = 'equal'` in `src/features/expenses/api.ts`; invalidate `dashboard`, `group`, `expenses`, affected `friend`, and `activity` for the saver, and apply `liveQueryOptions` so other participants refresh within 2 seconds
- [x] T064 [US1] Wire edit and soft delete with version checks in `src/features/expenses/api.ts` and `ExpenseDetailPage.tsx`; group expenses are editable by any active member, non-group expenses by the creator or a payer
- [x] T065 [US1] Add the stale-version dialog and reload flow in `src/features/expenses/StaleVersionDialog.tsx`
- [x] T066 [US1] Wire routes `/`, `/groups/:groupId`, `/expenses/:expenseId`, and `/add` in `src/app/routes.tsx`; the composer is a full-screen page on phone and a centered dialog on desktop
- [x] T067 [US1] Add loading, empty, error, and offline states to `src/pages/DashboardPage.tsx`, `src/pages/GroupPage.tsx`, `src/features/expenses/ExpenseDetailPage.tsx`, and `src/features/expenses/ExpenseComposerPage.tsx`
- [x] T068 [US1] Add the equal-expense seed records and a local demo path in `scripts/seed-demo.mjs` for the three-person ₱100 scenario
- [x] T069 [US1] Verify mobile layout at 360px and 390px for the dashboard, group, composer, and expense detail; record results in `docs/qa/us1-responsive.md` and fix clipping, bottom-nav overlap, and sticky-save issues
- [x] T070 [US1] Run quickstart scenario 1 end to end and record any fixes in `specs/001-bayadpo-core/quickstart.md`

**Checkpoint**: User Story 1 works independently with seeded friends and a group, and both users see matching balances.

---

## Phase 4: User Story 2 - Split an expense unequally (Priority: P1)

**Goal**: A person records exact, percentage, or share splits and sees the result before saving.

**Independent Test**: Record a ₱100 expense with 50%, 30%, and 20% and verify the owed amounts are ₱50, ₱30, and ₱20 and total exactly ₱100.

### Tests for User Story 2

- [x] T071 [P] [US2] Add unit tests for exact, percentage, and share allocation in `src/domain/money/splitExact.test.ts`, `splitPercent.test.ts`, and `splitShares.test.ts`
- [x] T072 [P] [US2] Add SQL coverage for all split methods and invalid totals in `supabase/tests/us2_split_methods.test.sql`
- [x] T073 [P] [US2] Add the Playwright split-modes journey in `tests/e2e/us2-split-modes.spec.ts`: exact, percentage, share, mismatch, and save

### Implementation for User Story 2

- [x] T074 [US2] Implement `src/domain/money/splitExact.ts`: owed amounts must sum exactly to the cost; return field-level differences
- [x] T075 [US2] Implement `src/domain/money/splitPercent.ts`: integer basis points 0-10000, sum exactly 10000, proportional floor allocation, largest-remainder distribution
- [x] T076 [US2] Implement `src/domain/money/splitShares.ts`: positive integer weights, proportional floor allocation, largest-remainder distribution
- [x] T077 [US2] Extend `create_expense` in `supabase/migrations/0009_rpcs.sql` to validate and compute exact, percentage, and share splits; reject zero shares, percentages not summing to 10000, and exact amounts not summing to the cost
- [x] T078 [US2] Extend `update_expense` in `supabase/migrations/0009_rpcs.sql` with the same split-method validation and preserve `group_id`/`currency_code`
- [x] T079 [US2] Create `src/features/expenses/SplitTabs.tsx` with Equal, Exact amounts, Percentages, and Shares; persist the selected method in the composer state
- [x] T080 [US2] Create `src/features/expenses/ExactSplitEditor.tsx`: per-person owed amounts, remaining difference, and inline error copy
- [x] T081 [US2] Create `src/features/expenses/PercentSplitEditor.tsx`: display two decimals, store integer basis points, show remaining percentage
- [x] T082 [US2] Create `src/features/expenses/SharesSplitEditor.tsx`: positive integer weights and per-person computed amounts
- [x] T083 [US2] Extend `SplitPreview.tsx` to show paid/owed/net for every method and name the remaining amount or percentage when totals do not match
- [x] T084 [US2] Render the stored `split_value` and method-specific breakdown in `ExpenseDetailPage.tsx`
- [x] T085 [US2] Verify mobile and validation behavior for all four split editors in `src/features/expenses/`; fix keyboard, numeric input, and focus issues

**Checkpoint**: All four split methods save authoritative amounts and render correctly.

---

## Phase 5: User Story 3 - See balances and settle up (Priority: P1)

**Goal**: Members see original and simplified debts, record a settlement, and undo it.

**Independent Test**: Leave one member owing another, record a full settlement, and verify the active balance clears and the settlement appears in activity.

### Tests for User Story 3

- [x] T086 [P] [US3] Add SQL coverage for original debts, simplified debts, settlements, overpayment rejection, and settlement undo in `supabase/tests/us3_balances.test.sql`
- [x] T087 [P] [US3] Add unit scenarios for debtor/creditor matching and direction reversal in `src/domain/balances/simplifyDebts.test.ts`
- [x] T088 [P] [US3] Add the Playwright settle-up journey in `tests/e2e/us3-settle.spec.ts`: open a debt, settle the full amount, verify zero, undo, verify restoration

### Implementation for User Story 3

- [x] T089 [US3] Implement `create_settlement` in `supabase/migrations/0009_rpcs.sql`: one party must be the caller; group context requires active membership; direct context requires friendship; amount must not exceed the context balance; use the sorted-pair advisory lock
- [x] T090 [US3] Implement `delete_settlement` in `supabase/migrations/0009_rpcs.sql`: either party may undo; soft delete; write `settlement_deleted`; restore the balance
- [x] T091 [US3] Verify the full `get_group` payload from T027 in `supabase/migrations/0009_rpcs.sql` against `contracts/api.md`; add any missing balance or member fields and cover the group balance view
- [x] T092 [US3] Verify the full `get_dashboard` payload from T027 in `supabase/migrations/0009_rpcs.sql`; add any missing totals and confirm group and friend rows are not double-counted
- [x] T093 [US3] Implement `get_friend` in `supabase/migrations/0009_rpcs.sql` with `friend.net_minor`, `direct_net_minor`, per-group balances, shared expenses, and activity
- [x] T094 [US3] Create `src/features/balances/DebtRow.tsx` with direction, counterparty, amount, and a Settle action
- [x] T095 [US3] Create `src/features/balances/SimplifyToggle.tsx`: local view switch for every member; saved default is owner-controlled
- [x] T096 [US3] Create `src/features/settlements/SettleSheet.tsx`: context, direction, counterparty, prefilled full amount, date, note, and the "does not move money" copy
- [x] T097 [US3] Wire settlement create/delete mutations in `src/features/settlements/api.ts`; invalidate `dashboard`, `group`/`friend`, `activity`, and `expenses`, and apply `liveQueryOptions` so the other party sees the updated balance within 2 seconds
- [x] T098 [US3] Create settlement history and undo UI in `src/features/settlements/SettlementHistory.tsx` and the activity feed
- [x] T099 [US3] Create `src/pages/FriendsPage.tsx` and `src/pages/FriendDetailPage.tsx` with total net, per-group breakdown, direct balance, and per-context Settle actions
- [x] T100 [US3] Wire dashboard totals, active debts, and group net rows in `src/pages/DashboardPage.tsx` using `liveQueryOptions` so the dashboard refreshes within 2 seconds
- [x] T101 [US3] Add named validation errors for zero amounts, overpayment, wrong direction, and a settlement against a zero balance in `src/features/settlements/errors.ts`
- [x] T102 [US3] Verify balance and settle layouts at 390px and 1440px; record results in `docs/qa/us3-responsive.md` and fix long amounts, debt-row wrapping, and sheet height
- [x] T103 [US3] Run quickstart scenarios 3 and 4 (settle and simplify) and record fixes in `quickstart.md`
- [x] T104 [US3] Add `EXPLAIN ANALYZE` checks for the group and dashboard balance functions in `supabase/tests/balances.test.sql` and add missing indexes

**Checkpoint**: Balances match the expense data, simplified debts settle to zero, and settlements are reversible.

---

## Phase 6: User Story 4 - Add friends, create a group, and invite someone (Priority: P2)

**Goal**: A person adds friends, creates a group, manages members, and shares a 7-day invite link.

**Independent Test**: Create a group, generate an invite, join in a second session, and verify the new member sees the group.

### Tests for User Story 4

- [x] T105 [P] [US4] Add SQL coverage for friends, group creation, member limits, invite expiry/rotation, targeted-email invites, removal guards, and direct non-group expense visibility in `supabase/tests/us4_social.test.sql`
- [x] T106 [P] [US4] Add the Playwright invite/join journey in `tests/e2e/us4-invite.spec.ts`: create, invite, sign in as the second user, join, verify access, create a direct friend expense, and verify a third user cannot see it

### Implementation for User Story 4

- [x] T107 [US4] Create friends API wrappers and hooks in `src/features/friends/api.ts`, `useFriends.ts`, and `types.ts`
- [x] T108 [US4] Create `src/pages/FriendsPage.tsx` rows and `src/features/friends/FriendRow.tsx`: name, net direction, shared group count, and detail link
- [x] T109 [US4] Create `src/features/friends/AddFriendSheet.tsx`: existing-account email only, self/duplicate errors, and a clear "No BayadPo account uses this email yet" error that exposes no group or expense data
- [x] T110 [US4] Add the remove-friend guard and confirmation in `src/features/friends/RemoveFriendDialog.tsx`; block a non-zero pairwise net
- [x] T111 [US4] Create `src/features/groups/CreateGroupPage.tsx`: name (1-80), type, simplify default, optional existing-account member emails
- [x] T112 [US4] Create `src/features/groups/GroupSettingsSheet.tsx`: owner-only name, type, simplify default, and archive
- [x] T113 [US4] Create `src/features/groups/MemberList.tsx` and add-member sheet: existing accounts only, 20-active-member limit, rejoin a removed member
- [x] T114 [US4] Add owner-only remove-member flow in `src/features/groups/RemoveMemberDialog.tsx`; block non-zero balance and self-removal
- [x] T115 [US4] Create `src/features/groups/InviteLinkSheet.tsx`: generate, copy, expiry display, rotate, and revoke-old-link behavior
- [x] T116 [US4] Create `src/pages/JoinGroupPage.tsx` and `src/features/groups/useJoinPreview.ts`: public limited preview, sign-in gate, accept, already-member state, expired/revoked state
- [x] T117 [US4] Wire `accept_group_invite` in `src/features/groups/api.ts` and redirect to the joined group
- [x] T118 [US4] Wire archive in `src/features/groups/api.ts` and hide archived groups from active lists
- [x] T119 [US4] Add dashboard create-group and add-friend actions plus empty states for no friends and no groups in `src/pages/DashboardPage.tsx`
- [x] T120 [US4] Add named errors for duplicate friend/member, expired invite, full group, and non-account email; assert that account-lookup errors expose no group, expense, settlement, comment, or activity data
- [x] T121 [US4] Verify social screens at 360px and 1440px and run quickstart scenario 5 (access/invite)
- [x] T122 [US4] Update `scripts/seed-demo.mjs` with a second group and an active invite for local testing

**Checkpoint**: Friends, groups, members, archive, and invite links work; an outsider still cannot read group data.

---

## Phase 7: User Story 5 - Review activity and discuss an expense (Priority: P2)

**Goal**: Members see a trustworthy feed of changes and can comment on an expense.

**Independent Test**: Edit an expense, add a comment, and verify both appear in the expense history and group activity in order.

### Tests for User Story 5

- [x] T123 [P] [US5] Add SQL coverage for activity visibility, comment access, author-only delete, and deleted-expense events in `supabase/tests/us5_activity.test.sql`
- [x] T124 [P] [US5] Add the Playwright activity/comment journey in `tests/e2e/us5-activity.spec.ts`

### Implementation for User Story 5

- [x] T125 [US5] Audit every mutation RPC in `supabase/migrations/0009_rpcs.sql`; ensure each writes exactly one activity event with actor, type, and a before/after summary
- [x] T126 [US5] Implement `list_activity` in `supabase/migrations/0009_rpcs.sql` with cursor pagination, group filter, and per-event access filtering
- [x] T127 [US5] Implement `add_comment` and `delete_comment` in `supabase/migrations/0009_rpcs.sql` with 1-1000 character bodies and author-only delete
- [x] T128 [US5] Create the activity API and hooks in `src/features/activity/api.ts`, `useActivity.ts`, and `types.ts`
- [x] T129 [US5] Create `src/pages/ActivityPage.tsx` and `src/features/activity/ActivityItem.tsx`: reverse chronological feed, filters, relative time, and links
- [x] T130 [US5] Add the group Activity tab in `src/pages/GroupPage.tsx`
- [x] T131 [US5] Create `src/features/expenses/ExpenseHistory.tsx` and the comments thread in `src/features/comments/CommentThread.tsx` and `CommentComposer.tsx`
- [x] T132 [US5] Wire dashboard recent activity to `list_activity` and show the five newest events in `src/pages/DashboardPage.tsx`
- [x] T133 [US5] Add deleted-expense and undone-settlement states to `src/features/activity/ActivityItem.tsx` and `src/features/expenses/ExpenseHistory.tsx`
- [x] T134 [US5] Add empty, loading, and error states for activity and comments; run quickstart scenario 6 (edit/delete history)

**Checkpoint**: Activity and comments are visible only to authorized people and tell a consistent story.

---

## Phase 8: User Story 6 - Manage profile and group preferences (Priority: P3)

**Goal**: A person updates their profile, controls a group's simplify default, and closes an account only when allowed.

**Independent Test**: Change the display name, toggle a group's simplify setting, and verify the zero-balance account-closure gate.

### Tests for User Story 6

- [x] T135 [P] [US6] Add SQL coverage for profile updates, closed profiles, account-closure balance gate, and owner-of-active-group gate in `supabase/tests/us6_profile.test.sql`
- [x] T136 [P] [US6] Add the Playwright settings journey in `tests/e2e/us6-settings.spec.ts`

### Implementation for User Story 6

- [x] T137 [US6] Create profile API and hooks in `src/features/profile/api.ts` and `useProfile.ts`; implement `update_profile` with display name 1-50 chars
- [x] T138 [US6] Create `src/pages/SettingsPage.tsx` with profile form, read-only email, PHP currency note, and sign-out
- [x] T139 [US6] Add the owner-only simplify default control in `src/features/groups/GroupSettingsSheet.tsx`, including the local view switch behavior
- [x] T140 [US6] Create `src/features/profile/CloseAccountSheet.tsx`: explain the balance and group-owner gates; call the Edge Function; sign out on success
- [x] T141 [US6] Create `supabase/functions/delete-account/index.ts`: verify JWT, compute net, block a non-zero balance or ownership of an active group with other members, anonymize to `Former member`, remove friendships and active memberships, archive solo groups, delete the auth user, return success
- [ ] T142 [US6] Verify settings at 360px and 1440px; run quickstart scenario 7 (account closure) and update `quickstart.md`

**Checkpoint**: Profile and group preferences persist; account closure cannot orphan a balance or a group.

---

## Phase 8b: RPC Grants

**Purpose**: Grant execute after every RPC exists, without forward-reference failures.

- [x] T143 Create `supabase/migrations/0010_grants.sql`: grant execute on every public RPC to `authenticated`; confirm `get_join_preview(text)` is executable by `anon`; verify `search_path` on every security-definer function; do not grant table writes. After all RPCs exist, regenerate `src/lib/database.types.ts` with `npx supabase gen types typescript --local`

**Checkpoint**: Every RPC is executable by the intended role, and no table write is granted.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Harden the product across every story.

- [x] T144 [P] Run the responsive audit at 360, 390, 412, 430, and 1440 widths for every primary screen; record results in `docs/qa/responsive-audit.md` and fix overflow, clipping, and touch targets
- [x] T145 [P] Run the accessibility audit and record results in `docs/qa/accessibility-audit.md`: keyboard order, focus trapping/restore, labels, contrast, reduced motion, and debt direction without color
- [ ] T146 [P] Run the performance review and record results in `docs/qa/performance-review.md`: bundle size, route lazy-loading, query waterfalls, `EXPLAIN ANALYZE` for dashboard/group/friend balance queries, and a repeatable p95 measurement for SC-004 using a seeded 20-member, 500-expense group
- [x] T147 [P] Run the security review and record results in `docs/qa/security-review.md`: RLS matrix, revoked writes, function `search_path`, invite token hashing/expiry, service-role isolation, and unauthorized existence leaks
- [x] T148 [P] Audit loading, empty, error, offline, stale-version, deleted, and permission-denied states across every screen and record results in `docs/qa/states-audit.md`
- [x] T149 [P] Add the CI workflow in `.github/workflows/ci.yml`: typecheck, lint, unit tests, build, pgTAP, and Playwright
- [x] T150 [P] Finalize `docs/rea/capture-index.md` and `docs/rea/parity-notes.md` from the completed `research-plan.md` R1-R6; include only redacted evidence and keep credentials, cookies, tokens, and personal data out of the repository
- [x] T151 [P] Add the optional PWA manifest and install shell in `public/manifest.webmanifest`, `public/icons/`, and `src/features/pwa/InstallSection.tsx`
- [x] T152 Update `README.md` with architecture, run/test commands, demo accounts, local Supabase, and the BayadPo cloud-project separation note
- [x] T153 Run all eight quickstart scenarios in `specs/001-bayadpo-core/quickstart.md`; record expected results and any known gaps
- [x] T154 Run `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, `npm run test:e2e`, and `npx supabase test db` from `package.json`; fix every failure
- [x] T155 Do a final two-user manual pass and record results in `docs/qa/final-pass.md`: create group, invite, equal expense, unequal expense, simplify, settle, undo, edit, delete, activity, comment, settings
- [x] T156 Do the final design and scope review and record results in `docs/qa/design-review.md`: original BayadPo identity, no Splitwise assets or copy, consistent type/spacing/color, no generic-kit feel, and no deferred receipts/recurring/search/export/notification/payment/native screens, routes, or dependencies
- [x] T157 Commit the MVP with a clean working tree and a short release note in `README.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies; can start immediately.
- **Foundational (Phase 2)**: Depends on Setup; blocks every user story.
- **User Story 1 (Phase 3)**: Depends on Foundational. Uses seeded friends/groups for its independent test.
- **User Story 2 (Phase 4)**: Depends on US1's composer and expense API.
- **User Story 3 (Phase 5)**: Depends on US1's expenses and the balance functions; US2 is recommended before the full settle demo but not a hard blocker.
- **User Story 4 (Phase 6)**: Depends on Foundational; can start in parallel with US1 after the schema and auth are stable.
- **User Story 5 (Phase 7)**: Depends on US1 and US3 for meaningful events; comments can start after US1.
- **User Story 6 (Phase 8)**: Depends on Foundational auth and US4's group ownership rules.
- **RPC Grants (Phase 8b)**: Depends on US3, US5, and US6 RPC tasks; every function must exist before execute is granted.
- **Polish (Phase 9)**: Depends on all desired stories and Phase 8b.

### User Story Dependencies

- **US1 (P1)**: No story dependency after Foundational; first usable slice.
- **US2 (P1)**: Depends on US1 composer.
- **US3 (P1)**: Depends on US1 expenses; benefits from US2 for all split modes.
- **US4 (P2)**: Independent after Foundational; its full group UI replaces seeded setup.
- **US5 (P2)**: Depends on US1 and US3; comments depend on US1.
- **US6 (P3)**: Depends on Foundational and US4 ownership rules.

### Within Each User Story

- Write the failing test before the implementation task where a test task exists.
- Schema/RPC before API wrappers; API wrappers before screens; screens before E2E.
- Shared primitives before page-specific composition.
- Story complete and independently validated before moving to the next priority.

### RPC Ownership

- T027 owns the base `get_dashboard`, `get_group`, `list_expenses`, `get_expense`, and `get_join_preview` functions.
- T028 owns social writes except `update_profile`; T029 owns expense writes only.
- T089/T090 own settlements; T093 owns `get_friend`; T126 owns `list_activity`; T127 owns comments; T137 owns `update_profile`.
- A story task must not re-create a function another task already owns. Extend it or add tests instead.

### Parallel Opportunities

- Setup: T004/T005, T007/T008, T012/T013 can run in parallel after the package files are stable.
- Foundational: T033/T034/T035 are parallel; T041/T042/T043/T044/T045/T046/T047/T048 are parallel once migrations are applied.
- US1: T051/T052 are parallel; T053/T054/T055 and T059/T060/T061 can run in parallel on different files.
- US2: T071/T072/T073 are parallel; T074/T075/T076 are parallel; T080/T081/T082 are parallel.
- US3: T086/T087/T088 are parallel; T094/T095/T096 are parallel.
- US4: T105/T106 are parallel; T107/T108 and T111/T112 can run in parallel.
- US5: T123/T124 are parallel; T128/T129/T130/T131 can be split by file.
- US6: T135/T136 are parallel; T137/T138 and T140/T141 can run in parallel.
- Polish: T144 through T151 are parallel audits.

---

## Parallel Example: User Story 1

```text
Task: "Add SQL coverage for an equal group expense and resulting balances in supabase/tests/us1_equal_expense.test.sql"
Task: "Add the Playwright equal-expense journey in tests/e2e/us1-group-expense.spec.ts"

Task: "Create typed expense API wrappers and query hooks in src/features/expenses/api.ts"
Task: "Create the dashboard data hook and page in src/features/dashboard/useDashboard.ts"
Task: "Create the group page shell and data hook in src/features/groups/useGroup.ts"
```

## Parallel Example: User Story 2

```text
Task: "Implement splitExact in src/domain/money/splitExact.ts"
Task: "Implement splitPercent in src/domain/money/splitPercent.ts"
Task: "Implement splitShares in src/domain/money/splitShares.ts"

Task: "Create the exact split editor in src/features/expenses/ExactSplitEditor.tsx"
Task: "Create the percentage split editor in src/features/expenses/PercentSplitEditor.tsx"
Task: "Create the shares split editor in src/features/expenses/SharesSplitEditor.tsx"
```

## Parallel Example: User Story 3

```text
Task: "Create DebtRow in src/features/balances/DebtRow.tsx"
Task: "Create SimplifyToggle in src/features/balances/SimplifyToggle.tsx"
Task: "Create SettleSheet in src/features/settlements/SettleSheet.tsx"
```

---

## Implementation Strategy

### First Usable Slice (US1)

1. Complete Setup and Foundational.
2. Complete US1.
3. Validate with the seeded three-person group and the ₱100 equal expense.
4. Demo the dashboard, group, composer, and expense detail.

### Core MVP (US1-US4)

1. Add US2 for all four split modes.
2. Add US3 for balances and settle up.
3. Add US4 for real friend/group/invite management.
4. Stop and validate the full core loop before activity/settings polish.

### Full MVP (US1-US6)

1. Add US5 for activity and comments.
2. Add US6 for profile, simplify default, and account closure.
3. Run the full quickstart and polish phase.

### Parallel Team Strategy

1. One developer owns database/migrations and RLS.
2. One developer owns the money/balance domain and tests.
3. One developer owns the app shell, primitives, and dashboard.
4. Split story screens after Foundational; avoid editing the same file in parallel.

---

## Notes

- [P] tasks touch different files and have no dependency on an incomplete task.
- Every story phase ends with a checkpoint that can be demonstrated independently.
- Tests are required by the constitution; do not mark a money, permission, or balance task done without them.
- Google OAuth is wired through Supabase and is config-gated by provider credentials. Apple sign-in remains deferred.
- Keep the BayadPo visual identity original; do not copy Splitwise assets, copy, or trade dress.
- Never point BayadPo migrations at Salo's Supabase project.
