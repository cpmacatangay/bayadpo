# BayadPo Constitution

**Version**: 1.2.0 | **Ratified**: 2026-11-30 | **Last Amended**: 2026-11-30

**Amendment 1.1.0**: Email/password is the required first-release sign-in method. Google OAuth is
deferred until client credentials are available and MUST remain addable without changing profile
identity.

**Amendment 1.2.0**: The non-disclosure rule applies to group, expense, settlement, comment, and
activity records. A signed-in member may be told that an email has no BayadPo account when adding a
friend or group member; invitee emails are not readable through table access.

BayadPo is an original, group-first expense splitter. It records who paid, who owes, and who has
settled up. It is inspired by the workflows people expect from a shared-expense app, but it uses its
own name, identity, interface, and code.

## Core Principles

### I. Money Correctness Is Non-Negotiable

All monetary values MUST be stored and computed as integer minor units (centavos for PHP) in
`bigint`. Floating-point arithmetic MUST NOT be used for money. Every saved expense MUST satisfy:

- `sum(paid_share_minor) = cost_minor`
- `sum(owed_share_minor) = cost_minor`
- each amount is a non-negative integer

Equal, percentage, and share splits MUST allocate remainders deterministically. Percentages MUST be
stored as integer basis points (0-10000), not decimal fractions. Shares MUST be stored as positive
integer weights. Exact splits MUST reject payloads that do not sum to the cost.

The money engine MUST exist as a pure, independently testable module and as a server-side
implementation. Both MUST pass the same golden vectors. A change that can alter any amount MUST include
a test proving the ledger still balances.

**Rationale**: A shared ledger loses trust the first time a centavo disappears. The arithmetic must be
reproducible by every participant.

### II. Group Privacy and Explicit Access

A group's name, membership, expenses, balances, settlements, and activity MUST be readable only by its
active members. A non-group expense MUST be readable only by its participants. A friend balance MUST
be readable only by the two people in that friendship. Group balances are visible to group members;
balances between two people outside a shared group are pairwise.

Access MUST be enforced on the server. Hiding a link or button is not access control. A denied request
for a group, expense, settlement, comment, or activity record MUST NOT reveal whether that record
exists. A signed-in member adding a friend or group member by email MAY be told that no account uses
that email; pending friend invites are out of scope for the MVP. There MUST be no public directory,
global search across strangers, or public profile page.

Email addresses MUST NOT be shown to other participants except where the viewer is already a friend.
Invitee emails MUST NOT be readable by group members through table access. Invite tokens MUST be
unguessable, stored hashed, expire, and be revocable.

**Rationale**: Shared expenses are sensitive. The group is the sharing boundary, and the server is
the only trustworthy boundary.

### III. Immediate, Auditable Changes

Saving an expense MUST make it live immediately. There MUST be no draft, finalize, lock, or approval
step. A save based on an older version MUST be rejected with a stale-version error.

Every material change MUST leave a history entry visible to people who can see the expense: creation,
edits, deletion, payments, and comments. Deletion MUST be soft; balances and lists MUST exclude
deleted records, while history remains readable to authorized viewers where the product exposes it.

Settlements MUST be reversible. An edit or deletion after a settlement MUST recalculate balances and
MUST NOT silently delete the settlement. If a correction flips a balance, the new direction MUST be
shown.

**Rationale**: People correct mistakes at the table. The history is how a group resolves “didn't I
already pay that?”

### IV. One Responsive Web App

BayadPo MUST ship as one responsive web application. It MUST work at 360px through 1440px without
horizontal overflow, with 44-point targets, visible focus, accessible names, and reduced-motion
support. No primary action may depend on hover.

The app SHOULD be installable as a PWA, but a native Android or iOS app, a store listing, and a
Trusted Web Activity are out of scope for the MVP.

**Rationale**: Most expenses are recorded on a phone at the table. One codebase and one visual world
keep the surface small.

### V. Split Clarity

An expense MUST record a description, a date, a positive cost, at least two participants, one or more
payers, and a split method. Supported methods are:

- **Equally**: the cost is divided as evenly as possible; the remainder is assigned deterministically.
- **Exact amounts**: each participant's owed amount is entered and MUST sum to the cost.
- **Percentages**: each participant's basis points are entered and MUST sum to 10000.
- **Shares**: each participant's positive integer weight is entered.

The composer MUST show a live preview of paid, owed, and net amounts before saving. The server MUST
recompute and persist the authoritative values; the client preview is never trusted.

The MVP MUST use PHP as its only currency and `Asia/Manila` as its business date zone. The schema MUST
carry a currency code so multi-currency can be added later without rewriting the ledger. Itemized
receipt lines, taxes, discounts, and service charges are out of scope.

**Rationale**: Four understandable split modes cover the common cases. More modes create more ways
for two people to disagree about the same bill.

### VI. Settle Up Records, Never Moves Money

A settlement is an informal record that one person paid another in cash or through an external
service. BayadPo MUST NOT initiate, hold, or transmit money. It MUST NOT require a recipient
confirmation. Either party MUST be able to record a settlement and either party MUST be able to undo a
mistaken one.

