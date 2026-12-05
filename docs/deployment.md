# Deploying BayadPo

Target: **Cloudflare Pages** for the Vite app and **Supabase Cloud** for Postgres, Auth, Edge
Functions, and email-free Google sign-in. The deploy workflow is
`.github/workflows/deploy.yml`; it runs on a `v*` tag or by manual dispatch.

The workflow only runs when the `production` GitHub environment is configured. Nothing is
auto-deployed from a normal `main` push.

Production uses **Google sign-in only**. The Supabase email provider is disabled; email/password
remains available in local Supabase for the demo accounts and E2E tests.

## GitHub environment secrets

| Name                     | Used by                                        |
| ------------------------ | ---------------------------------------------- |
| `SUPABASE_ACCESS_TOKEN`  | `supabase link`, `db push`, `functions deploy` |
| `SUPABASE_PROJECT_REF`   | `supabase link`, `functions deploy`            |
| `SUPABASE_DB_PASSWORD`   | `supabase link`, `db push`                     |
| `VITE_SUPABASE_URL`      | production frontend build                      |
| `VITE_SUPABASE_ANON_KEY` | production frontend build                      |
| `VITE_SENTRY_DSN`        | production frontend error reporting            |
| `CLOUDFLARE_API_TOKEN`   | Cloudflare Pages deploy                        |
| `CLOUDFLARE_ACCOUNT_ID`  | Cloudflare Pages deploy                        |

## GitHub environment variables

| Name                       | Used by                 |
| -------------------------- | ----------------------- |
| `CLOUDFLARE_PAGES_PROJECT` | Pages project slug      |
| `PRODUCTION_URL`           | post-deploy smoke check |

## Supabase Cloud

1. Create the production project (Singapore is the closest region for the Philippines) and copy its
   URL and publishable/anon key.
2. Set the environment secrets and variables above, then run the workflow manually or push a `v*`
   tag. You can also run `supabase link && supabase db push` locally against the project.
3. Deploy the Edge Function: `supabase functions deploy delete-account --project-ref <ref>`.
   Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to
   functions automatically.
4. In Auth → URL Configuration, add the production site URL and
   `https://<domain>/auth/callback` to the redirect allowlist.
5. Enable the Google provider with its production client ID/secret. Disable the email provider.
6. Under Auth → Rate Limits, set the sign-in/sign-up, token refresh, and verification limits
   described in `docs/production-setup.md`.
7. Confirm the `close_account` RPC and the `delete-account` function are reachable from the
   production project.
8. If any accounts were closed before migration `0032`, delete their auth users once:

   ```sql
   select p.id
   from public.profiles p
   join auth.users u on u.id = p.id
   where p.deleted_at is not null;
   ```

   Remove each returned user in Authentication → Users. New closures delete the auth user
   automatically.

## Cloudflare Pages

1. Create a Pages project named for `CLOUDFLARE_PAGES_PROJECT`; the workflow deploys `dist`.
2. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_SENTRY_DSN` to the build
   environment. The anon key and DSN are public, but keeping them in the environment keeps local
   and production builds separate.
3. `public/_redirects` rewrites client routes to `index.html`; `public/_headers` carries the
   security and asset cache headers. Verify both are in `dist`.
4. Add the production domain and force HTTPS. The CSP allows `*.supabase.co` and
   `*.ingest.sentry.io`; update it if the Supabase project uses a custom domain.

## Release checklist

- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`
- [ ] `npm run test:db`
- [ ] `npx playwright test --project=system-chrome`
- [ ] Workflow succeeds on a `v*` tag
- [ ] `https://<domain>/login` loads over HTTPS; only Google sign-in is shown
- [ ] `https://<domain>/privacy` loads and matches the reviewed retention copy
- [ ] Google sign-in creates a profile; the display name comes from the Google profile
- [ ] Invite link `/join/<token>` returns to the invite after Google sign-in
- [ ] Add, split, settle, undo, comment, edit, delete
- [ ] Account closure on a disposable account: profile becomes “Former member”, the auth user is
      gone from Supabase Auth, and the old session cannot read or write
- [ ] Install the PWA on Android; TalkBack pass. iOS remains unverified until a device is available
- [ ] Sentry receives a deliberate test error; the report has no email, headers, or tokens
- [ ] Uptime monitor alerts when `/login` is unavailable
- [ ] Backup retention confirmed and a restore rehearsal completed
- [ ] Privacy/retention copy reviewed

## Operations still to configure

These are environment or product decisions, not code:

- Sentry project and DSN, plus an uptime monitor (for example UptimeRobot) on `/login`.
- Supabase backup retention and one restore rehearsal. Use a plan with daily backups.
- Google OAuth production credentials and consent screen; use `https://<domain>/privacy` as the
  privacy policy URL. Complete brand verification after a custom domain exists; until then Google
  shows the Supabase project host on the sign-in page
  ([`docs/google-oauth-branding.md`](google-oauth-branding.md)).
- Privacy, retention, and account-closure copy reviewed by the owner.
- Supabase Auth rate limits in the dashboard. No Turnstile is needed while sign-in is Google-only.

The 20-member / 500-expense check is recorded in `docs/qa/performance-review.md`
(dashboard p95 458 ms, group p95 71 ms on local Supabase). Re-run `npm run perf:fixture` after
material query changes.
