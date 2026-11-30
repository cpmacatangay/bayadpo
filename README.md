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

Environment:

```text
VITE_SUPABASE_URL=http://127.0.0.1:55321
VITE_SUPABASE_ANON_KEY=<local anon key>
SUPABASE_SERVICE_ROLE_KEY=<local service role key> # seed only, never in the browser
```

## Verify

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npm run test:e2e
npx supabase test db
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
