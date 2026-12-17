# API Contracts: BayadPo Core MVP

**Feature**: `001-bayadpo-core` | **Date**: 2026-11-30

All RPCs are Postgres functions exposed through Supabase. Every RPC is `security definer`, sets
`search_path = public, pg_temp`, and checks `auth.uid()` explicitly. Direct table writes are revoked
from `anon` and `authenticated`. Composite reads return only data the caller can access.

## Conventions

- Amounts are integer centavos (`bigint`) in JSON.
- IDs are UUID strings.
- Dates are ISO `YYYY-MM-DD`; timestamps are ISO 8601 with `Z`.
- **Sign convention**: a positive net means the person is owed money; a negative net means they owe.
  For a friend row, positive means the friend owes the viewer; negative means the viewer owes the
  friend. In `repayments`, `from_user_id` is the debtor and `to_user_id` is the creditor.
- A successful RPC returns a JSON object. A failure raises a Postgres exception with a stable `code`,
  `message`, and optional `details`.
- Unauthorized or absent records return `not_found` to avoid existence leaks.
- Mutating RPCs accept `p_client_request_id` where idempotency matters.

## Error shape

```json
{
  "code": "validation_failed",
  "message": "Some fields need attention.",
  "details": {
    "cost_minor": "Cost must be greater than zero.",
    "participants": "At least two participants are required."
  }
}
```

| Code | HTTP | Meaning |
|---|---|---|
| `not_authenticated` | 401 | No valid session |
| `not_found` | 404 | Absent or unauthorized |
| `forbidden` | 403 | Known relationship but disallowed action |
| `validation_failed` | 422 | Field-level validation failed |
| `stale_version` | 409 | Expense changed since the client loaded it |
| `conflict` | 409 | Duplicate friend, member, invite, or save |
| `invite_expired` | 410 | Invite expired or was revoked |
| `balance_nonzero` | 409 | Removal blocked by an outstanding balance |
| `limit_reached` | 409 | Member or participant limit |
| `rate_limited` | 429 | Supabase rate limit |
| `internal` | 500 | Unexpected server error |

## Reads

### `get_dashboard()`

Returns the caller's profile summary, totals, groups, friends, and five recent events.

```json
{
  "profile": {
    "id": "uuid",
    "display_name": "Ada",
    "default_currency": "PHP",
    "locale": "en-PH"
  },
  "totals": {
    "currency_code": "PHP",
    "owed_minor": 125000,
    "owing_minor": 43000,
    "net_minor": 82000
  },
  "groups": [
    {
      "id": "uuid",
      "name": "Baguio Trip",
      "group_type": "trip",
      "member_count": 3,
      "my_net_minor": 82000,
      "simplify_by_default": true,
      "last_activity_at": "2026-11-30T10:00:00Z"
    }
  ],
  "friends": [
    {
      "user_id": "uuid",
      "display_name": "Ben",
      "net_minor": -43000
    }
  ],
  "recent_activity": [
    {
      "id": 42,
      "type": "expense_created",
      "actor": { "id": "uuid", "display_name": "Ada" },
      "group_id": "uuid",
      "group_name": "Baguio Trip",
      "expense_id": "uuid",
      "summary": "Added Dinner ₱1,000.00",
      "created_at": "2026-11-30T10:00:00Z"
    }
  ]
}
```

Access: the caller sees only their own friendships, active group memberships, and events they can
read. Totals are computed once from every pairwise context involving the caller; they are not a sum of
the group rows plus the friend rows, which would double-count shared groups.

### `get_group(p_group_id uuid, p_expense_limit integer default 50)`

Returns the group, members with net positions, original and simplified debts, recent expenses, and
recent activity. The caller must be an active member.

