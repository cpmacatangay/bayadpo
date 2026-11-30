# Mobile-First Pass

Date: 2026-12-01

BayadPo is used at the table, on a trip, and in a group chat. The phone is the primary device, so
this pass treated the mobile experience as the default and the desktop composition as the expansion.

## Platform floor

- Viewport includes `viewport-fit=cover` and `interactive-widget=resizes-content`.
- Safe-area padding on the app main, auth pages, bottom sheets, bottom navigation, and toasts.
- 16px form controls on coarse pointers; no zoom lock and no `user-scalable=no`.
- Transparent tap highlight, `touch-action: manipulation`, and control-only `user-select: none`.
- Document overscroll is disabled; sheets contain their own overscroll.
- Hover styles are gated behind `(hover: hover) and (pointer: fine)`.
- `100dvh` app shell with a `100vh` fallback.
- PWA: standalone manifest, 192/512/maskable/Apple icons, iOS standalone metadata, and a service
  worker that is network-first for navigation and cache-first for hashed assets.
- Settings explains the Android/Chrome install action and the iPhone/iPad Safari Add to Home Screen
  path.

## Flow changes

- **Group detail:** below 640px, a sticky Balances / Expenses / Activity segmented control replaces
  the long stack. The header's Record payment and Add expense stay available on every section.
- **Composer:** a visible Back link sits above the form so leaving does not require scrolling to the
  footer Cancel. The split methods become a 2×2 grid on phones.
- **Bottom navigation:** four 56px tabs with safe-area padding; active state is cobalt text, not a
  filled pill.
- **Settle sheet:** full-bleed bottom sheet on phones, centered 560px on desktop, with safe-area
  bottom padding and contained scroll.
- **Home:** one column; the balance ticket and Add expense stay above the fold, then settle next,
  groups, friends, and activity.
- **Auth:** Google first, then the email form; the brand header and form card keep safe-area padding.

## Evidence

Run against the production preview at 390×844 with touch emulation:

- Login field font: 16px.
- Bottom navigation: visible, four destinations.
- Group tabs: three visible, Expenses hides Members.
- Composer Back link: present.
- Manifest: standalone, three PNG icons including maskable.
- Horizontal overflow: 0 on home, group, and composer.
- Console errors: 0.
- axe: 0 violations across 17 scans, including the mobile group tabs and mobile composer.
- Playwright: the mobile test asserts 16px fields and the group section tabs.
- Responsive audit: 40 page/width combinations, 0 overflow, 0 header overlap, 0 targets under 44px.

Artifacts: `.taste-skill/mobile/report.json`, `.taste-skill/mobile/*.png`,
`.taste-skill/final-a11y/axe-report.json`, and `.taste-skill/responsive/report.json`.

## Hardware checks still needed

Chromium touch emulation cannot prove iOS Safari behavior. On a real iPhone and a real Android phone:

- Confirm the keyboard does not zoom the layout and the sheet/inputs stay above it.
- Confirm the installed PWA shows safe areas, the correct status bar, and the chosen home-screen icon.
- Confirm sticky hover does not linger after tapping rows and buttons.
- Confirm offline navigation loads the cached shell and shows the offline banner for data.
- Confirm the bottom nav does not cover the last action when the keyboard is open.
