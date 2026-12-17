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

## Mobile-first platform pass

The shell now ships the platform behaviors that make an installable web app feel native on a phone:

- `viewport-fit=cover` and safe-area padding on the app main, auth pages, bottom sheets, and bottom
  navigation.
- `interactive-widget=resizes-content` so Android Chrome resizes the layout when the keyboard opens.
- 16px form controls on coarse pointers, which prevents iOS Safari's focus zoom without disabling
  pinch zoom.
- Transparent tap highlight, `touch-action: manipulation`, and control-only `user-select: none`.
- `overscroll-behavior: none` on the document and `contain` inside sheets.
- Hover styles are gated behind `(hover: hover) and (pointer: fine)`; touch gets `:active` feedback.
- PWA icons at 192, 512, maskable 512, and Apple touch 180, plus iOS standalone metadata.
- The service worker is network-first for navigation and cache-first for hashed assets, with a cached
  shell fallback when the phone is offline.
- Group detail uses Balances / Expenses / Activity section tabs below 640px instead of one long stack.
- The composer has a back link above the form so a phone user can leave without scrolling to the
  footer Cancel.

Verified from code and Chromium touch emulation: 16px field size, bottom navigation presence, safe
layout, and section tabs. Real-iPhone Safari and Android Chrome checks still need hardware, as noted
in the accessibility audit.

## Known limitation

The default seed is a three-person group. A 20-member, 500-expense browser fixture is available
via `npm run perf:fixture` and `npm run perf:browser -- <group-id>`; results are recorded in
`performance-review.md`.
