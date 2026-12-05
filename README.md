# BayadPo

BayadPo is a group-first expense splitter for friends and family. Record who paid, who owes, and who
has settled up. Amounts are integer centavos; the MVP uses PHP and `Asia/Manila`.

This repository is being built with Spec Kit. The current feature is
[`specs/001-bayadpo-core/spec.md`](specs/001-bayadpo-core/spec.md).

## Stack

- React 19, Vite 7, TypeScript, React Router 7, TanStack Query 5
- Supabase Auth (Google in production; email/password local-only), Postgres, RLS, security-definer
  RPCs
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

## Deploy

The production target is Cloudflare Pages + Supabase Cloud with Google-only sign-in. The gated
deploy workflow, required secrets, account-creation steps, migration/Edge Function order, and
release checklist are in [`docs/deployment.md`](docs/deployment.md) and
[`docs/production-setup.md`](docs/production-setup.md). A normal `main` push does not deploy.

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
VITE_SENTRY_DSN=<optional production Sentry DSN>
SUPABASE_SERVICE_ROLE_KEY=<local service role key> # seed only, never in the browser
```

## Sign-in

Production uses **Google sign-in only**. Supabase has the email provider disabled there, and the UI
reads `/auth/v1/settings` so the email form disappears when `external.email` is false.

Local Supabase keeps email/password enabled for the demo accounts and E2E tests:

```text
ada@bayadpo.test / BayadPo123!
ben@bayadpo.test / BayadPo123!
cy@bayadpo.test / BayadPo123!
```

To enable Google in an environment:

1. Create a Google Cloud OAuth web client.
2. Add the app origin as an authorized JavaScript origin.
3. Add `https://<project-ref>.supabase.co/auth/v1/callback` as an authorized redirect URI.
4. Put the client ID and secret into Supabase Auth → Providers → Google.
5. Add the app origin plus `/auth/callback` to Supabase Auth → URL Configuration.

Local Supabase usually has no Google credentials. The button is still rendered; clicking it shows a
friendly “Google sign-in isn't available right now” error instead of leaving the app. Use the demo
email accounts locally, or add Google credentials to the local Supabase config.

Invite links keep their return path through Google: a signed-out visitor opens `/join/<token>`, signs
in, and lands back on the invite instead of an empty dashboard.

Apple sign-in is not enabled yet. It is planned for the native-iOS milestone.

## Install as an app

The production build ships a web manifest, standalone display, 192/512/maskable/Apple icons, and a
service worker. Install it from the browser:

- **Android / Chrome:** use the browser's **Install app** action, or Settings → App → Install app
  when the install prompt is available.
- **iPhone / iPad:** open the site in Safari, tap **Share**, then **Add to Home Screen**.
- **Desktop Chrome:** use the install icon in the address bar.

The app opens full-screen with the same account. Navigation and the shell are cached for offline
loading; balances and writes still need a connection. The Settings page carries the same install
instructions.

## UI checkpoint

The signed-in product now includes:

- Google sign-in in production; email/password stays local for demo and E2E. Session restore, route
  guard, sign-out, and post-login return.
- A live home with the balance ticket, settle-next split lines, groups, friends, and recent activity.
- Friends and friend detail: total, direct, and per-group balances; shared expenses; payment history;
  activity; add friend; remove friend when settled.
- Groups and group detail: simplified/original debt views, settle actions, members, add member,
  invite links, owner settings, archive, expenses, payments, and activity.
- Add/edit expense: group or direct-friend context, equal/exact/percentage/share splits, multiple
  payers, category, notes, a live paid/owed preview, and a stale-version reload dialog.
- Expense detail: paid/owed/net rows, repayments, history, comments, edit/delete.
- Settle sheet and payment history with undo.
- Settings: display-name editing, payment QR upload, install prompt, and a gated account-closure sheet.
- Join-group page for invite links.

The home, group, friend, and activity surfaces refresh within two seconds while visible. The
composer and detail pages use the same query cache and invalidate it after writes.

`PRODUCT.md` holds product truth. `DESIGN.md` records the pastel-consumer visual system. QA results
are in [`docs/qa/`](docs/qa/).

## Architecture

- `src/features/*` owns each product surface: auth, dashboard, balances, friends, groups, expenses,
  settlements, activity, comments, profile, settings, and PWA.
- `src/domain/money` holds the deterministic centavo allocators shared with the database rules.
- `supabase/migrations` holds identity, groups, expenses, settlements, activity, RLS, RPCs, grants,
  comments, and account-closure gates.
- `supabase/tests` holds 142 pgTAP assertions; `tests/e2e` holds the auth and product journeys.
- `scripts/qa-*.mjs` capture screenshots, axe reports, and responsive measurements.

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
node scripts/qa-responsive.mjs
```

CI runs typecheck, lint, unit tests, build, pgTAP, and Playwright in
[`.github/workflows/ci.yml`](.github/workflows/ci.yml).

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

## Release note — 0.1.0

The core MVP is complete: friends, groups, invites, group and direct expenses, equal/exact/percentage/share
splits, multiple payers, balances, settlements with undo, activity, comments, profile settings, gated
account closure, Google sign-in, a public privacy page, and a PWA install shell. BayadPo records
payments; it never moves money.

Production sign-in is Google-only; email/password remains local for the demo and E2E. Google needs
provider credentials and a consent screen in each production environment. The 20-member / 500-expense
fixture is measured locally ([`docs/qa/performance-review.md`](docs/qa/performance-review.md)).
Deferred: Apple sign-in, live deployment provisioning, Sentry/uptime accounts, iOS device validation,
and the manual Android screen-reader pass. Setup and deployment steps are in
[`docs/production-setup.md`](docs/production-setup.md) and
[`docs/deployment.md`](docs/deployment.md).
