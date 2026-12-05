# Google sign-in branding

Date: 2026-12-05

## What users see

Opening the production Google authorize URL shows:

```text
Sign in with Google
Sign in
to continue to lscjtwrxkpnorpxyxfkt.supabase.co
```

The app name **BayadPo** is already set in the OAuth brand; Google's authorize page data contains it.
Google does not show an unverified external app's name on this page — it shows only the application
domain. That is Google's rule, not a bug in the app.

## Current production values

| Item                           | Value                                                                       |
| ------------------------------ | --------------------------------------------------------------------------- |
| App URL                        | `https://bayadpo.pages.dev`                                                 |
| Supabase project               | `lscjtwrxkpnorpxyxfkt`                                                      |
| OAuth callback (Supabase)      | `https://lscjtwrxkpnorpxyxfkt.supabase.co/auth/v1/callback`                 |
| App callback                   | `https://bayadpo.pages.dev/auth/callback`                                   |
| Google OAuth client            | `1048926378705-ols0388fajhi45as57gdudvtprm3eco8.apps.googleusercontent.com` |
| Google Cloud project number    | `1048926378705`                                                             |
| Scopes                         | `email profile`                                                             |
| Cloudflare Pages custom domain | none; only `bayadpo.pages.dev`                                              |
| Cloudflare zones               | none                                                                        |
| Brand verification             | not completed                                                               |

## Why app code cannot change it

No app-side parameter sets the Google header. Supabase redirects to Google with the client ID;
Google decides what to show from the OAuth brand and its verification status. Changing the button,
scopes, `redirect_to`, or Supabase provider settings does not change it.

## The blocker

Google only displays the app name and logo for a verified external OAuth brand. Without verification,
only the application domain is shown. Brand verification requires a verified **Top Private Domain**
you own. `pages.dev` is a shared public suffix, so `bayadpo.pages.dev` cannot be used for verification.
There is no custom domain in the Cloudflare account today.

Until a domain is provided, the line will keep showing the Supabase project host. This needs two
things only the owner can provide: access to the Google Cloud project that owns the client, and a
domain.

## Steps once a domain exists

1. Add the domain to Cloudflare Pages and force HTTPS.
2. Update the app and services:
   - GitHub variable `PRODUCTION_URL` -> `https://<domain>`.
   - Supabase Auth Site URL -> `https://<domain>`; redirect allowlist -> `https://<domain>/auth/callback`.
   - Google OAuth client authorized JavaScript origin -> `https://<domain>`.
   - Leave the OAuth redirect URI as `https://lscjtwrxkpnorpxyxfkt.supabase.co/auth/v1/callback`.
3. In **Google Auth Platform -> Branding** for the project that owns the client:
   - App name: `BayadPo`
   - User support email
   - App logo (optional)
   - Application home page: `https://<domain>`
   - Privacy policy: `https://<domain>/privacy`
   - Terms of service: `https://<domain>/terms` if Google requires it
   - Authorized domains: `<domain>`
4. Submit **Verify Branding**, then **Publish branding**. Verification can take days.
5. Test in an incognito window. The pre-sign-in line should read `to continue to <domain>`; after
   choosing an account, the consent screen should say _BayadPo wants to access your Google Account_.

## Verification

```powershell
$anon = "<production anon key>"
curl.exe -s -D - -o NUL -H "apikey: $anon" `
  "https://lscjtwrxkpnorpxyxfkt.supabase.co/auth/v1/authorize?provider=google&redirect_to=https%3A%2F%2Fbayadpo.pages.dev%2Fauth%2Fcallback" |
  Select-String "^Location:"
```

Open the returned `accounts.google.com` URL in an incognito tab and read the line under the title.
It shows the application domain; after brand verification it also shows `BayadPo` on the consent
step.

## If a domain is not an option

Keep the current behavior. The app's own sign-in page still says BayadPo; only Google's hosted page
shows the Supabase project host, and no app change can hide it.
