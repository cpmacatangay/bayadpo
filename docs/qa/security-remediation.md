# Security Remediation — 2026-12-18

Addresses the 15 `needs_validation` leads from security audit run 2 (source
`8f26c8a` plus the performance-fixture working tree) and removes key hardening
risks.

## Implemented

| Audit lead                                           | Resolution                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unpinned Supabase CLI / `version: latest`            | `supabase@3.7.0` pinned in `package.json`/lockfile; `setup-cli` pinned to resolved SHA + exact `3.7.0`; actions SHA-pinned; local scripts use `supabase@3.7.0`                                                                                                                                                 |
| `v*` tag publish without verification                | `deploy.yml` adds `verify` job (tag commit must be on `main`; typecheck/lint/unit/build) required by Supabase and Pages jobs                                                                                                                                                                                   |
| `npx supabase@latest` in local scripts               | Pinned version calls in dev-smoke and dev-create-users scripts; `test:db` uses the local pinned CLI                                                                                                                                                                                                            |
| Sentry navigation breadcrumbs keep `/join/<token>`   | `beforeBreadcrumb` redacts raw and URL-encoded invite paths; unit tested                                                                                                                                                                                                                                       |
| Edge Function floating `esm.sh` SDK                  | Pinned to `@supabase/supabase-js@2.119.2`, committed `deno.lock` integrity hashes, unignored lockfile                                                                                                                                                                                                          |
| `remove_friend` missing pair lock                    | Takes `lock_user_pair` before balance check/delete                                                                                                                                                                                                                                                             |
| `remove_group_member` signed-net removal             | Checks all pairwise `group_original_debts`; records `removed_by`; revokes the removed member’s invites; removed member cannot rejoin via invite; non-owner cannot re-add; owner can re-add                                                                                                                     |
| Closed-account activity names retained               | `close_account` rewrites identifying summaries to `Former member`; migration scrubs existing closed-profile summaries                                                                                                                                                                                          |
| Account closure signed-net gate                      | `account_closure_status` and `close_account` require every pairwise balance zero and report `has_open_pair_debts`; UI blocker copy updated                                                                                                                                                                     |
| RLS boolean helpers exposed as `/rpc`                | Added `app_private` copies for policy evaluation, updated RLS policies, revoked execute on public helpers from `public`/`anon`/`authenticated`                                                                                                                                                                 |
| Delete denial existence oracle                       | Unauthorized and missing direct/bulk deletes return the same `not_found` shape; bulk preflight detail unified                                                                                                                                                                                                  |
| Payment QR active-profile gate                       | `get_payment_qr` uses `require_auth()`; `has_open_balance_with` requires an active caller                                                                                                                                                                                                                      |
| `profiles.payment_qr_path` readable by related users | Table-wide profile SELECT replaced with explicit column grant excluding `payment_qr_path`; RLS RPC access unchanged                                                                                                                                                                                            |
| Targeted invite NULL-email binding                   | Explicit positive match rejects NULL caller email; invite creator must still be active                                                                                                                                                                                                                         |
| Invite rejoin after removal                          | Removal is a durable exclusion (`removed_by`) plus invite revocation; only the owner can re-add                                                                                                                                                                                                                |
| Key hardening                                        | Revoked `PUBLIC`/`anon` on QR and bulk-delete functions; sorted bulk-delete lock order; archived groups reject expense deletion; `can_read_activity_event` active gate; app localStorage cleared on sign-out; failed OAuth callback strips code/fragment; `.gitignore` covers keys/certs; Privacy copy updated |

## Verification

- `npm run typecheck`, `npm run lint`, `npm run build`: pass.
- `npm test`: **69/69** (new monitoring redaction and storage cleanup tests).
- `npm run test:db`: **191/191** pgTAP assertions across 16 files (new
  `security_remediation.test.sql` with 30 assertions).
- `npx playwright test --project=system-chrome`: **36/36**.
- `npx deno test --allow-all supabase/functions/delete-account/index_test.ts`: **6/6**.

## Owner-observed deployment checks (outside repository)

- **GitHub:** confirm the `production` environment requires reviewers and
  restricts tags/dispatch; confirm `main` branch protection requires the CI
  check; inspect one deploy run log for the exact CLI version/checksum; verify
  the pinned action SHAs are approved.
- **Supabase Cloud:** confirm Google-only Auth (email/anonymous/phone/other
  providers disabled), run `select count(*) from auth.users where email is null;`,
  confirm only expected schemas are exposed (not `app_private`), confirm
  migrations `0036`–`0040` applied, and confirm Edge Function secrets/JWT
  configuration and private `payment-qr` bucket policies.
- **Cloudflare Pages:** confirm `_headers`/`_redirects` are served, production
  branch/direct-upload publishing is restricted, and the Pages project points
  only to the intended origin.
- **Sentry:** confirm the staging DSN and verify a test event after visiting a
  disposable `/join/<dummy-token>` URL contains no token in breadcrumbs; check
  project-side scrubbing/retention filters.