```json
{
  "group": {
    "id": "uuid",
    "name": "Baguio Trip",
    "group_type": "trip",
    "default_currency": "PHP",
    "simplify_by_default": true,
    "created_by": "uuid",
    "archived_at": null,
    "member_count": 3
  },
  "members": [
    {
      "user_id": "uuid",
      "display_name": "Ada",
      "active": true,
      "net_minor": 82000
    }
  ],
  "my_net_minor": 82000,
  "original_debts": [
    { "from_user_id": "uuid", "to_user_id": "uuid", "amount_minor": 33000 }
  ],
  "simplified_debts": [
    { "from_user_id": "uuid", "to_user_id": "uuid", "amount_minor": 33000 }
  ],
  "expenses": [
    {
      "id": "uuid",
      "description": "Dinner",
      "expense_date": "2026-11-30",
      "cost_minor": 100000,
      "currency_code": "PHP",
      "category": { "id": 2, "name": "Food" },
      "paid_by": [{ "user_id": "uuid", "display_name": "Ada", "amount_minor": 100000 }],
      "my_owed_minor": 33334,
      "comment_count": 2,
      "created_at": "2026-11-30T10:00:00Z"
    }
  ],
  "activity": [
    {
      "id": 42,
      "type": "expense_created",
      "actor": { "id": "uuid", "display_name": "Ada" },
      "summary": "Added Dinner ₱1,000.00",
      "created_at": "2026-11-30T10:00:00Z"
    }
  ]
}
```

### `list_expenses(p_group_id uuid default null, p_friend_id uuid default null, p_before_date date default null, p_before_created_at timestamptz default null, p_limit integer default 30)`

Returns a cursor page of expenses for the group, the friend, or the whole viewer when both filters are
null. `p_group_id` and `p_friend_id` are mutually exclusive. Access follows `get_group` / `get_friend`;
the unfiltered view returns only expenses the caller can read.

```json
{
  "items": [
    {
      "id": "uuid",
      "description": "Dinner",
      "expense_date": "2026-11-30",
      "cost_minor": 100000,
      "currency_code": "PHP",
      "group_id": "uuid",
      "group_name": "Baguio Trip",
      "category": { "id": 2, "name": "Food" },
      "paid_by": [{ "user_id": "uuid", "display_name": "Ada", "amount_minor": 100000 }],
      "my_owed_minor": 33334,
      "comment_count": 2,
      "created_at": "2026-11-30T10:00:00Z"
    }
  ],
  "next_cursor": {
    "before_date": "2026-11-30",
    "before_created_at": "2026-11-30T10:00:00Z"
  }
}
```

### `get_friend(p_user_id uuid)`

Returns the friend, pairwise net, shared groups, recent shared expenses, and recent activity. The caller
must be a friend.

```json
{
  "friend": {
    "user_id": "uuid",
    "display_name": "Ben",
    "net_minor": -43000
  },
  "direct_net_minor": 0,
  "groups": [
    {
      "id": "uuid",
      "name": "Baguio Trip",
      "my_net_minor": 82000
    }
  ],
  "expenses": [
    {
      "id": "uuid",
      "description": "Dinner",
      "expense_date": "2026-11-30",
      "cost_minor": 100000,
      "my_share_minor": 33334
    }
  ],
  "activity": [
    {
      "id": 42,
      "type": "settlement_created",
      "summary": "Ben paid Ada ₱430.00",
      "created_at": "2026-11-30T10:00:00Z"
    }
  ]
}
```

### `get_expense(p_expense_id uuid)`

Returns the expense, participants, per-expense repayments, comments, and history. The caller must be a
participant or an active member of the expense's group.

