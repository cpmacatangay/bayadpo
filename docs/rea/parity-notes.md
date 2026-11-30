# Splitwise Parity Notes

**Date**: 2026-11-30
**Scope**: One authenticated owner account, one synthetic `REA Test` group
**Evidence**: `docs/rea/capture-index.md`

These notes compare observed Splitwise behavior with the BayadPo Core MVP. They are workflows and
behaviors only; no Splitwise code, CSS, illustrations, copy, or trade dress is reused.

## Confirmed behavior

### Group page

- Shows a group header with name and member count.
- Shows a **Group balances** summary for the owner and each member, using "gets back" and "owes".
- Has an "Add an expense" primary action and a "Settle up" action.
- Shows a "View printable summary" link.
- Shows a hide-settled-accounts toggle.
- Lists recent expenses with description, amount, payer, and the owner's "you paid / you lent" line.
- Clicking an expense expands an inline detail with paid/owed rows, a chart link, comments, and
  "Edit expense".

### Expense detail

- `sisig` ₱500.00: owner paid ₱500.00 and owes ₱250.00; Sasuke owes ₱75.00, Sakura owes ₱75.00, and
  Naruto owes ₱100.00.
- The paid/owed rows sum exactly to the expense cost.
- Comments use an "Add a comment" textbox and a **Post** button.
- The owner can open "Edit expense"; the edit form is the same composer used for a new expense.

### Split behavior

- **Equal**: `ube mcflurry` ₱364.00 across four people shows ₱91.00/person; `bff fries` ₱159.00 across
  four people shows ₱39.75/person.
- **Exact amounts**: `sisig` ₱500.00 shows 250.00 / 100.00 / 75.00 / 75.00, with "TOTAL ₱500.00" and
  "₱0.00 left".
- The edit form shows a calculator, a paid-by selector, a participant selector, a split-options
  selector, a date, a group selector, notes, and an image/PDF attachment control.
- Percentage and share editors were not observed because the free-tier daily expense limit blocked
  further add-expense work. The spec still requires all four methods.

### Settle up

- The settle modal offers **Record a cash payment**, a **PayPal** option, a prefilled amount, notes,
  Cancel, and Save.
- The observed amount was prefilled to the owner's outstanding balance in the group (₱69.25).
- The modal did not move money; it recorded an external payment.

### Dashboard and activity

- Dashboard shows "you owe" and "you are owed", a list/chart toggle, and group/friend balances.
- Activity shows group creation, expense additions, and payments in reverse chronological order.
- Friend detail shows a pairwise balance and Add expense/Settle up actions.

### Settings

- Account settings include default currency, time zone, language, notifications, and privacy/security
  actions.
- The observed default currency is PHP; the group is in the Philippines context.

### Free-tier limit

- Clicking Add an expense opened an upgrade modal: **"You've reached your daily expense limit."**
- The modal blocked the underlying composer with a fullscreen ad iframe.
- This is a Splitwise monetization behavior, not a BayadPo requirement.

## Intentional differences

| Area | Splitwise observation | BayadPo MVP |
|---|---|---|
| Daily expense limit | Free-tier daily cap with upgrade modal | No daily cap and no Pro upsell |
| Settlement rails | Cash record plus PayPal | Cash/external record only |
| Printable summary / export | "View printable summary" and CSV export link | Deferred |
| Charts | Inline expense charts and dashboard chart view | Deferred |
| Receipts | Image/PDF attachment control in the composer | Deferred |
| Invites | Email invite field; members without email show a warning | Copyable group invite link; no outbound email |
| Currency | Default currency setting; multi-currency capability | PHP only in the MVP; schema carries a currency code |
| Editing model | Owner can edit; cross-member rule not validated | Spec assumes wiki-style group editing; needs confirmation |
| UI structure | Mostly modal-driven, inline expense detail | Dedicated composer/detail screens with original design |
| Ads/Pro | Pro upsell surfaces | No ads, no Pro, no upsell |

## Gaps and open decisions

1. **Wiki-style group editing was accepted as a product decision.** The owner could edit an expense, but
   we could not observe another active member doing so. On 2026-11-30 the project owner explicitly
   accepted the rule that any active group member may edit or delete a group expense; the spec remains
   authoritative and every change must be attributed in activity.
2. **Percentage and share splits are unobserved.** Their behavior is specified from the requirements,
   not from the live app. Keep the deterministic remainder tests and do not claim parity until tested.
3. **Multi-payer is unobserved.** The edit forms show one payer. The spec still supports multiple
   payers, which is a deliberate extension.
4. **Settlement cap and undo are unobserved.** The modal prefilled the outstanding amount; no
   overpayment or undo was exercised.
5. **Add-expense form was blocked.** The normal new-expense path could not be captured because of the
   daily limit. The edit form confirms the field structure and split editors, but the empty-state
   composer and the exact "add" flow remain inferred.
6. **Activity includes unrelated account history.** The observed feed contains older non-test data.
   Only the `REA Test` items are relevant; do not use the rest as product evidence.
7. **No response-body shapes were retained.** Endpoint URLs and methods were observed; field shapes
   remain to be designed from the contracts, not copied from Splitwise.

## Product decisions to carry forward

- Keep group summary, member balances, expense list/detail, comments, and settle-up in the MVP.
- Keep equal, exact, percentage, and share splits; equal and exact are empirically confirmed.
- Keep PHP-only, integer centavos, and Manila dates.
- Do not add a daily expense limit, ads, Pro upsell, PayPal, printable summary, charts, or receipts in
  the MVP.
- Use a copyable invite link rather than email invitations.
- Keep the BayadPo visual identity original; the observed layout is reference only.
