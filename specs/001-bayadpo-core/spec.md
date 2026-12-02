# Feature Specification: BayadPo Core MVP

**Feature Branch**: `001-bayadpo-core`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Recreate the core Splitwise expense-splitting workflows as an original app called BayadPo: friends, groups, expenses with equal, exact, percentage, and share splits, running balances, settle up, activity, and comments. Use a new React + Vite + Supabase project. Start with a core MVP and defer receipts, recurring expenses, multi-currency, search, notifications, and payment integrations."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Record a group expense and see who owes whom (Priority: P1)

A person creates a group for a trip, adds two friends, records a dinner paid by one person, and
immediately sees each member's balance.

**Why this priority**: Recording an expense and seeing the resulting debt is the product. Without this
loop there is no reason to use BayadPo.

**Independent Test**: Create a group with three people, add a ₱100 expense paid by one person and split
equally, then verify each member's balance and the group's expense list.

**Acceptance Scenarios**:

1. **Given** a signed-in person with two friends, **When** they create a group and add both friends,
   **Then** all three appear as active members.
2. **Given** an active group, **When** a member records a ₱100 expense paid by themselves and split
   equally among three people, **Then** the three owed shares are ₱33.34, ₱33.33, and ₱33.33 in a
   deterministic order, and the payer is owed the sum of the other two shares.
3. **Given** the same expense, **When** any member opens the group, **Then** they see the expense, the
   payer, each participant's share, and the resulting balances.
4. **Given** the expense is saved, **When** a member opens their dashboard, **Then** the group appears
   with that member's net balance.
5. **Given** a missing description, a cost of zero, fewer than two participants, or a payer who is not
   a participant, **When** the member tries to save, **Then** the save is blocked and the specific
   problem is named.

---

### User Story 2 - Split an expense unequally (Priority: P1)

A person records a bill that was not shared evenly, using exact amounts, percentages, or shares, and
sees the result before saving.

**Why this priority**: Equal splits alone cannot represent rent, a couple's shared costs, or a meal
where one person had more.

**Independent Test**: Record a ₱100 expense with three participants using 50%, 30%, and 20%, then verify
the owed amounts are ₱50, ₱30, and ₱20 and the total is exactly ₱100.

**Acceptance Scenarios**:

1. **Given** the expense composer, **When** the person chooses **Exact amounts**, **Then** each
   participant has an editable owed amount and the total must equal the cost before saving.
2. **Given** the composer, **When** the person chooses **Percentages**, **Then** each participant has
   an editable percentage and the total must equal 100% before saving.
3. **Given** the composer, **When** the person chooses **Shares**, **Then** each participant has a
   positive integer weight and the owed amount is proportional to the weight.
4. **Given** any split method, **When** the person edits a value, **Then** the preview updates paid,
   owed, and net amounts without saving.
5. **Given** an exact split that sums to ₱99.99 for a ₱100 cost, **When** the person tries to save,
   **Then** the save is blocked and the ₱0.01 difference is named.
6. **Given** a percentage split that sums to 99.99%, **When** the person tries to save, **Then** the
   save is blocked and the remaining 0.01% is named.
7. **Given** three equal participants and a ₱100 cost, **When** the split is computed, **Then** the
   amounts are ₱33.34, ₱33.33, and ₱33.33, and the remainder assignment is deterministic and visible.

---

### User Story 3 - See balances and settle up (Priority: P1)

A member opens a group, sees who owes whom, records that a debt was paid in cash, and watches the
balance clear.

**Why this priority**: The ledger is only useful if a debt can be closed and everyone can see that it
was closed.

**Independent Test**: Record an expense that leaves one member owing another, record a settlement for
the full amount, and verify the active balance becomes zero and the settlement appears in activity.

**Acceptance Scenarios**:

1. **Given** shared expenses, **When** a member opens the dashboard, **Then** they see the total they
   owe, the total owed to them, and their net position.
2. **Given** a group with more than two members, **When** the member opens the group balances,
   **Then** they see every member's net position and the pairwise debts.