```json
{
  "expense": {
    "id": "uuid",
    "group_id": "uuid",
    "description": "Dinner",
    "details": "Birthday dinner",
    "expense_date": "2026-11-30",
    "cost_minor": 100000,
    "currency_code": "PHP",
    "split_method": "equal",
    "category": { "id": 2, "name": "Food" },
    "created_by": { "id": "uuid", "display_name": "Ada" },
    "updated_by": { "id": "uuid", "display_name": "Ada" },
    "version": 3,
    "created_at": "2026-11-30T10:00:00Z",
    "updated_at": "2026-11-30T10:05:00Z"
  },
  "participants": [
    {
      "user_id": "uuid",
      "display_name": "Ada",
      "paid_share_minor": 100000,
      "owed_share_minor": 33334,
      "split_value": null
    }
  ],
  "repayments": [
    { "from_user_id": "uuid", "to_user_id": "uuid", "amount_minor": 33333 }
  ],
  "comments": [
    {
      "id": "uuid",
      "author": { "id": "uuid", "display_name": "Ben" },
      "body": "I had the pasta.",
      "created_at": "2026-11-30T10:02:00Z"
    }
  ],
  "history": [
    {
      "id": 41,
      "type": "expense_created",
      "actor": { "id": "uuid", "display_name": "Ada" },
      "summary": "Created Dinner ₱1,000.00",
      "created_at": "2026-11-30T10:00:00Z"
    }
  ]
}
```

### `list_activity(p_group_id uuid default null, p_before timestamptz default null, p_limit integer default 20)`

Returns a cursor page of activity. `p_group_id = null` returns the caller's cross-group feed. The caller
must be allowed to read each event.

```json
{
  "items": [
    {
      "id": 42,
      "type": "expense_updated",
      "actor": { "id": "uuid", "display_name": "Ada" },
      "group_id": "uuid",
      "group_name": "Baguio Trip",
      "expense_id": "uuid",
      "summary": "Changed Dinner from ₱900.00 to ₱1,000.00",
      "created_at": "2026-11-30T10:05:00Z"
    }
  ],
  "next_before": "2026-11-30T10:05:00Z"
}
```

### `get_join_preview(p_token text)`

Returns a limited group preview for a valid invite. No expenses, balances, or member emails.

```json
{
  "group": {
    "id": "uuid",
    "name": "Baguio Trip",
    "group_type": "trip",
    "member_count": 3,
    "inviter_name": "Ada",
    "expires_at": "2026-12-07T10:00:00Z"
  },
  "already_member": false
}
```

Access: any caller with the raw token, including `anon`, may preview a valid token. Possession of the
unguessable token is the authorization for this limited preview. An expired, revoked, or unknown token
returns `invite_expired` without revealing whether the group exists.

The `group_invites` table is not client-readable. `create_group_invite` returns the raw token once;
neither `token_hash` nor the optional invitee `email` is exposed through a table query or this RPC.

## Writes

### `update_profile(p_display_name text default null, p_locale text default null)`

Updates the caller's profile. `p_display_name` must be 1-50 characters when present. Returns the updated
profile. No email change in the MVP.

### `add_friend(p_email text)`

Adds an existing account as a friend. Rejects self, duplicates, closed profiles, and emails without an
account. Returns the friend summary. Records no activity event outside the friendship itself.

A no-account result returns `validation_failed` with
`email: "No BayadPo account uses this email yet."` This is an account lookup, not a group or expense
read; the error MUST NOT include group, expense, settlement, comment, or activity data.

### `remove_friend(p_user_id uuid)`

Removes a friendship. Rejects when the pairwise net is non-zero. Historical shared records remain
readable to their participants.

### `create_group(p_name text, p_group_type group_type default 'other', p_simplify boolean default true, p_member_emails text[] default '{}')`

Creates a group, adds the caller as the owner/member, and optionally adds existing accounts by email.
Rejects duplicate emails and a member count over 20. Returns `get_group` for the new group.

### `update_group(p_group_id uuid, p_name text default null, p_group_type group_type default null, p_simplify boolean default null)`

Owner-only. Updates the supplied fields. Returns the updated group summary.

### `archive_group(p_group_id uuid)`

Owner-only. Sets `archived_at`. The group disappears from active lists. Returns `{ "success": true }`.

### `add_group_member(p_group_id uuid, p_email text)`

Active member only. Adds an existing account. Rejects an already-active duplicate, self, a non-account
email, and the 20-member limit. A removed member carries `removed_by`; only the group owner may
reactivate that row, and doing so clears `removed_by`. Returns the member summary and a
`member_joined` activity event. A no-account result uses the same `validation_failed` shape as
`add_friend` and exposes no group or expense data.

