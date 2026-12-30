# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

`AGENTS.md` is the detailed project rulebook (skills, database/security rules, mobile/PWA, CI and
scope). Read it before product or schema changes; this file is the fast map.

## What this is

BayadPo is a mobile-first, group-first shared-expense ledger. Record who paid, who owes, and who
settled up. All money is integer centavos, PHP only, `Asia/Manila` only. The server (Supabase
Postgres + security-definer RPCs) is authoritative for splits, settlements, and balances. BayadPo
records payments; it never moves money.

Single Vite app, one package, no monorepo.

## Commands

```bash
npm install
npx supabase start
npx supabase db reset        # wipes local DB, applies migrations + supabase/seed.sql
cp .env.example .env.local   # fill from `npx supabase status`
npm run seed:demo            # local demo users/data; never against a remote project
npm run dev                  # http://127.0.0.1:5173
npm run preview              # http://127.0.0.1:4173, production build
```

Demo accounts locally: `ada@bayadpo.test`, `ben@bayadpo.test`, `cy@bayadpo.test`; password
`BayadPo123!`.

Verify:

```bash
npm run typecheck
npm run lint
npm test                     # Vitest unit tests
npm run build                # tsc -b + vite build
npm run test:db              # pgTAP; files are listed explicitly in package.json
npx playwright test --project=system-chrome
```

Single tests:

```bash
npx vitest run src/lib/errors.test.ts
npx playwright test tests/e2e/auth-home.spec.ts -g "Google sign-in" --project=system-chrome
npx supabase test db supabase/tests/audit_fixes.test.sql
```

- Playwright uses system Chrome and reuses a dev server on 5173; restart Vite if tests act like old
  code is live. `npm run seed:demo` and journey tests mutate data: run
  `npx supabase db reset && npm run seed:demo` before clean QA captures and after mutation-heavy runs.
- A new pgTAP file is **not auto-discovered**; add it to the `test:db` list in `package.json`.
- Edge Function tests: `deno test --allow-all --frozen supabase/functions/delete-account/index_test.ts`.
- QA scripts (`scripts/qa-*.mjs`) need a running app and clean seed (`BAYADPO_BASE_URL`,
  `BAYADPO_OUT_DIR`). `npm run icons` regenerates `public/icons` via system Chrome; do not hand-edit
  those PNGs.
- Local Supabase API is normally `http://127.0.0.1:55321`, DB `55322`.

## Architecture

```text
src/app/              router (lazy routes), providers, RequireAuth, error boundaries
src/features/<area>/  one product surface: UI + api.ts + hooks + types
src/domain/money/     deterministic centavo allocators (must match compute_expense_shares)
src/lib/              supabase client, env, error normalization, query keys/options, format
src/ui/layout/        AppShell, Sidebar, BottomNav, PageHeader
src/ui/primitives/    low-level components including custom <Icon />
src/ui/tokens/        CSS custom properties
src/styles/           global.css imports feature CSS; mobile.css is the mobile layer
supabase/migrations/  ordered, append-only schema, RLS, RPCs, triggers (head: 0041)
supabase/tests/       pgTAP suites using helpers.sql
supabase/functions/   gated delete-account Edge Function
tests/e2e/            Playwright auth and product journeys
scripts/              demo seed, QA capture, icon generation, perf fixture
specs/ docs/          spec-kit feature docs, deployment/production docs, QA notes
```

Key flow and conventions:

- `src/app/routes.tsx` is the route map; feature pages are lazy. Public routes (`/login`, `/signup`,
  `/auth/callback`, `/privacy`) sit outside `RequireAuth`; `/join/:token` returns through sign-in.
- Each `src/features/<surface>/` owns its UI, `api.ts` RPC wrappers, hooks, and types. Add new
  screens beside their surface, not in a global pages folder.
- Money writes and reads go through Supabase RPCs defined across ordered migrations; the latest
  `create or replace` wins. Migrations are append-only: add the next numbered file, never edit an
  applied one. After RPC/schema changes regenerate `src/lib/database.types.ts` with
  `npx supabase gen types typescript --local > src/lib/database.types.ts` and format it with
  Prettier.