3. **Given** a group with **Simplify debts** enabled, **When** balances are shown, **Then** the
   simplified debts use no more transfers than the original debts and settle every member to zero.
4. **Given** an active debt, **When** either party records a settlement for the outstanding amount,
   **Then** the balance updates immediately, the settlement appears in activity, and neither party
   needs to confirm it.
5. **Given** a recorded settlement, **When** either party undoes it, **Then** the balance is restored
   and the undo remains visible in history.
6. **Given** a settlement amount greater than the outstanding balance in that context, **When** the
   person tries to save, **Then** the save is blocked and the maximum amount is named.
7. **Given** a later expense between the same two people, **When** it is saved, **Then** a new active
   balance appears alongside the earlier settlement history.

---

### User Story 4 - Add friends, create a group, and invite someone (Priority: P2)

A person adds existing friends, creates a group, and shares a link so a new person can join.

**Why this priority**: A group is only useful when the right people can get into it, including someone
who has not signed up yet.

**Independent Test**: Create a group, generate an invite link, open it in a second signed-in session,
join the group, and verify the new member can see the group and its expenses.

**Acceptance Scenarios**:

1. **Given** a signed-in person, **When** they add a friend by the email of an existing account,
   **Then** the friend appears in their friend list with a zero balance.
2. **Given** an email that is already a friend, **When** they add it again, **Then** the duplicate is
   rejected without changing the list.
3. **Given** a group, **When** a member creates an invite link, **Then** the link is copyable, expires
   after 7 days, and can be revoked by creating a new link.
4. **Given** a valid invite link, **When** a signed-in person opens it, **Then** they join the group
   once, see the group, and appear in the member list.
5. **Given** an expired or revoked invite link, **When** someone opens it, **Then** the join is
   refused with a clear message and no membership is created.
6. **Given** a group member with a non-zero balance, **When** another member tries to remove them,
   **Then** the removal is blocked and the outstanding amount is named.
7. **Given** a group member with a zero balance, **When** the group owner removes them, **Then** they
   lose access to new group activity while their historical expenses remain intact.

---

### User Story 5 - Review activity and discuss an expense (Priority: P2)

A member checks what changed in the group, opens an expense, and leaves a comment for the others.

**Why this priority**: Shared expenses generate questions. Activity and comments reduce the need to
reconstruct the story in a group chat.

**Independent Test**: Edit an expense, add a comment, and verify both appear in the expense history and
the group activity feed in the right order.

**Acceptance Scenarios**:

1. **Given** a group with recent changes, **When** a member opens the dashboard, **Then** they see the
   five most recent activity events across their groups and expenses.
2. **Given** a group, **When** a member opens its activity, **Then** they see creations, edits,
   deletions, settlements, and comments for that group.
3. **Given** an expense, **When** a participant opens it, **Then** they see its full change history.
4. **Given** an expense, **When** a participant adds a comment, **Then** every participant can read it
   and the author can delete it.
5. **Given** a person who is not a participant, **When** they request the expense or its comments,
   **Then** access is denied without revealing that the expense exists.

---

### User Story 6 - Manage profile and group preferences (Priority: P3)

A person updates their display name, reviews their default currency, and controls whether a group
simplifies debts by default.

**Why this priority**: These settings improve the experience but do not block the core ledger.

**Independent Test**: Change the display name, toggle a group's simplify setting, and verify both
persist and affect what other members see.

**Acceptance Scenarios**:

1. **Given** a signed-in person, **When** they change their display name, **Then** the new name appears
   wherever they are shown to people who can already see them.
2. **Given** a group owner, **When** they toggle **Simplify debts**, **Then** the group's balance view
   changes for every member and the setting persists.
3. **Given** a person with a non-zero balance, **When** they try to delete their account, **Then** the
   deletion is blocked and the outstanding amount is named.
4. **Given** a person with a zero balance, **When** they delete their account, **Then** they are signed
   out and their identity is no longer shown as an active participant.

### Edge Cases

