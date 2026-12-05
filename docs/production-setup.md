# Production setup

Create these accounts in order. Capture each value in a password manager; do not paste secrets into
chat. The only public values are the Supabase URL, the anon key, the Sentry DSN, and the Google OAuth
client ID.

## 1. Supabase Cloud

1. Create a project at `supabase.com/dashboard`. Choose the **Southeast Asia (Singapore)** region.
2. From **Project Settings → API**, copy:
   - Project URL → `VITE_SUPABASE_URL`
   - Publishable/anon key → `VITE_SUPABASE_ANON_KEY`
   - Project ref (the subdomain before `.supabase.co`) → `SUPABASE_PROJECT_REF`
3. From **Project Settings → Database**, set and store the database password →
   `SUPABASE_DB_PASSWORD`.
4. From **Account → Access Tokens**, create a token → `SUPABASE_ACCESS_TOKEN`.
5. Under **Authentication → Providers**:
   - Enable **Google**.
   - Disable **Email**.
6. Under **Authentication → URL Configuration**:
   - Site URL: `https://<domain>`
   - Redirect URLs: `https://<domain>/auth/callback`
7. Under **Authentication → Rate Limits**, set:
   - Sign in / sign up: `30` per 5 minutes per IP
   - Token refresh: `150` per 5 minutes per IP
   - Token verifications: `30` per 5 minutes per IP
8. Under **Database → Backups**, confirm daily backups and the retention window. On a plan without
   backups, upgrade before launch.
9. Do not configure SMTP. There is no production email flow.

## 2. Google Cloud OAuth

1. Create or reuse a Google Cloud project.
2. Configure the **OAuth consent screen**:
   - User type: External
   - App name: BayadPo
   - Support email: your address
   - Authorized domain: `<domain>`
   - Privacy policy URL: `https://<domain>/privacy`
   - Terms of service URL: add one if Google requires it
3. Create credentials → **OAuth client ID** → Web application:
   - Authorized JavaScript origin: `https://<domain>`
   - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
4. Copy the client ID and client secret into Supabase → Authentication → Providers → Google.
5. While the consent screen is in testing, add your own Google account as a test user. Publish the
   app before inviting real users.
6. Complete **Verify Branding** and publish it. Google shows the app name and logo only for a verified
   external brand; unverified apps show only the application domain. Verification needs a domain you
   own, so `pages.dev` is not enough. See
   [`docs/google-oauth-branding.md`](google-oauth-branding.md).

## 3. Cloudflare Pages

1. Create a Cloudflare account and a **Pages** project named `bayadpo`.
2. Create an API token with **Account → Cloudflare Pages → Edit** permission.
3. Copy the **Account ID** from the dashboard.
4. Add the custom domain and force HTTPS.
5. Add the build environment variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and
   `VITE_SENTRY_DSN`.

## 4. Sentry

1. Create a Sentry project for **React**.
2. Copy the DSN → `VITE_SENTRY_DSN`.
3. Leave `VITE_SENTRY_ENVIRONMENT=production`.
4. Source-map upload is not configured yet; stack traces will be minified until it is added.

## 5. Uptime

1. Create an UptimeRobot (or equivalent) HTTP monitor on `https://<domain>/login`.
2. Check every 5 minutes and alert your email.
3. Send one deliberate test alert.

## 6. GitHub environment

Create a `production` environment in the repository, then add the secrets and variables from
`docs/deployment.md`. Use `gh secret set` locally so values never appear in chat:

```bash
gh secret set SUPABASE_ACCESS_TOKEN --env production
gh secret set SUPABASE_PROJECT_REF --env production
gh secret set SUPABASE_DB_PASSWORD --env production
gh secret set VITE_SUPABASE_URL --env production
gh secret set VITE_SUPABASE_ANON_KEY --env production
gh secret set VITE_SENTRY_DSN --env production
gh secret set CLOUDFLARE_API_TOKEN --env production
gh secret set CLOUDFLARE_ACCOUNT_ID --env production
gh variable set CLOUDFLARE_PAGES_PROJECT --env production --body bayadpo
gh variable set PRODUCTION_URL --env production --body "https://<domain>"
```

## 7. First deploy

Run the workflow by hand or push a `v*` tag:

```bash
gh workflow run deploy.yml
gh run watch
```

Then walk the release checklist in `docs/deployment.md`. The first smoke test should confirm that
`/login` shows only Google, `/privacy` loads, and a disposable account can sign in, join an invite,
record a payment, and close the account.