### `remove_group_member(p_group_id uuid, p_user_id uuid)`

Owner-only. Rejects removal when the member has any non-zero pairwise balance in the group, with
`balance_nonzero`. The owner cannot remove themselves; archive the group instead. Sets `left_at` and
`removed_by`, revokes invites created by that member, records `member_left`, and keeps historical
rows. Returns `{ "success": true }`. A removed member cannot rejoin through another member's invite
or be re-added by a non-owner.

### `create_group_invite(p_group_id uuid, p_email text default null)`

Active member only. Generates a 32-byte random token, stores its SHA-256 hash, expires it after 7 days,
and revokes the previous active invite for the group. Returns the raw token once:

```json
{
  "token": "raw-token-once",
  "url": "https://app.bayadpo.example/join/raw-token-once",
  "expires_at": "2026-12-07T10:00:00Z"
}
```

The raw token is never stored or returned again.

### `accept_group_invite(p_token text)`

Accepts a valid invite for the caller. Rejects expired, revoked, already accepted, archived-group,
or already a member invites. If the invite names an email, the caller must have a matching auth
email case-insensitively; a NULL caller email is rejected. The invite creator must still be an
active member. A removed member (`removed_by` set) is rejected. Adds or reactivates an eligible
`group_members` row, marks the invite accepted, records `member_joined`, and returns `get_group`.

### `create_expense(p_expense jsonb)`

Creates an expense. The server validates the relationship, split method, amounts, and idempotency; it
computes owed shares and persists participants in one transaction.

Request body:

```json
{
  "group_id": "uuid-or-null",
  "description": "Dinner",
  "details": "Birthday dinner",
  "expense_date": "2026-11-30",
  "cost_minor": 100000,
  "currency_code": "PHP",
  "category_id": 2,
  "split_method": "equal",
  "client_request_id": "uuid",
  "participants": [
    {
      "user_id": "uuid",
      "paid_share_minor": 100000,
      "owed_share_minor": null,
      "split_value": null
    }
  ]
}
```

Rules:

- `group_id` present: caller must be an active member; every new participant must be an active member.
  On update, existing participants who have since left the group may remain.
- `group_id` null: every new participant must be a friend of the caller; the caller must be a
  participant. On update, existing participants who are no longer friends may remain.
- At least 2 and at most 20 participants; no duplicates.
- `sum(paid_share_minor) = cost_minor` and every paid share is `>= 0`.
- `equal`: `owed_share_minor` and `split_value` must be null; the server computes.
- `exact`: `owed_share_minor` is required for each participant; the sum must equal `cost_minor`;
  `split_value` must be null.
- `percent`: `split_value` is a basis point integer 0-10000 for each participant; the sum must be 10000;
  the server computes owed shares.
- `shares`: `split_value` is a positive integer weight; the server computes owed shares.
- Currency must be `PHP` in the MVP.
- Duplicate `client_request_id` for the same creator returns the existing expense instead of creating a
  second one.

Returns `get_expense` for the created expense.

### `update_expense(p_expense_id uuid, p_version integer, p_expense jsonb)`

Same payload rules as `create_expense`, except `client_request_id` is ignored and `group_id` and
`currency_code` cannot change. The caller must be allowed to edit: any active group member for a group
expense, or the creator/payer for a non-group expense.
Compares `p_version` with the stored version; a mismatch returns `stale_version` and the current version.
Recomputes shares, increments the version, records `expense_updated` with a before/after summary, and
returns `get_expense`.

### `delete_expense(p_expense_id uuid, p_version integer)`

Same edit permission and version check. Archived groups reject expense changes. Unauthorized and
missing ids both return the generic `not_found` shape. Sets `deleted_at`/`deleted_by`, records
`expense_deleted`, and returns `{ "success": true }`. The expense disappears from lists and balances.
No restore in the MVP.

### `create_settlement(p_from_user_id uuid, p_to_user_id uuid, p_amount_minor bigint, p_group_id uuid default null, p_settlement_date date default null, p_note text default null)`