- A cost that does not divide evenly: the remainder MUST be assigned deterministically and the UI MUST
  show the resulting amounts before save.
- A percentage split whose basis points do not sum to 10000, or a share split with a zero weight.
- A payer who is not a participant, a participant listed twice, or fewer than two participants.
- A group member who leaves or is removed while historical expenses still reference them.
- A group owner with other active members who tries to close their account: the closure MUST be
  blocked until the group is archived or the other members are removed.
- An expense edited or deleted after a settlement: the settlement MUST remain and the balance MUST
  recalculate, including a possible direction flip.
- A stale edit from a second device: the save MUST be rejected and the latest version shown.
- A duplicate save caused by a double tap or retry: it MUST NOT create two expenses.
- A group with 20 participants and a large number of expenses: the balance view MUST remain usable.
- A person who is a friend but not a group member: they MUST NOT see group expenses.
- A person who shares a group but is not a friend: they MUST see group data but MUST NOT see a
  pairwise friend balance outside that group.
- An archived group: it MUST disappear from active lists but its authorized history MUST remain
  readable.
- Offline or failed writes: the app MUST NOT show a successful save; it MUST offer a retry and MUST NOT
  create a partial expense.

## Requirements *(mandatory)*

### Functional Requirements

**Identity and access**

- **FR-001**: The system MUST allow a person to create an account and sign in with Google. Email/password
  is local-only for demo data and E2E tests; the profile model is shared by both. The production
  Supabase project disables the email provider.
- **FR-002**: The system MUST create a profile on first sign-in with a display name, a default currency
  of PHP, and a locale of en-PH.
- **FR-003**: The system MUST allow a person to sign out.
- **FR-004**: The system MUST block account deletion while the person owes or is owed any amount, or
  while they own an active group with other members.
- **FR-005**: The system MUST deny reads and writes of group, expense, settlement, comment, and
  activity records outside the viewer's relationships without revealing whether those records exist.
  Adding a friend or group member by email is a separate signed-in lookup and MAY report that no
  BayadPo account uses that email.

**Friends**

- **FR-006**: The system MUST allow a person to add an existing account as a friend by email.
- **FR-007**: The system MUST reject adding oneself, adding a duplicate friend, and adding an email
  that cannot be added. The error MUST NOT expose group, expense, settlement, comment, or activity
  data.
- **FR-008**: The system MUST list friends with the pairwise net balance.
- **FR-009**: The system MUST show a friend's shared groups, non-group expenses, and activity that the
  viewer is allowed to see.
- **FR-010**: The system MUST NOT show another person's email address unless the viewer is already a
  friend.
- **FR-011**: The system MUST block removing a friend while their pairwise net balance is non-zero.

**Groups**

- **FR-012**: The system MUST allow a signed-in person to create a group with a name, a group type
  (`home`, `trip`, `couple`, or `other`), and a simplify-debts default.
- **FR-013**: The creator MUST become an active member of the group.
- **FR-014**: The system MUST allow an active member to add an existing account to the group by email.
- **FR-015**: The system MUST allow an active member to create a copyable invite link that expires
  after 7 days and can be revoked by rotation.
- **FR-016**: The system MUST allow a signed-in person with a valid invite to join the group once.
- **FR-017**: The system MUST block adding a duplicate member, joining twice, and using an expired or
  revoked invite.
- **FR-018**: The system MUST block removing a member whose balance in the group is non-zero.
- **FR-019**: Group members MUST be able to see the group name, members, expenses, balances,
  settlements, and activity.
- **FR-020**: The group owner MUST be able to rename the group, change its type, change the
  simplify-debts default, and archive it.
- **FR-021**: An archived group MUST disappear from active lists while its authorized history remains
  readable.
- **FR-022**: A group MUST have at most 20 active members in the MVP.

**Expenses**

- **FR-023**: The system MUST allow an active member to create an expense in a group, or a person to
  create an expense with friends outside a group.
- **FR-024**: An expense MUST record a description, a date, a positive cost, a currency of PHP, an
  optional category, and optional notes.
