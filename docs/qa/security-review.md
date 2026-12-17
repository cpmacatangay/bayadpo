# Security Review

Date: 2026-12-03

## Access model

- All application reads and writes go through security-definer RPCs or RLS-protected tables.
- RLS policies allow only related profiles, active group members, expense participants, or
  settlement parties to read a record.
- Table writes are revoked from `anon` and `authenticated`; the browser never receives the service
  role key.
- `group_invites` has no client policy and no client grant. Invite preview and acceptance are RPCs.
- `get_join_preview` is the only RPC granted to `anon`; it returns a group name, type, member count,
  inviter name, expiry, and an already-member flag. It returns no expenses, balances, or emails.
- Every security-definer function sets `search_path = public, pg_temp`. Migration `0015_grants.sql`
  grants execute on every public function and raises if a security-definer function is missing a
  `search_path`.

## Tests

`npm run test:db` runs **191 pgTAP assertions** across sixteen files:

- Money vectors and split invariants.
- Participant, member, settlement, version, and soft-delete invariants.
- RLS access: member, non-member, friend, non-friend, historical member, direct participant, and
  closed lookup behavior.
- Dashboard totals without double counting.
- Settlements, overpayment, wrong direction, undo, and settle-option contexts.
- Equal, exact, percent, and share expense RPCs with invalid totals.
- Friend, group, invite rotation, invite acceptance, and removal guard.
- Comments: read access, author-only delete, and activity events.
- Profile update validation and account-closure gates.

## Invite safety

- Tokens are 64 hex characters generated from random UUIDs, stored only as SHA-256 hashes.
- Links expire after 7 days; creating a new link revokes the previous active link.
- Targeted invites are bound to the invited email.
- Accepting an invite creates membership and writes a member-joined activity event.

## Google sign-in

- Production uses Google sign-in only. The Supabase email provider is disabled; email/password
  remains enabled in local Supabase for the demo accounts and E2E tests.
- The browser only receives the public Supabase URL and anon key; the Google client secret stays in
  Supabase.
- The app reads `/auth/v1/settings` and hides the email form when `external.email` is false. In
  production the Google-only layout is the default until the settings resolve.
- The app redirects through `/auth/callback`, which only accepts same-site `next` paths.
- The profile trigger reads `display_name`, `full_name`, `name`, `preferred_username`, and the
  HTTPS `avatar_url`/`picture` metadata.
- Google provider credentials still need to be added to each Supabase environment. Without them the
  button shows a friendly fallback instead of pretending to sign in.
- Supabase Auth rate limits are the abuse control. Turnstile is not used because there is no
  password form in production.

## Account closure

`account_closure_status` blocks closure when any pairwise balance is non-zero or the person owns an
active group with other members. The `delete-account` Edge Function re-checks the gate, removes
friendships and active memberships, archives solo groups, anonymizes the profile to “Former member”,
and then deletes the auth user. Migration `0032_detach_closed_profiles.sql` drops the
`profiles.id → auth.users.id` foreign key so the anonymized profile can outlive the auth user.
Deleting the auth user also removes `auth.identities`, including the Google name, email, and avatar.
If deletion fails, the function falls back to a 100-year ban and revokes the session.

The closure gate is covered by pgTAP; the Edge Function paths (delete and fallback ban) are covered
by Deno tests. It has not been executed against the demo data because that would destroy the local
seed.

## Known gaps

- Production email confirmation and password recovery are intentionally absent. Sign-in is Google
  only.
- Google OAuth credentials and the consent screen still need to be configured.
- The privacy and retention copy is a draft pending owner review.
- Sentry and the uptime monitor need accounts and DSNs.
- iOS PWA installation and VoiceOver remain unverified; the device pass covers Android only.
