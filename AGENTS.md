# AGENTS.md

## Environment

- Canonical checkout: `C:\projects\bayadpo` on **Windows**. Run commands directly from this
  directory with Windows paths; do not wrap them in `wsl -d ...` or refer to `/mnt/c/...`.
- Local Supabase runs through Docker Desktop (`npx supabase start`). The stack keeps its database in
  Docker volumes, so it survives checkout changes; `.env.local` holds the local URL and keys.
- Single Vite app, one package, no workspace or monorepo.
- Prefer the `edit`/`write` tools for file changes. Shell heredocs containing `"`, backticks, or
  `$` are error-prone; write the file with the file tools instead.
- Do not run `npm run format` across the whole repo before a focused change; it reformats specs and
  docs. Format only the files you touched.
- Keep context clean: inspect only the files needed for the current task. Prefer targeted reads over
  dumping entire stylesheets or large directories.

## Stack

React 19, Vite 7, TypeScript (strict), React Router (`react-router-dom`) 7, TanStack Query 5, Radix
primitives, vanilla CSS in `src/styles/` (no CSS Modules and no CSS framework), a custom `<Icon />`
primitive in `src/ui/primitives/Icon.tsx`, and Supabase (Postgres, Auth, RLS, security-definer RPCs,
one Edge Function). Tests: Vitest, Testing Library, Playwright with system Chrome, pgTAP.

## Run

```bash
npm install
npx supabase start
npx supabase db reset        # wipes local DB, applies migrations + supabase/seed.sql
cp .env.example .env.local   # fill from `npx supabase status`
npm run seed:demo            # local demo users/data; never against a remote project
npm run dev                  # http://127.0.0.1:5173
npm run preview              # http://127.0.0.1:4173, production build
```

Local Supabase API is usually `http://127.0.0.1:55321`, DB `55322`.

Demo accounts: `ada@bayadpo.test`, `ben@bayadpo.test`, `cy@bayadpo.test`; password `BayadPo123!`.

## Verify

```bash
npm run typecheck
npm run lint
npm test
npm run build                # includes tsc -b
npm run test:db              # needs local Supabase; files listed in package.json
npx playwright test --project=system-chrome
```

Single unit test: `npx vitest run src/lib/errors.test.ts`
Single E2E: `npx playwright test tests/e2e/auth-home.spec.ts -g "Google sign-in"`

- E2E reuses an existing dev server on 5173. If tests behave as if old code is live, restart Vite.
- `npm run seed:demo` and the full journey mutate data. `npx supabase db reset && npm run seed:demo`
  before clean screenshots and after mutation-heavy test runs.
- A new pgTAP file is **not auto-discovered**; add it to the `test:db` list in `package.json`.
- QA utilities: `scripts/qa-visual.mjs`, `qa-a11y.mjs`, `qa-responsive.mjs`, `qa-mobile.mjs`. They
  need a running app and clean seed. Use `BAYADPO_BASE_URL` / `BAYADPO_OUT_DIR`.
- `npm run icons` regenerates `public/icons` via system Chrome. Do not hand-edit those PNGs.

## Architecture

```text
src/app/              router, providers, route guards, error boundaries
src/features/<area>/  one product surface: UI + api.ts + hooks + types
src/domain/           deterministic money and balance logic
src/lib/              supabase client, env, errors, query keys/options
src/ui/layout/        AppShell, Sidebar, BottomNav, PageHeader
src/ui/primitives/    low-level components including the custom <Icon />
src/ui/tokens/        CSS custom properties and design tokens
src/styles/           global.css imports feature CSS; mobile.css is the mobile layer
supabase/migrations/  ordered schema, RLS, RPCs, triggers
supabase/tests/       pgTAP suites and helpers
supabase/functions/   delete-account Edge Function
tests/e2e/            Playwright auth and product journeys
scripts/              demo seed, icon generation, QA captures
docs/qa/              responsive, a11y, mobile, performance, security notes
specs/                Spec Kit feature documents
```