- **FR-025**: An expense MUST have at least two and at most 20 participants.
- **FR-026**: An expense MUST have one or more payers, and the paid shares MUST sum exactly to the
  cost.
- **FR-027**: The system MUST support exactly four split methods: equally, exact amounts, percentages,
  and shares.
- **FR-028**: For an equal split, the system MUST divide the cost as evenly as possible and assign the
  remainder deterministically.
- **FR-029**: For an exact split, the system MUST require the owed amounts to sum exactly to the cost.
- **FR-030**: For a percentage split, the system MUST store integer basis points, require them to sum
  to 10000, and allocate the cost proportionally with a deterministic remainder.
- **FR-031**: For a share split, the system MUST require positive integer weights and allocate the cost
  proportionally with a deterministic remainder.
- **FR-032**: The composer MUST show a live preview of paid, owed, and net amounts before saving.
- **FR-033**: The server MUST recompute and persist the authoritative paid and owed shares; a client
  preview MUST NOT be trusted.
- **FR-034**: A group expense MUST include only active group members; a non-group expense MUST include
  only friends of the creator.
- **FR-035**: A saved expense MUST be visible to every participant within 2 seconds without a manual
  refresh.
- **FR-036**: A person MUST be able to edit an expense they are allowed to edit, and a stale edit MUST
  be rejected with the current version.
- **FR-037**: Group expenses MUST follow wiki-style editing: any active member may edit or delete them.
  Non-group expenses MUST be editable by the creator or a payer.
- **FR-038**: Deleting an expense MUST be a soft delete; it MUST disappear from lists and balances while
  a deletion event remains in activity.
- **FR-039**: A duplicate save caused by a retry or double tap MUST NOT create a second expense.
- **FR-040**: Every edit and deletion MUST record an activity event with the actor, time, and a summary
  of what changed.

**Balances and settlements**

- **FR-041**: The dashboard MUST show the viewer's total owed, total owed to them, and net position.
- **FR-042**: A group balance view MUST show each member's net position and the pairwise debts.
- **FR-043**: The system MUST compute original pairwise debts from the paid and owed shares of every
  non-deleted expense.
- **FR-044**: When a group has **Simplify debts** enabled, the system MUST show a simplified set of
  transfers that settles every member to zero and uses no more transfers than the original debts.
- **FR-045**: A friend balance MUST aggregate group and non-group activity between the two people,
  adjusted by settlements.
- **FR-046**: The system MUST allow either party to record a settlement with a date, amount, optional
  note, and an optional group context.
- **FR-047**: A settlement amount MUST be greater than zero and MUST NOT exceed the outstanding balance
  in the selected context: one group, or the direct non-group balance between two friends.
- **FR-048**: Recording a settlement MUST update the affected balances immediately and add an activity
  event.
- **FR-049**: Either party MUST be able to undo a settlement; the undo MUST restore the balance and
  remain in history.
- **FR-050**: The system MUST NOT initiate, hold, or transmit money.

**Activity and comments**

- **FR-051**: The dashboard MUST show the five most recent activity events visible to the viewer.
- **FR-052**: A group MUST have an activity view containing its creations, membership changes, expense
  changes, settlements, and comments.
- **FR-053**: An expense MUST show its full change history to its participants.
- **FR-054**: A participant MUST be able to add a comment to an expense and delete their own comment.
- **FR-055**: Activity and comments MUST respect the same access rules as the underlying group or
  expense.

**Experience and quality**

- **FR-056**: The app MUST be usable at 360px through 1440px without horizontal overflow.
- **FR-057**: Primary controls MUST have 44-point targets, visible focus, accessible names, and
  reduced-motion support.
- **FR-058**: The app MUST show explicit loading, empty, error, offline, and stale-version states.
- **FR-059**: The app MUST NOT offer currency conversion, receipts, recurring expenses, search,
  exports, notifications, payment integrations, or native apps in the MVP.
- **FR-060**: The app MUST use an original BayadPo identity and MUST NOT use Splitwise's name, logo,
  assets, copy, or trade dress.