- `compute_expense_shares` is the server money rule; client previews in `ExpenseComposer` use
  `src/domain/money/*` and must mirror it (integer centavos, largest-remainder order, tie by user
  UUID). Preserve `sum(paid_share_minor) = cost` and `sum(owed_share_minor) = cost`.
- Balances are pairwise (`group_original_debts`). The simplified group view is advisory; never
  record a simplified transfer as if it were a real pair debt. Settlements are recorded against the
  actual pair. Group writes lock the group; direct pair writes lock the user pair (`lock_group`,
  `lock_user_pair`, `lock_user_pairs`); keep new money writes on the same locks.
- RLS plus security-definer RPCs are the security model. Keep `search_path = public, pg_temp` on
  security-definer functions, keep table writes revoked from client roles, and never expose the
  service-role key. The service role is only for `scripts/seed-demo.mjs` and the
  `delete-account` Edge Function.
- Account closure is gated on zero pairwise balances and no shared owned groups; profile rows are
  anonymized to "Former member" and outlive the deleted `auth.users` row (0032 drops the FK).
- Auth: production is Google-only; the UI reads `/auth/v1/settings` and hides email/password when
  disabled. Local Supabase keeps email/password for demo/E2E. OAuth uses PKCE and `/auth/callback`
  with same-site `next` paths only.
- Data refresh: `src/lib/queryOptions.ts` owns the 2-second live refetch policy for
  dashboard/group/friend/expense reads; `src/lib/queryKeys.ts` is the cache-key registry. Writes
  invalidate the shared query prefixes.
- UI: React 19, Radix primitives, vanilla CSS in `src/styles/` with tokens in
  `src/ui/tokens/tokens.css`; no CSS framework/CSS Modules. Use the existing `<Icon />` primitive
  instead of adding an icon library or inline SVGs. Mobile-first rules (16px controls on coarse
  pointers, safe areas, bottom nav, hover gated behind `(hover: hover) and (pointer: fine)`) are
  non-negotiable; `src/styles/shell.css` owns `--bottom-nav-height` and safe-area patterns.
- PWA: `public/manifest.webmanifest`, `public/icons/`, `public/sw.js`. The service worker registers
  only in production; navigation is network-first, hashed assets cache-first, never cache Supabase
  API responses. Bump the cache name when changing shell caching.
- Error handling: Supabase/Postgres errors are normalized through `src/lib/errors.ts` (`AppError`
  codes; RPCs raise `P0001` with the code as `message` and human copy as `detail`).

## Database changes checklist

1. Add the next numbered file in `supabase/migrations/`.
2. Keep all public RPC execute grants explicit (`revoke ... from public, anon`; `grant ... to
authenticated`; only `get_join_preview` is granted to `anon`). Recreating a function with the
   same signature preserves grants; a new signature or overload needs fresh grants.
3. Regenerate and format `src/lib/database.types.ts`.
4. Update/add pgTAP assertions in `supabase/tests/` and add any new test file to `test:db` in
   `package.json`.
5. Run `npm run test:db`, then `npm run typecheck`, `npm run lint`, `npm test`.

## CI, deploy, and product truth

- `.github/workflows/ci.yml` runs typecheck, lint, unit, build, pgTAP, Playwright, and the `edge`
  Deno tests; every check must be green before merge or deploy. If the `edge` job fails with an
  esm.sh integrity mismatch, refresh the affected `deno.lock` hash and re-verify.
- Deploy target is Cloudflare Pages + Supabase Cloud with Google-only sign-in, via the gated
  `.github/workflows/deploy.yml` (manual or `v*` tag, must be on `main`); a normal `main` push does
  not deploy. Details in `docs/deployment.md` and `docs/production-setup.md`.
- `PRODUCT.md`, `DESIGN.md`, `specs/001-bayadpo-core/`, and `docs/qa/` are the product, visual, and
  verification truth. Read the relevant one before changing behavior or UI.
- Out of scope unless explicitly expanded: receipts, search, exports, notifications, payment rails,
  native screens. No Apple login, R2, Clerk, Neon, or Vercel.