- `src/app/routes.tsx` is the route map; feature pages are lazy. Public routes (`/login`, `/signup`,
  `/auth/callback`) sit outside `RequireAuth`.
- `src/features/<surface>/` owns UI, API wrapper, hooks, and types. Add new screens beside their
  surface, not in a global `pages` folder.
- `src/domain/money/` holds the deterministic centavo allocators; the database has the same rules in
  `compute_expense_shares`. Client previews must mirror the server, not re-round independently.
- `src/lib/queryKeys.ts` is the cache-key registry. `src/lib/queryOptions.ts` owns the 2-second live
  refetch policy for dashboard/group/friend/expense reads.
- `src/styles/global.css` imports all CSS; tokens live in `src/ui/tokens/tokens.css`. There is no
  CSS framework and no component library beyond Radix primitives. `src/styles/shell.css` owns the
  app shell and bottom navigation; preserve custom properties such as `--bottom-nav-height` and the
  `env(safe-area-inset-*)` mobile patterns.
- `src/ui/layout/` owns the shell and navigation; `src/ui/primitives/` owns low-level components.
  Use the existing `<Icon />` primitive instead of adding an icon library or inline SVGs.
- `supabase/migrations/` is ordered; the current head is `0040`. `supabase/functions/delete-account/`
  is the gated account-closure Edge Function.
- `supabase/tests/` uses `helpers.sql` for users, groups, expenses, and auth impersonation. Follow
  those patterns instead of inserting auth rows by hand.
- `PRODUCT.md`, `DESIGN.md`, `specs/001-bayadpo-core/`, and `docs/qa/` are the product, visual, and
  verification truth. Read the relevant one before changing product behavior or UI.

## Database and money rules

- All money is integer centavos. PHP only, `Asia/Manila` only. Never introduce floats.
- The server is authoritative for splits, payments, and balances. Preserve
  `sum(paid_share_minor) = cost` and `sum(owed_share_minor) = cost`, and match the deterministic
  remainder order.
- Settlements are recorded against **pairwise** (`group_original_debts`) balances. The simplified
  group view is advisory; never record a simplified transfer as if it were a real pair debt.
- Migrations are append-only. Add the next numbered file; do not edit an applied migration. After
  schema/RPC changes, regenerate `src/lib/database.types.ts` with
  `npx supabase gen types typescript > src/lib/database.types.ts` and format it.
- RLS and security-definer RPCs are the security model. Keep `search_path = public, pg_temp` on
  security-definer functions; do not grant table writes; never expose the service-role key. The
  service role is only for `scripts/seed-demo.mjs` and the Edge Function.
- `profiles.id` references `auth.users.id`. Auth changes must preserve that link and the profile
  trigger.

## Auth, mobile, PWA

- Supabase Auth is **Google-only in production**. The email provider is disabled there; email/password
  stays enabled in local Supabase for the demo accounts and E2E. The UI reads `/auth/v1/settings`
  and hides the email form when `external.email` is false. Google needs provider credentials in
  each Supabase environment; local Supabase usually has none and the UI shows a friendly fallback.
  Demo email accounts always work locally.
- OAuth uses PKCE and `/auth/callback`; only same-site `next` paths are accepted. Keep the callback
  outside `RequireAuth`.
- The app is mobile-first: 16px form controls on coarse pointers, safe-area padding, bottom nav,
  tap-highlight removal, `touch-action: manipulation`, and hover gated behind
  `(hover: hover) and (pointer: fine)`. Group detail uses Balances/Expenses/Activity tabs below
  640px. Do not reintroduce ungated hover or sub-16px inputs.
- The PWA service worker registers only in production (`import.meta.env.PROD`). Navigation is
  network-first and hashed assets are cache-first; do not cache Supabase API responses. Bump the
  cache name in `public/sw.js` when changing shell caching.
- `public/manifest.webmanifest` and `public/icons/` are the install surface. Keep the Apple touch
  icon and iOS standalone meta tags in `index.html`.

