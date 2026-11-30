# Implementation Plan: BayadPo Core MVP

**Branch**: `001-bayadpo-core` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-bayadpo-core/spec.md`

## Summary

Build BayadPo as a new, group-first expense splitter. The MVP covers authentication, friends, groups,
invites, expenses with equal/exact/percentage/share splits, multi-payer support, running balances,
original and simplified debts, settlements, activity, and comments. It uses React 19 + Vite +
TypeScript on the client and Supabase (Postgres, Auth) on the server, with all money and access rules
enforced in the database.

The product is an original implementation inspired by common shared-ledger workflows. It does not use
Splitwise's API, code, assets, branding, or trade dress. Research against the real app is limited to a
consenting user's own account with synthetic data.

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20 LTS, SQL (PostgreSQL 15+)

**Primary Dependencies**: React 19, Vite 7, React Router 7, TanStack Query 5, Zod 3, Supabase JS 2,
Supabase Auth (email/password first; Google OAuth later), Radix UI primitives (dialog, dropdown, tabs,
toast), Supabase CLI, Vitest 3, Testing Library, Playwright 1.5x using the system Google Chrome
(`channel: 'chrome'`) because Playwright's bundled Chromium installer does not support Ubuntu 26.04,
pgTAP

**Storage**: Supabase Postgres. No file storage in the MVP; avatars are optional and MAY be deferred.
No receipts.

**Testing**: Vitest and Testing Library for the money engine and components; pgTAP via
`supabase test db` for schema, RLS, RPC, and invariants; Playwright for two-user end-to-end flows;
manual responsive checks at 360/390/412/430/1440.

**Target Platform**: Responsive web application. Primary phones at 360-430px and desktop at 1440px.
Installable PWA is a polish item, not a blocker.

**Project Type**: Single-page web application with a serverless Postgres backend in one repository.

**Performance Goals**: First usable screen under 3 seconds on typical 4G; expense save reflected in
the saver's balances immediately and in other participants' balances within 2 seconds through a
2-second query refetch policy; dashboard and group balance views under 2 seconds at p95 for a 20-member
group with 500 expenses. Supabase Realtime is a later upgrade, not an MVP dependency.

**Constraints**: Free-tier hosting; PHP only in the MVP; no floating-point money; no Splitwise API or
assets; no custom SMTP; no payment processing; no receipts, recurring expenses, multi-currency, search,
exports, or notifications; 44-point targets; accessible names and focus; reduced motion; no service-role
key in the browser.

**Scale/Scope**: Friends-and-family scale. About 1,000 accounts, 10,000 expenses, 20 members per group,
20 participants per expense. The primary screens are dashboard, group detail, expense composer, expense
detail, friends, activity, settings, and the join page, plus the settle sheet.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Evidence in this plan |
|---|---|---|
| I. Money correctness | Integer minor units; exact sums; deterministic remainder; pure and server engines; shared vectors | `expense_participants` stores `paid_share_minor` and `owed_share_minor` as `bigint`; `create_expense` validates and persists in one transaction; Vitest + pgTAP golden vectors |
| II. Group privacy | Server-enforced membership and participant access; no directory; hashed invites; invitee emails not client-readable | RLS matrix in `data-model.md`; security-definer RPCs re-check `auth.uid()`; helper functions for group/expense relationships; `group_invites` has no direct client select |
| III. Immediate, auditable changes | No drafts; version checks; soft delete; activity events; reversible settlements | `expenses.version` compare-and-swap; `deleted_at`; append-only `activity_events`; `settlements.deleted_at` |
| IV. One responsive web app | 360-1440; 44px; accessible; reduced motion; PWA optional | Routes and UI contracts; Playwright viewport checks; token-based shell |
| V. Split clarity | Four methods; multi-payer; live preview; server authoritative | `split_method` enum; method-specific validation; preview in composer; `create_expense` recomputes |
| VI. Settle up records only | No money movement; either party can record/undo | `settlements` table; no payment provider; activity event on create/delete |
| VII. Original identity | Original name, logo, palette, copy, layout; clean-room | BayadPo identity; no Splitwise assets or API; evidence kept out of repo |
| VIII. Free-tier cost | Supabase free tier + free static host | No paid services; local Supabase for development; new cloud project for deploy |
| IX. Simplicity | MVP boundary explicit; deferred features stay deferred | Spec FR-059; deferred list; Complexity Tracking empty |
| X. Testable by default | Unit, SQL, E2E, responsive, accessibility | Test plan in `quickstart.md`; invariants in `data-model.md`; Playwright two-user flow |

**Result**: All gates pass. No violations; Complexity Tracking is empty.

**Security constraints**: Email/password via Supabase Auth in the first build, with Google OAuth
addable later. All tables are RLS-protected; all mutations go through security-definer RPCs. The
service-role key never ships in the client. Invite tokens are stored as SHA-256 hashes and expire after
7 days; `group_invites` is not client-readable, so neither tokens nor invitee emails leak through table
queries. Account deletion is blocked by a non-zero balance or ownership of an active group with other
members. No third-party analytics.

**Post-design re-check**: After the data model, RPC contracts, and UI contracts were written, every gate
still passes. The riskiest areas, split rounding and balance direction, are covered by explicit golden
vectors and SQL invariants. No new complexity or exception was introduced.

## Project Structure

### Documentation (this feature)

```text
specs/001-bayadpo-core/
├── plan.md
├── research.md
├── research-plan.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── api.md
│   └── ui.md
└── checklists/
    └── requirements.md
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── App.tsx                 # auth gate + routes
│   ├── providers.tsx           # QueryClient, auth, theme
│   ├── ErrorBoundary.tsx
│   └── RouteErrorBoundary.tsx
├── domain/
│   ├── money/
│   │   ├── types.ts            # Minor, SplitMethod, DraftParticipant
│   │   ├── splitEqual.ts
│   │   ├── splitExact.ts
│   │   ├── splitPercent.ts
│   │   ├── splitShares.ts
│   │   ├── allocateRemainder.ts
│   │   └── *.test.ts
│   └── balances/
│       ├── types.ts
│       ├── computeOriginalDebts.ts
│       ├── simplifyDebts.ts
│       ├── netPositions.ts
│       └── *.test.ts
├── features/
│   ├── auth/                   # sign in, sign up, session
│   ├── profile/                # profile and account closure
│   ├── dashboard/              # dashboard data and composition
│   ├── friends/                # list, add, detail
│   ├── groups/                 # list, create, detail, members, invites
│   ├── expenses/               # composer, list, detail, edit, delete
│   ├── balances/               # dashboard totals, group balances, debt rows
│   ├── settlements/            # settle sheet, undo, history
│   ├── activity/               # feeds, event descriptions
│   └── comments/               # expense comments
├── pages/
│   ├── DashboardPage.tsx
│   ├── GroupPage.tsx
│   ├── FriendsPage.tsx
│   ├── FriendDetailPage.tsx
│   ├── ActivityPage.tsx
│   ├── SettingsPage.tsx
│   ├── JoinGroupPage.tsx
│   └── NotFoundPage.tsx
├── ui/
│   ├── primitives/             # Button, Input, Sheet, Dialog, Tabs, Field
│   ├── tokens/                 # color, type, spacing, radius, motion
│   └── layout/                 # AppShell, Sidebar, BottomNav, PageHeader
├── lib/
│   ├── supabase.ts
│   ├── dates.ts
│   ├── format.ts               # money and date formatting
│   ├── errors.ts
│   ├── queryKeys.ts
│   └── queryOptions.ts         # 2-second live refetch policy
└── styles/
    └── global.css

