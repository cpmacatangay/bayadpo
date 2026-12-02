# Deploying BayadPo

Target: **Cloudflare Pages** for the Vite app, **Supabase Cloud** for Postgres/Auth/Edge
Functions, and **Resend** for auth email. The deploy workflow is
`.github/workflows/deploy.yml`; it runs on a `v*` tag or by manual dispatch.

The workflow only runs when the `production` GitHub environment is configured. Nothing is
auto-deployed from a normal `main` push.

## GitHub environment secrets

| Name | Used by |
| --- | --- |
| `SUPABASE_ACCESS_TOKEN` | `supabase link`, `db push`, `functions deploy` |
| `SUPABASE_PROJECT_REF` | `supabase link`, `functions deploy` |
| `SUPABASE_DB_PASSWORD` | `supabase link`, `db push` |
| `VITE_SUPABASE_URL` | production frontend build |
| `VITE_SUPABASE_ANON_KEY` | production frontend build |
| `CLOUDFLARE_API_TOKEN` | Cloudflare Pages deploy |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare Pages deploy |

## GitHub environment variables

| Name | Used by |
| --- | --- |
| `CLOUDFLARE_PAGES_PROJECT` | Pages project slug |
| `PRODUCTION_URL` | post-deploy smoke check |

## Supabase Cloud

1. Create the production project and copy its URL and publishable/anon key.
2. Set the environment secrets and variables above, then run the workflow manually or push a `v*`
   tag. You can also run `supabase link && supabase db push` locally against the project.
3. Deploy the Edge Function: `supabase functions deploy delete-account --project-ref <ref>`.
   Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to
   functions automatically.
4. In Auth → URL Configuration, add the production site URL and
   `https://<domain>/auth/callback` to the redirect allowlist.
5. Enable the Google provider with its production client ID/secret and the same callback.
6. Configure custom SMTP with Resend and verify a confirmation and a password-reset email.
7. Confirm the `close_account` RPC and the `delete-account` function are reachable from the
   production project.

## Cloudflare Pages

1. Create a Pages project named for `CLOUDFLARE_PAGES_PROJECT`; the workflow deploys `dist`.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the build environment. The anon key
   is public, but keeping it in the environment keeps local and production builds separate.
3. `public/_redirects` rewrites client routes to `index.html`; `public/_headers` carries the
   security and asset cache headers. Verify both are in `dist`.
4. Add the production domain and force HTTPS. The CSP allows `*.supabase.co`; update it if the
   Supabase project uses a custom domain.

## Release checklist

- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`
- [ ] `npm run test:db`
- [ ] `npx playwright test --project=system-chrome`
- [ ] Workflow succeeds on a `v*` tag
- [ ] `https://<domain>/login` loads; sign-up, sign-in, reset email
- [ ] Invite link `/join/<token>` opens on a phone and a desktop
- [ ] Add, split, settle, undo, comment, edit, delete
- [ ] Account closure on a disposable account; old session cannot read or write
- [ ] Install the PWA on iOS and Android; VoiceOver/TalkBack pass
- [ ] Monitoring receives a deliberate test error; backup restore is documented and tested
- [ ] Privacy/retention copy reviewed

## Operations still to configure

These are environment or product decisions, not code:

- Uptime and error reporting (for example Sentry + an uptime check).
- Supabase backup retention and one restore rehearsal.
- Resend domain verification and production email templates.
- Google OAuth production credentials and consent screen.
- Privacy, retention, and account-closure copy.
- Edge rate limits for auth and write-heavy RPCs.

The 20-member / 500-expense check is recorded in `docs/qa/performance-review.md`
(dashboard p95 458 ms, group p95 71 ms on local Supabase). Re-run `npm run perf:fixture` after
material query changes.
