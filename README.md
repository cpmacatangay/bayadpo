# BayadPo

BayadPo is a group-first expense splitter for friends and family. Record who paid, who owes, and who
has settled up. Amounts are integer centavos; the MVP uses PHP and `Asia/Manila`.

This repository is being built with Spec Kit. The current feature is
[`specs/001-bayadpo-core/spec.md`](specs/001-bayadpo-core/spec.md).

## Stack

- React 19, Vite 7, TypeScript, React Router 7, TanStack Query 5, Zod
- Supabase Auth (email/password first; Google later), Postgres, RLS, security-definer RPCs
- Custom CSS tokens with Radix primitives
- Vitest, Testing Library, Playwright (system Google Chrome), pgTAP

## Run

```bash
npm install
npx supabase start
npx supabase db reset
cp .env.example .env.local
npm run dev
```

Local-only seed:

```bash
npm run seed:demo
```

Demo accounts (local only): `ada@bayadpo.test`, `ben@bayadpo.test`, `cy@bayadpo.test`; password
`BayadPo123!`. The seed creates `Baguio Trip` with six expenses, two settlements, a comment, and
activity.

Environment:

```text
VITE_SUPABASE_URL=http://127.0.0.1:55321
VITE_SUPABASE_ANON_KEY=<local anon key>
SUPABASE_SERVICE_ROLE_KEY=<local service role key> # seed only, never in the browser
```

## UI checkpoint

The signed-in home, email/password auth, read-only Friends, Activity, and Settings screens, and an
equal-split **Add expense** composer are built. The home reads `get_dashboard` and refreshes within
two seconds while visible. The composer reads `get_group`, previews the equal split, saves through
`create_expense`, and invalidates the home, group, activity, and expense queries.

The composer currently supports a group expense, one payer, all active group members as participants,
and equal splitting. Exact, percentage, and share splits, multiple payers, direct friend expenses, the
settle sheet, group detail, and friend detail are the next surfaces. **Record payment** still says so
instead of pretending to save.

`PRODUCT.md` holds product truth. `DESIGN.md` records the pastel-consumer visual system.

## Verify

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npm run test:e2e
npm run test:db
```

Visual and accessibility checks used during the checkpoint (with the app running):

```bash
node <design-taste-skill>/scripts/inspect.mjs --app http://127.0.0.1:4173/login
node scripts/qa-visual.mjs
node scripts/qa-a11y.mjs
```

## Product boundaries

The MVP includes friends, groups, invites, equal/exact/percentage/share splits, balances, settle up,
activity, and comments. Receipts, recurring expenses, multi-currency, search, exports, notifications,
payment integrations, and native apps are deferred. BayadPo does not move money.

## Research

The REA research gate and evidence notes are in
[`specs/001-bayadpo-core/research-plan.md`](specs/001-bayadpo-core/research-plan.md) and
[`docs/rea/`](docs/rea/). The evidence bundle stays outside Git because it may contain personal data.

Splitwise research is limited to the owner's own account with synthetic data. No Splitwise API, code,
assets, or trade dress is used.