supabase/
├── migrations/
│   ├── 0001_identity.sql
│   ├── 0002_friends.sql
│   ├── 0003_groups.sql
│   ├── 0004_expenses.sql
│   ├── 0005_balances.sql
│   ├── 0006_settlements.sql
│   ├── 0007_activity.sql
│   ├── 0008_rls.sql
│   ├── 0009_rpcs.sql
│   └── 0010_grants.sql
├── functions/
│   └── delete-account/
│       └── index.ts            # zero-balance check, anonymize, ban auth user
├── tests/
│   ├── money_vectors.test.sql
│   ├── balances.test.sql
│   ├── access.test.sql
│   └── invariants.test.sql
├── seed.sql
└── config.jsonc

tests/
├── e2e/
│   ├── auth.spec.ts
│   ├── us1-group-expense.spec.ts
│   ├── us2-split-modes.spec.ts
│   ├── us3-settle.spec.ts
│   ├── us4-invite.spec.ts
│   ├── us5-activity.spec.ts
│   └── us6-settings.spec.ts
└── fixtures/
    └── money-vectors.json

docs/
├── qa/                         # responsive, accessibility, performance, security, state, and final-pass notes
└── rea/
    ├── setup.md                # capture browser and CDP setup
    ├── capture-index.md        # evidence references, no secrets or assets
    └── parity-notes.md         # observed differences and product decisions

