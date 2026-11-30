# Responsive Audit

Date: 2026-11-30

## Method

`scripts/qa-responsive.mjs` signs in as Ada, visits eight surfaces at five widths, and records
horizontal overflow, page-header overlap, and rendered control heights. The report is written to
`.taste-skill/responsive/report.json`; screenshots are written beside it.

Surfaces: home, friends, activity, settings, composer, group detail, expense detail, friend detail.

Widths: 360, 390, 412, 430, 1440.

## Result

- 40 page/width combinations checked.
- **0 pages with horizontal overflow.**
- **0 page headers with overlapping title/actions.**
- **0 interactive controls under 44px.**
- The checkboxes inside participant rows are 18px visually but their clickable labels are 44px, so
  the target measurement uses the label box.

## Fixes made during the audit

- Group detail overflowed by 11px at 360px because the page header held two action buttons and the
  profile menu on one line. The header now wraps its actions below the title at 640px and below when
  they do not fit.
- Friends at 390px had two header actions beside the title, squeezing the subtitle into one word per
  line. The header copy now takes the first line and the actions wrap beneath it.
- Small buttons (Undo, Settle this, Add member, Invite, Reset split, Post comment) were 36px tall;
  they are now 44px.
- Split-method tabs, simplified/original switches, and split/payer inputs were 36–40px; they are now
  44px.
- The split-method tablist becomes a 2×2 grid on phones instead of leaving Shares alone on a row.
- The group settings archive action sat behind the sheet overlay and could not be clicked. It now
  lives inside the settings sheet as a clearly labelled danger zone.
- The settle sheet is capped at 560px and centred on desktop instead of spanning 1,416px.

## Review correction

An earlier report called the 40 combinations clean while the Friends 390px header still overlapped.
The audit now measures header overlap as well as document overflow, and the current report is clean.

## Known limitation

The current seed is a three-person group. The layout was exercised with long names and amounts in
the component tests, but a dedicated 20-member, 500-expense browser fixture is still a future
performance task.
