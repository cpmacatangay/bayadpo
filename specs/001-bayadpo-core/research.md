# Research: BayadPo Core MVP

**Feature**: `001-bayadpo-core` | **Date**: 2026-11-30

This document records the technical decisions behind the plan, the alternatives considered, and why
each alternative was rejected. All decisions comply with the BayadPo Constitution v1.0.0.

## 1. Authentication and profiles

**Decision**: Use Supabase Auth with email/password for the first build. Keep a provider seam so Google
OAuth can be enabled later without changing profiles. A database trigger creates a `profiles` row on
first sign-in. The profile carries a display name, `PHP` default currency, and `en-PH` locale. Sign-out
is client-driven; account closure is a server-side operation gated by a zero balance.

**Rationale**: Email/password unblocks local development and end-to-end tests without an external
Google Cloud OAuth client. The profile is keyed by the auth user ID, so adding Google later only adds a
provider, not a new identity model.

**Alternatives considered**:
- **Google now**: rejected for the first build; it blocks acceptance on external OAuth credentials.
- **Google-only**: rejected because not every friend uses Google; Salo's Google-only choice was a
  product decision for that app, not a BayadPo requirement.
- **Custom auth**: rejected; password hashing, session rotation, and OAuth are not differentiators.
- **Magic links only**: rejected; they depend on reliable email delivery and add a step at the table.

**Update 2026-12-03**: Production sign-in is now **Google-only**. The Supabase email provider is
disabled in production; email/password remains enabled in local Supabase for the demo accounts and
E2E tests. The earlier Google-only rejection above is kept as historical context. The owner accepted
the tradeoff that friends without a Google account cannot join in production.

## 2. Friendships and non-group expenses

**Decision**: A friendship is a canonical pair of existing profiles with a unique constraint. Adding a
friend requires an existing account; a person without an account joins through a group invite. A
non-group expense may include only the creator's friends.

**Rationale**: The MVP avoids a friend-request inbox and email delivery. Existing-account friends cover
the common case; the group invite covers a new person. Restricting non-group expenses to friends keeps
the privacy boundary simple.

**Alternatives considered**:
- **Friend requests with accept/decline**: rejected for MVP; adds a screen and notification surface.
- **Add anyone by email, account or not**: rejected; it requires placeholder identities, claim flows,
  and duplicate merging across every expense.
- **Group-only expenses**: rejected; Splitwise-style direct friend expenses are a core workflow.

## 3. Group membership and invites

**Decision**: `group_members` keeps historical rows with `left_at`. Removing a member is blocked while
their group net is non-zero. Invites are separate rows with a 32-byte random token, stored as SHA-256,
expiring after 7 days. Creating a new invite revokes the previous active invite for that group. A valid
invite can be accepted once by a signed-in person.

**Rationale**: Historical rows preserve expense attribution after someone leaves. A blocked removal
prevents abandoning a debt. Hashed tokens mean a database read cannot reconstruct a live invite.

**Alternatives considered**:
- **Hard-delete membership**: rejected; historical expenses and activity lose their subject.
- **Email invitations**: rejected; no custom SMTP and no reliable delivery.
- **Never-expiring link**: rejected; a leaked link grants permanent access.
- **Per-email invite only**: rejected; the common case is sharing a link in a group chat.

## 4. Expense and participant model

**Decision**: An expense has one row in `expenses` and one row per participant in
`expense_participants`, with `paid_share_minor`, `owed_share_minor`, and an optional raw `split_value`.
The cost is the sum of paid shares and the sum of owed shares. A group expense references `group_id`;
a non-group expense has `group_id = null` and is visible through its participants.

**Rationale**: Paid and owed shares directly express multi-payer expenses and make the two core
invariants checkable. A separate payer table and share table would add joins without adding clarity.

**Alternatives considered**:
- **One payer plus owed shares**: rejected; multiple payers are common for a shared card or a bill paid
  in parts, and the API-level model should support it.
- **Store derived repayments per expense**: rejected as the source of truth; repayments are derivable
  from paid/owed shares and storing both risks disagreement.
- **Store a single net amount per participant**: rejected; the paid and owed breakdown is needed for
  the expense detail and for edits.

## 5. Split engine

**Decision**: Four methods, all with integer inputs:

- **Equal**: floor(cost / n) for each participant; distribute the remaining cents one at a time in
  ascending `user_id` order.
- **Exact**: each participant's owed amount is supplied; the sum must equal the cost exactly.
- **Percent**: each participant's basis points (0-10000) are supplied; the sum must be 10000. Allocate
  floor(cost * bp / 10000); distribute the remainder by largest fractional part, ties by `user_id`.