scripts/
└── seed-demo.mjs
```

**Structure Decision**: One repository with a React SPA and Supabase migrations. The browser holds no
authority: every read is RLS-protected, and every write or composite read goes through a
security-definer RPC. Domain logic lives in `src/domain` for preview and tests; the authoritative
implementation lives in SQL. This mirrors the proven Salo structure while starting a new product and a
new Supabase project.

## Phase 0: Research Outcomes

The REA capture gate is in [research-plan.md](./research-plan.md). Complete R1-R6 before T001 and
validate wiki-style editing, settlement caps, direct vs group balances, and rounding. Full decisions
and alternatives are in [research.md](./research.md). The design rests on:

1. **Supabase Auth with email/password first, Google later.** A trigger creates a profile on first
   sign-in. Google OAuth is wired behind a provider seam and enabled when client credentials exist. No
   custom SMTP or invite email is required.
2. **Direct friendships for existing accounts.** A non-user joins through a group invite link. This
   keeps the MVP free of a friend-request workflow and email delivery.
3. **Group membership with historical rows.** Removing a member sets `left_at`; historical expenses
   keep referencing them. Removal is blocked while the group balance is non-zero.
4. **Expense shares as paid/owed integers.** One row per participant with `paid_share_minor` and
   `owed_share_minor` supports single and multiple payers and makes the invariants direct.
5. **Four split methods with integer inputs.** Percentages use basis points; shares use positive integer
   weights; exact amounts must sum; equal uses largest remainder. Server recomputes everything.
6. **Balances computed on read.** Net positions and pairwise debts are derived from non-deleted
   expenses and settlements. No cached balance table in the MVP, which avoids drift.
7. **Simplified debts as a display projection.** The underlying pairwise debts remain the source of
   truth. The simplified view is a greedy minimum-cash-flow projection over net positions.
8. **RPC-first access.** RLS protects reads; security-definer RPCs perform writes and composite reads
   with explicit `auth.uid()` checks. No direct table writes are granted.
9. **Settlements as first-class records.** A settlement is not an expense; it has its own table,
   history, and optional group context. Either party can create or undo it.
10. **Append-only activity.** `activity_events` records group, expense, settlement, and comment changes
    with a JSONB summary. Expense detail history and group/dashboard feeds read from it.
11. **PHP-only MVP.** Amounts are centavos; the schema carries `currency_code`; conversion is deferred.
12. **Original identity and clean-room research.** BayadPo uses its own brand and design. Splitwise
    research is observation-only, with synthetic data, and never copies assets or code.

## Phase 1: Design

### Data and access

See [data-model.md](./data-model.md) for tables, constraints, indexes, the RLS matrix, and state
transitions.

Core tables:

- `profiles` — one row per auth user; display name, default currency, locale.
- `friendships` — canonical pair of profiles, unique, with creation time.
- `groups` — name, type, default currency, simplify default, owner, archived state.
- `group_members` — group, user, joined/left timestamps, added-by.
- `group_invites` — hashed token, optional email, expiry, accepted state.
- `expenses` — group or non-group, description, date, cost, split method, version, soft delete.
- `expense_participants` — paid and owed shares per user, plus the raw split input.
- `settlements` — from/to, amount, date, optional group, note, soft delete.
- `comments` — expense, author, body, soft delete.
- `activity_events` — append-only actor/type/group/expense/settlement/metadata.
- `categories`, `currencies` — static reference data.

Money rules:

- `cost_minor = sum(paid_share_minor) = sum(owed_share_minor)`.
- All values are `bigint`; no floating point.
- Equal, percentage, and share splits allocate floor amounts and distribute the remainder by largest
  fractional part, with ties broken by ascending `user_id`.
- Exact splits reject any difference.
- A settlement from A to B contributes `+amount` to A's net and `-amount` to B's net, matching the
  economic effect of A paying B.
- Group net = sum of expense nets + settlement effects.
- Original debts are pairwise edges aggregated from each expense's net positions.
- Simplified debts are a greedy projection over group net positions; they never change the underlying
  records.
- A friend balance aggregates group and non-group edges between the pair plus direct settlements.

### Contracts

- [contracts/api.md](./contracts/api.md) — RPC signatures, payloads, responses, errors, and access
  checks.
- [contracts/ui.md](./contracts/ui.md) — routes, screens, components, states, query keys, and
  invalidation.

### UI surface

Routes:

- `/login`, `/signup`, `/auth/callback`
- `/` — dashboard
- `/groups/:groupId` — balances, expenses, activity tabs
- `/friends`, `/friends/:userId`
- `/expenses/:expenseId`
- `/add` — expense composer, scoped by group or friend
- `/settle` — settlement sheet, scoped by group or friend
- `/activity`
- `/settings`
- `/join/:token`
- `*` — not found

Primary screens: dashboard, group detail, expense composer, expense detail, settle sheet, friends,
activity, settings. The composer and settle sheet are full-screen pages on phone and centered dialogs
on desktop.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

No violations. This table is intentionally empty.

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Split rounding drifts by a centavo | Largest-remainder allocator with shared golden vectors; SQL invariant checks; preview and server tests |
| Balance direction errors after edits or settlements | Signed-net model with explicit tests for direction reversal; settlements modeled as A +amount / B -amount |
| RLS gaps expose group data | Security-definer helpers, deny-by-default grants, pgTAP access matrix, denied-without-existence tests |
| Wiki-style editing surprises users | Every change is attributed in activity; the UI shows who changed what; an explicit product decision can narrow permissions later |
| Scope creep into full Splitwise parity | Deferred list is part of the spec; new scope needs an explicit exchange decision |
| Local vs cloud Supabase confusion | BayadPo uses local Supabase for development and its own cloud project for deploy; never Salo's project |
| Invite link leakage | 32-byte tokens, SHA-256 at rest, 7-day expiry, rotation invalidates the old link |
| Research evidence leaks personal data | Synthetic test data only; redacted shapes in notes; no credentials, cookies, tokens, or copied assets in the repo |