### Key Entities *(include if feature involves data)*

- **Profile**: A person's identity in BayadPo. Key attributes: display name, default currency, locale,
  avatar. Relationships: owns friendships, group memberships, expenses, settlements, comments.
- **Friendship**: A mutual relationship between two profiles. Key attributes: the two people, creation
  time. Used for non-group expenses and friend balances.
- **Group**: A shared space for expenses. Key attributes: name, type, simplify-debts default, owner,
  archived state. Relationships: members, invites, expenses, settlements, activity.
- **Group membership**: A profile's active or historical membership in a group. Key attributes:
  joined time, left time, added by.
- **Group invite**: A time-limited token that grants one person membership in a group. Key attributes:
  token hash, optional email, expiry, accepted time.
- **Expense**: A shared cost. Key attributes: description, date, cost, currency, category, notes, split
  method, creator, version, deleted state. Relationships: participants, comments, activity.
- **Expense participant**: A profile's paid and owed shares in one expense. Key attributes: paid share,
  owed share, split input.
- **Settlement**: A recorded transfer between two people. Key attributes: from, to, amount, date, note,
  optional group, deleted state.
- **Comment**: A message on an expense. Key attributes: author, body, time, deleted state.
- **Activity event**: An append-only record of a change. Key attributes: actor, type, group, expense,
  settlement, summary, time.
- **Category**: A static classification for an expense. Key attributes: name, icon, sort order.
- **Currency**: A supported currency. The MVP uses PHP only, but the model carries a currency code.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A first-time user can create a group, add two friends, record a three-person expense, and
  see matching balances in under 4 minutes without help.
- **SC-002**: 100% of saved expenses satisfy `sum(paid) = cost` and `sum(owed) = cost`, including
  one-cent remainder cases.
- **SC-003**: A newly saved expense is reflected in the balances of every participant within 2 seconds
  on a typical 4G connection.
- **SC-004**: 95% of dashboard and group balance views render in under 2 seconds on a typical 4G
  connection.
- **SC-005**: Every unauthorized read attempt in the access test suite is denied, with zero cross-group
  or non-participant data leaks.
- **SC-006**: 90% of first-time testers complete the group-expense loop without asking for help.
- **SC-007**: Every primary screen is usable at 360px and 1440px with no horizontal scrolling or
  clipped primary actions.
- **SC-008**: A settlement can be recorded or undone in under 20 seconds from the group balance view.
- **SC-009**: A simplified debt view settles every member to zero and never uses more transfers than
  the original debt view for the same group.

## Assumptions

- The MVP is a responsive web app; native Android and iOS apps are out of scope.
- The default and only MVP currency is PHP (₱), with amounts stored in integer centavos. The schema
  carries a currency code so multi-currency can be added later.
- The business date zone is `Asia/Manila`. The interface language is English with optional Filipino
  copy.
- Authentication uses email/password in the first build. Google sign-in is deferred until OAuth client
  credentials are available; the profile model is provider-agnostic. Email delivery is limited to the
  authentication provider's built-in account messages; group invites are copyable links, not sent
  emails.
- Friends must already have a BayadPo account. A person without an account joins through a group invite
  link.
- Any active group member may edit or delete a group expense, matching the wiki-style behavior people
  expect from shared ledgers. Non-group expenses are editable by the creator or a payer.
- Group balances are visible to all active group members. Friend balances are visible only to the pair.
- A settlement records an external payment; BayadPo does not move money.
- Receipts, itemized lines, recurring expenses, multi-currency, search, exports, notifications, and
  payment integrations are deferred.
- A group has at most 20 active members, and an expense has at most 20 participants.
- Research against the real Splitwise app is limited to a consenting user's own account with synthetic
  data. No Splitwise API, code, assets, or branding is used. The executable Phase 0 gate is
  `research-plan.md` R1-R6. On 2026-11-30 the project owner explicitly accepted wiki-style group
  editing: any active group member may edit or delete a group expense, with every change attributed in
  activity.
- BayadPo uses its own backend project and does not share Salo's database.
