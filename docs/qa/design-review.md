# Design Review

Date: 2026-11-30

## Identity

- Original BayadPo wordmark, split-coin mark, palette, and copy.
- No Splitwise assets, API, trade dress, green circle, or copied screen.
- The product says “records a payment” and “never moves money”; no transfer, wallet, or payment-rail
  implication appears in the UI.

## System consistency

- Manrope throughout, one card radius (20px), one control radius (10px), one tile radius (12px).
- Cards are flat white on the cool ground; shadows appear only on sheets, dialogs, menus, and toasts.
- Person and group identity uses pale same-hue tiles; the viewer is blue.
- Money is tabular, signed in words, and always carries a visible peso symbol and spoken label.
- Cobalt is reserved for links, focus, selection, and data. Red is reserved for destructive actions
  and errors.
- The home still leads with the balance ticket and Settle next; the new detail pages use the same
  1120 canvas, 24px rhythm, and white list rows.

## New surfaces

- Friend detail: balance hero, shared groups, shared expenses, payment history, activity, and a
  guarded remove action.
- Group detail: balance hero, simplified/original switch, debt rows with Settle actions, members,
  expenses, payment history, and activity.
- Expense detail: total, participants paid/owed/net, repayments, history, comments, edit/delete.
- Settle sheet: friend picker, context picker, amount/date/note, and an explicit no-money-movement
  note.
- Composer: group or direct context, four split methods, multi-payer editor, category, notes, and a
  live paid/owed preview.
- Settings: display-name editing, install, and a gated account-closure sheet.

## Deferred scope held out

No receipts, recurring expenses, search, export, notifications, native screens, or payment rails
were added. Invite links are the only sharing mechanism.