Records a payment. One of `p_from_user_id` / `p_to_user_id` must be the caller. When `p_group_id` is
present, both users must be active members and the amount must not exceed their outstanding balance in
that group. When absent, the two users must be friends and the amount must not exceed their
**non-group** pairwise balance. A friend's total balance can span several groups; the UI settles each
group or the direct (non-group) context separately. Uses an advisory lock on the sorted pair, inserts
the settlement, records `settlement_created`, and returns the updated `get_group` or `get_friend`
payload for the selected context.

### `delete_settlement(p_settlement_id uuid)`

Either party may undo. Sets `deleted_at`/`deleted_by`, records `settlement_deleted`, and returns the
updated balance context. The settlement remains in history as an undo.

### `set_group_simplify(p_group_id uuid, p_simplify boolean)`

Owner-only. Updates `simplify_by_default` and returns the updated group. The change affects every
member's display.

### `add_comment(p_expense_id uuid, p_body text)`

Any participant or active group member who can read the expense may comment. `p_body` is 1-1000
characters. Inserts the comment, records `comment_created`, and returns the comment.

### `delete_comment(p_comment_id uuid)`

The author only. Soft-deletes the comment, records `comment_deleted`, and returns
`{ "success": true }`.

## Edge Function: `delete-account`

A server-side function verifies the caller's JWT, computes their net position across every group and
friendship, and:

- returns `balance_nonzero` / `forbidden` when any pairwise balance is non-zero (even if the signed
  net cancels to zero) or when the caller owns an active group with other members; the owner must
  archive the group or remove the other members first (ownership transfer is deferred);
- when both checks pass, sets `profiles.deleted_at`, anonymizes the display name to `Former member`,
  rewrites identifying activity summaries for the closed account, removes friendships and active
  group memberships, archives any group where the caller was the only active member, and deletes the
  auth user;
- deletes `auth.identities` with the auth user, removing the Google email, name, and avatar;
- leaves historical expenses and settlements attributed to the closed profile, shown as
  `Former member` to readers who can already see those records;
- returns `{ "success": true }`.

The service-role key exists only in this function's environment, never in the client bundle. The
profile row is kept so historical attribution stays valid; migration `0032_detach_closed_profiles.sql`
drops the profile→auth foreign key to allow the auth user deletion. If the auth deletion fails, the
function falls back to banning the user and revoking the session.

## Access matrix

| Operation | Caller requirement |
|---|---|
| `get_dashboard` | Authenticated |
| `get_group` | Active member |
| `list_expenses` | Per filter: active member, friend, or participant |
| `get_friend` | Friend |
| `get_expense` | Participant or active group member |
| `list_activity` | Authenticated; per-event filtering |
| `get_join_preview` | Any caller with a valid raw token (including anon) |
| `update_profile` | Self |
| `add_friend` / `remove_friend` | Self; target exists / friendship exists |
| `create_group` | Authenticated |
| `update_group` / `archive_group` / `set_group_simplify` | Group owner |
| `add_group_member` / `create_group_invite` | Active group member; owner only to re-add a removed member |
| `remove_group_member` | Group owner; all pairwise balances zero |
| `accept_group_invite` | Authenticated; valid token |
| `create_expense` | Active member for a group; friend relationship for non-group |
| `update_expense` / `delete_expense` | Active group member for a group expense; creator or payer for non-group |
| `create_settlement` | One of the two parties; group membership or friendship |
| `delete_settlement` | One of the two parties |
| `add_comment` | Can read the expense |
| `delete_comment` | Comment author |
| `delete-account` | Self; net zero |

## Idempotency and concurrency

- `create_expense` uses `(created_by, client_request_id)` for idempotency.
- `update_expense` and `delete_expense` use the `version` column for optimistic concurrency.
- `create_settlement` and `remove_group_member` take a transaction-scoped advisory lock on the sorted
  pair or group key before computing the balance and writing.
- Duplicate invite acceptance is rejected by the unique membership row.
- All balance-changing writes occur in one transaction with their activity event.
