# Security Review

Date: 2026-11-30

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

`npm run test:db` runs **127 pgTAP assertions** across thirteen files:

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

- Google is configured as a Supabase OAuth provider. The browser only receives the public Supabase
  URL and anon key; the Google client secret stays in Supabase.
- The app redirects through `/auth/callback`, which only accepts same-site `next` paths.
- The profile trigger reads `display_name`, `full_name`, `name`, `preferred_username`, and the
  HTTPS `avatar_url`/`picture` metadata.
- Google provider credentials still need to be added to each Supabase environment. The UI button is
  present; without credentials it shows a friendly fallback instead of pretending to sign in.

## account closure

`account_closure_status` blocks closure when the net balance is non-zero or the person owns an
active group with other members. The `delete-account` Edge Function re-checks the gate, removes
friendships and active memberships, archives solo groups, anonymizes the profile to “Former member”,
and bans the auth user. It has not been executed against the demo data because that would destroy
the local seed; the gate is covered by pgTAP and the UI blocker state is covered by Playwright.

## Known gaps

- Production email confirmation and password recovery delivery are not configured.
- Google OAuth remains deferred until credentials exist.
- The privacy and retention copy is still a product/legal decision.