A settlement MAY be recorded inside a group or directly between friends. Recording a settlement MUST
update the affected balances immediately and appear in activity.

**Rationale**: The product is a ledger, not a payment processor. Recording is the job.

### VII. Original Identity and Clean-Room Work

BayadPo MUST use its own name, wordmark, palette, illustrations, copy, and layout. It MUST NOT copy
Splitwise's logo, illustrations, screenshots, CSS, source code, or trade dress. It MUST NOT call
Splitwise's API or use Splitwise's API materials as an implementation blueprint.

Research MAY observe a consenting user's own Splitwise account with synthetic data to understand
generic workflows and information architecture. Research MUST NOT bypass authentication, captchas,
rate limits, or other protections. Captured values MUST be treated as sensitive and MUST NOT be
committed.

**Rationale**: Functional ideas are fair to learn from; proprietary expression and branding are not.
A clean-room implementation keeps the project honest.

### VIII. Free-Tier, Zero Recurring Cost

The MVP MUST run on free tiers: Supabase's free tier for Postgres/Auth and a free static host. It MUST
NOT require a paid email provider, paid OCR, paid analytics, or a paid subscription. Any new recurring
cost MUST be explicitly approved by the project owner before adoption.

**Rationale**: A friends-and-family ledger should not create a subscription.

### IX. Simplicity and the MVP Boundary

The MVP includes auth, friends, groups, four split modes, balances, settle up, activity, and comments.
Receipts, recurring expenses, multi-currency, search, exports, notifications, payment integrations, and
native apps are deferred. A deferred feature MUST NOT return without an explicit product decision that
names what will be removed or delayed in exchange.

New scope MUST be justified by a user problem observed in real use, not by feature parity alone.

**Rationale**: Splitwise is a mature product; a faithful clone is not a first release. The core loop
must be excellent before the edges are added.

### X. Testable by Default

Every money rule, permission rule, and balance calculation MUST have automated tests. The definition
of done for a money-related change includes:

- unit tests for the split and balance engine
- SQL tests for invariants, RLS, and RPC permissions
- an end-to-end test for the affected user flow
- a balance proof showing every expense sums exactly

Loading, empty, error, offline, and stale-version states MUST be explicit. Accessibility and responsive
checks are part of done, not a later polish phase.

**Rationale**: A ledger that is not testable is not trustworthy. Automation is cheaper than
reconstructing a disputed balance by hand.

## Security, Privacy & Data Constraints

- Authentication MUST use Supabase Auth with email/password in the first build. Google OAuth MAY be
  added later once client credentials exist, without changing the profile model. A profile is created
  on first sign-in. No custom SMTP, sending domain, or invite email is required.
- The service-role key MUST NOT ship in the browser. Privileged operations MUST run in the database or
  a server-side function.
- All tables MUST use Row Level Security. All mutations and composite reads MUST go through
  security-definer RPCs that re-check `auth.uid()` and the relationship.
- Group invite links MUST expire after 7 days and MUST be revocable by rotating the token. The raw
  token MUST be returned once and stored only as a hash.
- A group member with a non-zero balance MUST NOT be removed until the balance is settled or the
  remaining members explicitly accept the removal. The MVP MUST block the removal.
- Account deletion MUST be blocked while the person owes or is owed any amount.
- The MVP MUST NOT collect receipts, run OCR, or send financial data to a third-party AI service.
- The MVP MUST NOT include third-party analytics, ad software, or tracking pixels.
- Captured Splitwise evidence MUST stay out of the repository. Research notes may describe shapes and
  workflows but MUST NOT contain credentials, cookies, tokens, personal data, or copied assets.

## Development Workflow & Quality Gates

- Development MUST follow the Spec Kit stages: constitution, specify, clarify, plan, tasks, implement,
  converge. No implementation work may start before the feature spec and plan are approved.
- The database is the authority for money, access, and history. The client may preview and cache but
  MUST NOT persist authoritative shares.
- Migrations MUST be forward-only and tested against a local Supabase instance. BayadPo MUST use its own
  Supabase project; it MUST NOT apply migrations to the Salo project.
- Money tests MUST include equal, exact, percentage, and share splits; one-cent remainders; zero-weight
  rejection; rounding order; multiple payers; settlements; edits; deletion; and direction reversal.
- Access tests MUST cover group members, non-members, friends, non-friends, non-group participants,
  removed members, invite expiry, and denial without existence leakage.
- End-to-end tests MUST cover: create group, invite second user, add an expense, see matching balances,
  settle up, edit, delete, and activity.
- Primary screens MUST be checked at 360px, 390px, 412px, 430px, and 1440px.
- Code review MUST verify compliance with this constitution. Unjustified complexity MUST be removed or
  documented in the plan's Complexity Tracking table.

## Governance

This constitution supersedes ad hoc practices for BayadPo. Amendments require a written proposal, a
review of affected specs and plans, and explicit approval from the project owner. Versioning follows
semantic rules: MAJOR for incompatible governance or principle changes, MINOR for new principles or
materially expanded guidance, and PATCH for clarifications. Every amendment MUST update the version,
ratification date, and last-amended date. Compliance is reviewed at each Spec Kit stage and before every
release.
