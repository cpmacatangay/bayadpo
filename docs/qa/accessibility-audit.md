# Accessibility Audit

Date: 2026-11-30

## Method

`scripts/qa-a11y.mjs` runs axe-core with the WCAG 2.0/2.1/2.2 A and AA rules plus best-practice
rules on every primary surface. The JSON report is written to `.taste-skill/final-a11y/axe-report.json`.

Surfaces scanned:

- Sign in (desktop and phone)
- Home (desktop and phone)
- Friends
- Activity
- Settings
- Add expense (desktop and phone)
- Add expense with percentages
- Friend detail
- Group detail (desktop and phone; Balances, Expenses, Activity tabs)
- Expense detail and comments
- Home settle sheet

## Result

**0 axe violations across 17 scans.**

The manual checks cover:

- One `h1` per page and ordered headings below it.
- Every amount has a spoken peso label via the hidden `Money` text.
- Debt direction is written in words ("owes you", "you pay") and never color-only.
- Form labels are tied to inputs; errors use `aria-describedby` and `role="alert"`.
- Sheet and dialog focus trapping, Escape close, and focus restore come from Radix primitives.
- The first invalid field receives focus on submit.
- The skip link is first in reading order with a visible 3px cobalt focus ring.
- Buttons, links, tabs, and inputs meet the 44px target after the responsive pass.
- On coarse pointers, form controls are 16px so iOS Safari does not zoom on focus.
- Safe areas pad the top of the app and auth pages and the bottom of the tab bar, sheets, and toasts.
- The mobile group tabs expose their state with `aria-pressed`, and hidden panels are removed from the
  accessibility tree.
- Reduced motion removes sheet travel and scale; opacity feedback remains.

## Remaining manual checks

- Screen-reader pass with VoiceOver or NVDA for the settle sheet and comments.
- Contrast check of the pale tier tiles against white at 200% zoom.
- Keyboard-only full journey on Windows Chrome (the desktop Chrome run is automated; the phone
  keyboard path is not).
