# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Friends, couples, and families who share everyday costs — a Baguio trip, a dinner, groceries, rent, a gift — and need one honest place to see who paid, who owes, and what to settle next. They open BayadPo on a phone at the table or on a laptop after the trip. The most frequent job is glancing at the current tab; the next is recording an expense or marking a payment as settled.

## Product Purpose

BayadPo is a group-first shared expense ledger. It turns a pile of receipts and "I'll pay you later" into a clear, editable record of expenses, shares, balances, and settlements. Success means two people can look at the same screen and agree on the next payment without re-adding anything by hand.

## Positioning

BayadPo is built around the group tab, not the individual budget: every expense belongs to a group or a direct friendship, every balance can be traced back to the people and expenses that made it, and any active member can correct the shared record. It handles the awkward middle of shared money — multiple payers, unequal splits, partial settlements, and edits after the fact — while never moving money itself. It is a Philippine-first product: Philippine pesos, integer centavos, `Asia/Manila`, and plain English with light Filipino flavor.

## Operating Context

- Used in the moment: at a restaurant, in a rental, on a trip, or while reviewing a group chat.
- Groups are typically 2–20 people; expenses have 2–20 participants.
- Amounts are recorded in integer centavos and displayed in PHP with two decimals.
- People may record a payment they made outside BayadPo (cash, bank transfer, e-wallet). BayadPo records the payment; it does not move funds.
- Shared records are wiki-style: active group members may edit a group expense. This is a deliberate product rule, not an oversight.
- Local development uses seeded demo accounts and a `Baguio Trip` group. Demo data is not production evidence.

## Capabilities and Constraints

- Production sign-in is Google-only. Email/password stays enabled in local Supabase for the demo
  accounts and E2E tests; the UI hides the email form when the provider is disabled. Google is
  enabled once provider credentials exist in Supabase. Apple sign-in is deferred until there is a
  native iOS need or proven demand.
- Core MVP: friends, groups, invite links, expenses with equal/exact/percentage/share splits, multiple payers, bulk expense deletion, balances, settle up, activity, and comments.
- Payment QR: each account can upload one private QR image in Settings. It is shown to a payer in the settle sheet and is never used to move money.
- Invite links expire after 7 days. Only active members can read a group. Accepting an invite adds
  the person to the group and makes them friends with the link's creator. Account-lookup errors must
  not expose group, expense, settlement, comment, or activity data.
- Account closure requires every pairwise balance to be zero, anonymizes the profile to “Former member”, scrubs identifying activity summaries, removes active memberships and friendships, and deletes the auth identity. Financial rows stay for counterpart balances. The public `/privacy` page states the retention rule.
- Amounts are PHP only in the MVP. No multi-currency conversion. No money movement, card storage, or payment rails.
- Expense edits use optimistic concurrency. Deleting an expense is a soft delete. Settlements can be undone.
- The database is Supabase Postgres with RLS and security-definer RPCs. The browser only receives the anon key; the service-role key stays local to seeding.
- Accessibility target: WCAG 2.2 AA for text and controls, 44px minimum targets, keyboard-complete flows, visible focus, reduced-motion support.
- Open decisions: Google OAuth credentials for staging/production; Apple sign-in; final legal review
  of the privacy and retention copy.

## Brand Commitments

- Name: **BayadPo**, from the everyday “Bayad po” (“here is my payment”). Always written with a capital B and P.
- Voice: plain English with light Filipino flavor. Warm, direct, never cutesy, never a bank. Use “bayad” sparingly and only where it lands naturally.
- Original identity only. No Splitwise API, code, assets, trade dress, green circle, or copied screen.
- Mark: a split coin/receipt idea in BayadPo's own palette. No peso-sign cliché.
- The product never claims to move money. Say “records a payment” or “marks it settled”.

## Evidence on Hand

- Working spec and contracts: `specs/001-bayadpo-core/`.
- Seeded local data: `Baguio Trip` with six expenses across all four split methods, two settlements, a comment, and activity.
- Demo accounts: `ada@bayadpo.test`, `ben@bayadpo.test`, `cy@bayadpo.test`; password `BayadPo123!` (local only).
- 191 passing pgTAP database tests covering money vectors, invariants, access, and dashboard totals.
- REA parity notes from observed Splitwise surfaces: `docs/rea/parity-notes.md`.
- Absent and must not be invented: production customers, testimonials, press, benchmarks, real payment volume, or a security certification.

## Product Principles

1. **Answer the next payment.** Every home screen says who owes whom and what to settle next before it explains anything else.
2. **The shared record is editable and attributable.** Corrections are normal; the history says who changed what.
3. **Quiet money, clear direction.** Amounts are exact, tabular, and signed in words. Colour never carries the only meaning.
4. **No fake money movement.** BayadPo records what happened elsewhere; it never implies it can pay, transfer, or hold funds.
5. **Philippine-first, not Philippines-only.** PHP, Manila time, and local warmth are defaults, not a theme park.

## Accessibility & Inclusion

- WCAG 2.2 AA contrast and focus. 44px minimum interactive targets.
- Every amount has a visible currency symbol and an accessible spoken label.
- Debt direction is always stated in text (“Ben owes you”), never colour alone.
- Reduced motion removes travel and scale; opacity feedback may remain.
- Phone use is the primary context: one-handed bottom navigation, no hover-only actions, safe-area padding.