- **Shares**: each participant's positive integer weight is supplied. Allocate
  floor(cost * weight / total_weight); distribute the remainder by largest fractional part, ties by
  `user_id`.

Paid shares are always supplied per participant and must sum to the cost. The server recomputes owed
shares; the client preview is advisory.

**Rationale**: Integer inputs avoid floating-point drift and ambiguous user input. Largest remainder is
the standard way to keep proportional allocations exact and deterministic. Sorting ties by `user_id`
makes the result independent of client order.

**Alternatives considered**:
- **Store percentages as decimals**: rejected; floating point and string parsing create avoidable
  disagreement.
- **Round each share independently**: rejected; the total can drift by several cents.
- **Let the client persist shares**: rejected; a stale or tampered client could corrupt the ledger.
- **Itemized line items in the MVP**: deferred; it is a Pro-style feature and adds a second composer.

## 6. Balance computation

**Decision**: Compute balances on read from non-deleted expenses and settlements. For each expense,
each participant's net is `paid_share_minor - owed_share_minor`. A settlement from A to B adds `+amount`
to A and `-amount` to B. Group net is the sum of expense nets and settlement effects for active and
historical members. Original pairwise debts are aggregated from each expense's net positions. The
simplified view is a greedy projection over group net positions.

**Rationale**: A derived read model avoids a cached balance table drifting after an edit, deletion, or
settlement undo. At friends-and-family scale, indexed reads are fast enough. Signed nets make direction
reversal fall out of the arithmetic.

**Alternatives considered**:
- **Cached balances table**: rejected for MVP; every write would need transactional maintenance and
  reconciliation.
- **Materialized view**: deferred; refresh timing and per-group filters add complexity.
- **Store repayments per expense as the balance source**: rejected; the same information is derivable
  and would need to stay in sync.

## 7. Debt simplification

**Decision**: The group detail returns both `original_debts` and `simplified_debts`. Original debts are
the pairwise edges from expenses plus settlements. Simplified debts are produced by repeatedly matching
the largest debtor with the largest creditor until all net positions are zero. The toggle changes the
display only; the underlying pairwise records are unchanged.

**Rationale**: People expect both views: "who actually owes whom" and "the fewest transfers." A greedy
projection is easy to explain, deterministic with tie-breaking, and uses no more transfers than the
original graph for the same net positions.

**Alternatives considered**:
- **Mutate stored debts when simplified**: rejected; switching the toggle would lose the original
  relationships.
- **Optimal minimum-edge matching**: rejected for MVP; the greedy result is adequate and simpler to
  test. The success criterion only requires no more transfers than the original view.
- **Simplify across groups**: rejected; the MVP keeps simplification within one group.

## 8. Settlements

**Decision**: A settlement is a first-class row with `from_user_id`, `to_user_id`, `amount_minor`,
`settlement_date`, optional `group_id`, optional note, and soft-delete fields. Either party can create
one or undo one. The amount must be positive and must not exceed the outstanding balance in the selected
context.

**Rationale**: Settlements are not expenses and should not appear in expense lists. A separate table
keeps the history and access rules clear. Soft delete preserves the audit trail.

**Alternatives considered**:
- **Settlement as an expense with a payment flag**: rejected; it complicates the expense composer,
  category, and participant semantics.
- **Require recipient confirmation**: rejected; the product records informal payments and relies on
  undo plus activity visibility.
- **Allow overpayment**: rejected for MVP; capping at the outstanding amount avoids confusing reverse
  debts. Editing an expense after a settlement can still flip a direction.

## 9. Access architecture

**Decision**: RLS on every table for direct reads; no direct writes for `anon` or `authenticated`.
All mutations and composite reads use security-definer RPCs with `set search_path = public, pg_temp`
and an explicit `auth.uid()` check. Helper functions `shares_group_with`, `shares_expense_with`, and
`is_friend_of` centralize relationship checks.

**Rationale**: The relationship rules span multiple tables. Expressing them once in helpers and RPCs is
easier to test than composing overlapping policies. RLS remains as defense in depth for any new read
path.

**Alternatives considered**:
- **RLS-only with direct writes**: rejected; multi-row invariants and activity need a transaction.
- **Client-side filtering**: rejected; the browser is not a security boundary.
- **Edge Functions for every write**: rejected; database RPCs are transactional and cheaper.

## 10. Activity and comments