## CI and scope

- `.github/workflows/ci.yml` runs typecheck, lint, unit, build, pgTAP, Playwright, and the `edge`
  Deno tests; it starts Supabase, writes `.env.local`, and seeds the demo.
- Every CI check must be green before merging a pull request or deploying to production. Never
  merge or deploy with a failing or pending check.
- The `edge` job runs `deno test --allow-all --frozen supabase/functions/delete-account/index_test.ts`
  against `deno.lock`. If it fails with an esm.sh `Integrity check failed` mismatch, refresh the
  affected `deno.lock` hash, confirm the `edge` job passes, and only then merge or deploy.
- No deployment provider is configured in the repo. The agreed target is Cloudflare Pages +
  Supabase Cloud with Google-only sign-in; Apple login, R2, Clerk, Neon, and Vercel are deferred.
  Resend is not needed while production sign-in is Google-only.
- BayadPo records payments; it never moves money. No receipts, search, exports, notifications,
  payment rails, or native screens in this scope unless the user explicitly expands it.

## Agent skills

All five skills are **active defaults**: `ponytail`, `modern-web-guidance`, `impeccable`, `graphify`,
and `spec-kit`. Do not wait for the user to mention a skill or type its slash command. Before starting
a task, check all five, load the ones that match, and follow their instructions. If a skill genuinely
does not apply, say so briefly in the final response instead of silently skipping it. If a skill
conflicts with explicit user instructions, follow the user and note the conflict.

### ponytail

Ponytail is always active at level `full` unless the user says "stop ponytail" or "normal mode".
Load the `ponytail` skill before coding tasks and follow its smallest-complete-change rules: reuse
existing code and patterns, avoid new dependencies and abstractions, and finish the callers, tests,
and fixtures the change touches. Do not cut validation, error handling, security, accessibility, or
anything the user asked for. End implementation replies with one or two lines: what was skipped or
not checked, and the risk.

### modern-web-guidance

Use the `modern-web-guidance` skill for every web UI, CSS layout, or client-side JavaScript task,
before implementing or updating the code. Run its search-first workflow for the specific capability
(e.g. dialogs, forms, tables, accessibility, animation, performance) and retrieve the matching
guide(s); adapt the vanilla HTML/CSS/JS guidance to React/Vite without dropping required fallbacks.
Do not rely on memory for platform APIs or legacy patterns. Verify the implementation against the
retrieved guidance before concluding.

### impeccable

Use the `impeccable` skill for every UI design, redesign, audit, polish, layout, responsive, or
interaction task across pages, app screens, components, and settings. Load its context and the
matching command/reference before editing, then inspect the rendered result at the sizes it ships
at and fix what one look shows before looking again. Preserve the incumbent product truth, design
system, and behavior unless the task explicitly asks for a redesign.

### graphify

This project has a knowledge graph at `graphify-out/` with god nodes, community structure, and
cross-file relationships. The graphify skill and its OpenCode plugin are installed globally, not in
this repo: `~/.config/opencode/skills/graphify/` and `~/.config/opencode/plugins/graphify.js`.

Use graphify automatically for every codebase question or code-navigation task — not only when the
user types `/graphify`.

Rules:

- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- `graphify-out/` is local and gitignored in this repo. Commit a prebuilt graph only if the team
  decides to share one; otherwise rebuild it locally with `graphify extract . --code-only`.

### spec-kit

Use the `spec-kit` skill for every non-trivial feature, product-behavior change, or planning task,
even without a `/speckit-*` command. Check `specs/` and `.specify/memory/constitution.md` for the
existing feature context first; route through the appropriate Spec Kit stage (constitution,
specify, clarify, plan, tasks, analyze, checklist, implement, converge) and write only its specified
artifacts. Stop after each stage for review unless the user explicitly asks for the whole cycle.
For tiny maintenance fixes, still check the relevant spec and record whether it needs updating.