**Decision**: `activity_events` is append-only and stores actor, type, group, expense, settlement,
JSONB metadata, and time. RPCs write events in the same transaction as the change. Comments are a
separate table with soft delete. Dashboard and group feeds read events; expense detail reads events for
that expense plus its comments.

**Rationale**: A single append-only log gives consistent feeds and a clear audit trail. Comments have
different editing rules and rendering, so they remain their own table.

**Alternatives considered**:
- **Derive activity from row timestamps**: rejected; edits and deletes would lose the story.
- **Event-source the entire expense**: rejected; overkill for the MVP.
- **One table for comments and events**: rejected; comments have authors and delete rules that events
  do not.

## 11. Currency and dates

**Decision**: The MVP supports PHP only. Amounts are integer centavos; `currency_code` is stored on
expenses and settlements for forward compatibility. Business dates use `Asia/Manila`; timestamps are
`timestamptz`. The UI formats amounts with `Intl.NumberFormat('en-PH', { currency: 'PHP' })`.

**Rationale**: One currency keeps balances unambiguous and removes exchange-rate snapshots from the
MVP. The stored code prevents a schema rewrite when multi-currency is added.

**Alternatives considered**:
- **Multi-currency now**: rejected; it requires FX snapshots, per-currency balances, and conversion
  policy.
- **Store amounts as decimals**: rejected; integer minor units are exact.
- **UTC dates only**: rejected; a Manila dinner on Dec 31 should not appear on Jan 1.

## 12. Frontend architecture and testing

**Decision**: A React 19 + Vite SPA with React Router 7 and TanStack Query 5. Domain logic for preview
lives in `src/domain`; the server remains authoritative. Zod validates forms and RPC payloads. Custom
CSS tokens carry the BayadPo visual system; Radix primitives provide accessible dialogs, sheets,
dropdowns, tabs, and toasts without imposing a generic component look. Dashboard, group, friend, and
expense queries use a 2-second refetch policy so other participants see changes within SC-003 without
a manual refresh; Supabase Realtime remains a later upgrade. Vitest tests the money engine and
components; pgTAP tests the database; Playwright runs two-user flows.

**Rationale**: The app is a logged-in dashboard, so server-side rendering is not needed. Vite keeps the
build simple. A pure money module is fast to test and can be compared against SQL golden vectors.
Radix handles focus trapping, keyboard behavior, and ARIA that are expensive to rebuild correctly.

**Alternatives considered**:
- **Next.js**: rejected for MVP; SSR adds complexity without a public content or SEO requirement.
- **Tailwind or shadcn/ui**: rejected for the first build; the custom token system keeps the visual
  identity distinct and avoids restyling a generic kit. Tailwind can be added later if velocity demands
  it.
- **Client-side calculations as the source of truth**: rejected by the constitution.
- **Supabase Realtime in the MVP**: deferred; a 2-second refetch is enough for friends-and-family scale
  and avoids a second live-update subsystem. Realtime can replace it without changing the screen code.
- **Only E2E tests**: rejected; money edge cases need fast unit and SQL coverage.

## 13. Clean-room research

**Decision**: Use REA only against a consenting user's own Splitwise account with synthetic test data.
Capture screenshots, accessibility text, network shapes, and route inventory. Do not copy assets, code,
CSS, copy, or exact layouts. Do not call Splitwise's API. Keep captured evidence and personal data out of
the repository. The executable Phase 0 gate is [research-plan.md](./research-plan.md); complete R1-R6
before implementation and validate the wiki-style editing assumption.

**Rationale**: Understanding generic workflows is useful; copying proprietary expression is not. A
clean-room approach keeps BayadPo an original product and reduces legal and security risk.

**Alternatives considered**:
- **Use Splitwise's API as the backend**: rejected; the product would be an integration, not an
  original app, and the API terms restrict competing use.
- **Pixel-perfect clone**: rejected; it copies trade dress and undermines the original identity.
- **No research**: rejected; the workflows and edge cases are valuable to understand.

## 14. Supabase project separation

**Decision**: BayadPo uses its own local Supabase instance during development and a new cloud project
for deployment. It never applies migrations to Salo's project. The existing Supabase MCP registration
points at Salo and MUST NOT be used for BayadPo migrations until it is reconfigured for the BayadPo
project.

**Rationale**: Sharing a database would mix auth users, RLS helpers, and migration histories. Local
development is free and reproducible.

**Alternatives considered**:
- **Same project, separate schema**: rejected; auth and migration state would still be shared, and
  PostgREST schema exposure adds configuration risk.
- **Salo project branch**: rejected; branches are still tied to the same project and can incur cost.
