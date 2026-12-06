# Mobile-First Audit

Date: 2026-12-05

Scope: the whole web app at phone, tablet, landscape, and desktop widths. The baseline audit did not
change the app; the fix pass documented below did. The payment QR and full-width settings work
shipped in `7b31744` are included.

## Re-audit After Fixes — 20/20

All six findings are closed. The same checks were re-run on 2026-12-05.

| #         | Dimension                | Score     | Evidence                                                                                    |
| --------- | ------------------------ | --------- | ------------------------------------------------------------------------------------------- |
| 1         | Accessibility            | 4         | axe 0 violations across 17 states; 200% text, 44px toast close, 12px demo hint              |
| 2         | Performance              | 4         | Lean, code-split, 105 kB gzip UI chunk; live refetch already paused while the tab is hidden |
| 3         | Theming                  | 4         | Full token system, consistent palette, committed light-only world                           |
| 4         | Responsive Design        | 4         | 48 combinations and 200% text: 0 overflow, 0 header overlap, 0 controls under 44px          |
| 5         | Implementation Integrity | 4         | Detector clean; all findings fixed; the Phone-First Rule is recorded in DESIGN.md           |
| **Total** |                          | **20/20** | **Excellent**                                                                               |

| Fix                   | Change                                                                                                | Verified by                                                                       |
| --------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| P1 group hero at 200% | Constrained the hero actions grid and allowed the mobile group panel and its cards to shrink and wrap | 390px at 32px root: group overflow 32px → **0px**; all six mobile routes 0px      |
| P2 safe areas         | Added `env(safe-area-inset-left/right)` to `.app-main` and `.bottom-nav`                              | Source: both rules now carry the insets; computed padding unchanged at 0 inset    |
| P2 320px split names  | Two-row split-line grid at ≤360px, amount below the names                                             | 320px: "Ben", "You", "Cy" render full, `scrollWidth === clientWidth`, 0 overflow  |
| P2 toast close        | 28×28 → 44×44                                                                                         | Live measurement: 44×44; toast still sits above the nav (bottom 767, nav top 783) |
| P3 demo hint          | 11px → 12px                                                                                           | `auth__demo-detail` computed 12px; `impeccable detect /login` now returns `[]`    |
| P3 desktop-first      | Recorded the Phone-First Rule in DESIGN.md for every new surface                                      | DESIGN.md "The Phone-First Rule"                                                  |

Fresh evidence: 48 responsive combinations (320, 360, 390, 412, 430, 1440 × 8 surfaces) with 0
overflow, 0 header overlap, and 0 real controls under 44px; 200% text 0 overflow on home, group,
settings, composer, friends, and activity; axe 0 violations across 17 states; Playwright 30/30
including the new 320px and 200% assertions; typecheck, lint, and build pass; `impeccable detect`
returns `[]` for both `src` and `/login`.

## Post-Audit Hardening — 2026-12-06

The follow-up pass closed the remaining modern-platform gaps without changing the visual world.

- Type sizes moved from px to rem tokens; `index.html` opts into `text-scale=scale`. Six signed-in
  routes at 320px and 200% root text pass in Playwright with 0 horizontal overflow; an additional
  pass at 390 and 1440 also produced 0 overflow and 0 header overlap.
- Forms now expose `required`, `aria-invalid`, and `aria-describedby`, and move focus to the first
  invalid field. The split-method control uses the Radix tabs primitive with complete keyboard and
  panel wiring.
- The auth `h1` is the form title, split-line payment labels include the amount and direction, the
  skip-link target keeps a visible focus ring, and forced-colors mode keeps dialog/sheet boundaries
  and selected tabs visible.
- Reduced motion is handled per component instead of a global `0.01ms` override; QR images are lazy
  and async; the Supabase origin is preconnected; and `font-size-adjust` stabilizes the Manrope
  fallback.
- Evidence: typecheck, lint, 62 unit tests, production build, Playwright **32/32**, axe **0/17
  states**, `qa-responsive` **48/48** combinations with 0 overflow and 0 real controls under 44px,
  `qa-mobile` clean, and the 200% text checks above.

## Method

- `scripts/qa-responsive.mjs`: 8 surfaces at 320, 360, 390, 412, 430, and 1440, measuring horizontal
  overflow, page-header overlap, and control heights.
- `scripts/qa-mobile.mjs`: 390×844 touch context for viewport meta, 16px fields, bottom navigation,
  group tabs, composer back link, PWA manifest, and console errors.
- Extended audit (`mobile-audit`, `mobile-supplement`, `mobile-supplement2` scripts, run ad hoc):
  10 surfaces at 320, 360, 390, 430, 768, 844×390 landscape, and 1440; `/login`, `/signup`, and
  `/privacy` at 320, 390, and landscape; six bottom sheets and the profile menu; 200% root text;
  computed safe-area padding; toast geometry.
- `scripts/qa-a11y.mjs`: axe-core WCAG 2.2 AA + best-practice across 17 page states, including
  mobile home, composer, and all three group tabs.
- `impeccable detect` on `src` and on `/login` at 390×844.

## Baseline Audit Health Score (before fixes)

| #         | Dimension                | Score     | Key Finding                                                                                 |
| --------- | ------------------------ | --------- | ------------------------------------------------------------------------------------------- |
| 1         | Accessibility            | 3         | Axe clean across 17 states; 200% text breaks the group hero (WCAG 1.4.4)                    |
| 2         | Performance              | 3         | Lean, code-split, small font and CSS; 2-second live refetch is a mobile battery/data cost   |
| 3         | Theming                  | 3         | Full token system and consistent palette; light-only (`color-scheme: light`)                |
| 4         | Responsive Design        | 3         | 0 overflow / 0 header overlap across 79 page-width combinations; three edge gaps            |
| 5         | Implementation Integrity | 3         | Coherent, product-specific system; responsive CSS is desktop-first with a thin mobile patch |
| **Total** |                          | **15/20** | **Good — address the weak dimensions**                                                      |

## Implementation Integrity Verdict

**Pass.** The responsive experience expresses a coherent BayadPo system rather than a generic
template: the split-line debt rows, pale person/group tiles, tabular money, group section tabs, and
bottom navigation all carry the product's identity at phone width. `impeccable detect` reports no
findings in `src`; its only URL finding is the local-only 11px demo hint on `/login`. The systemic
weakness is method, not expression: 17 `max-width` breakpoints against 2 `min-width` breakpoints,
and `mobile.css` is a 52-line patch layer. New surfaces default to the desktop composition and need
manual phone overrides, which is how the 200% hero overflow and the 320px name truncation slipped
through.

## Baseline Executive Summary

- Audit Health Score: **15/20** (Good)
- Issues: **1 P1, 3 P2, 2 P3**
- Top findings:
  1. Group detail hero overflows horizontally at 200% text size.
  2. No left/right safe-area insets, so notched phones in landscape can put content under the notch.
  3. Split-line names truncate to one or two characters at 320px.
  4. The toast close control is 28×28px, below the product's 44px rule.
- Next step: one `/impeccable adapt` pass for P1/P2, then `/impeccable polish`.

## Baseline Findings (all fixed)

### [P1] Group detail hero overflows at 200% text size

- **Location:** `src/styles/detail.css` `.group-hero__actions` (line 230), `.group-hero__buttons`
  (line 236); `src/features/groups/GroupDetailPage.tsx` hero actions.
- **Category:** Responsive / Accessibility
- **Impact:** A low-vision user who sets 200% text on a 390px phone gets 32px of horizontal scroll
  on the group's main screen. The hero card grows to 406px inside a 390px viewport; the
  simplified/original switch, **Record payment**, and **Settings** no longer fit. Zoomed text is the
  primary reading mode for some users, and this is the app's core screen.
- **WCAG:** 1.4.4 Resize Text (AA), 1.4.10 Reflow.
- **Evidence:** injected `html { font-size: 32px }` at 390×844:
  `{"route":"group","overflow":32,"offenders":[{"cls":"card group-hero","width":406},
{"cls":"group-hero__actions","width":374},{"cls":"view-switch","width":374},
{"text":"Record payment","width":252}]}`. Home, settings, composer, friends, and activity pass at
  the same text size with 0 overflow.
- **Recommendation:** let the hero actions grid shrink (`minmax(0, 1fr)`, `min-width: 0`), allow the
  action buttons to wrap or become full-width at large text, and cap the card at the container.
- **Suggested command:** `/impeccable adapt`

### [P2] No left/right safe-area insets in landscape

- **Location:** `src/styles/shell.css` `.app-main` (line 87 and the 1023px block, line 261) and
  `.bottom-nav` (line 276).
- **Category:** Responsive
- **Impact:** `viewport-fit=cover` is set, so on a notched iPhone in landscape the 16–24px main
  padding and 8px bottom-nav padding can sit under the notch. The notch can cover the first/last
  bottom tab label and the left edge of cards. Portrait is unaffected.
- **Evidence:** `safe-area-inset-left/right` appears only three times in the whole stylesheet set
  (skip link and offline banner). Computed at 390px: `.app-main` padding `16px 16px 96px`,
  `.bottom-nav` padding `4px 8px 0px`. No `env(safe-area-inset-left/right)` in either.
- **Recommendation:** add `env(safe-area-inset-left/right)` to the app-main and bottom-nav horizontal
  padding (the same pattern already used for top/bottom and by the offline banner).
- **Suggested command:** `/impeccable adapt`

### [P2] Split-line names truncate to one or two characters at 320px

- **Location:** `src/styles/home.css` `.split-line__name` (`max-width: 74px`, line 229) and the
  `.split-line` grid (`minmax(0, 1fr) auto minmax(0, 1fr)`, line 187).
- **Category:** Responsive
- **Impact:** At 320px the core "Who pays whom" rows show `B…` and `Y…` instead of "Ben" and "You".
  The adjacent pair button says "Record ₱896.67 pair balance" without the pair name, so two people
  with the same initial become ambiguous. At 360px and above the names fit.
- **Evidence:** 320×568 screenshot shows `B… / pay/s you / ₱1,356.01 / A Y…`; the 390px version
  shows `Ben / pay/s you / ₱1,356.01 / You` with no truncation. No horizontal overflow at 320.
- **Recommendation:** let the name column take more of the row at ≤360px (reduce the middle label,
  allow the name to wrap to two lines, or move the direction label under the name) rather than
  ellipsizing the person.
- **Suggested command:** `/impeccable adapt`

### [P2] Toast close control is 28×28px

- **Location:** `src/styles/primitives.css` `.toast__close` (line 648); `src/ui/primitives/Toast.tsx`.
- **Category:** Accessibility / Responsive
- **Impact:** The close control is below the product's 44px minimum target (PRODUCT.md and DESIGN.md)
  and is the least forgiving target on the screen. It passes WCAG 2.2 AA's 24px floor and the toast
  auto-dismisses after 5 seconds and can be swiped, so the workaround is real; it still breaks the
  app's own mobile commitment.
- **Evidence:** measured 28×28 in the live app after a settings upload; toast body sits at
  y=712–770 above the nav at y=783, so placement is correct.
- **Recommendation:** give `.toast__close` a 44px hit area (visual icon can stay 15px) or pad the
  toast row so the close target reaches 44px.
- **Suggested command:** `/impeccable adapt`

### [P3] Login demo hint is 11px

- **Location:** `src/features/auth/SignInPage.tsx` `.auth__demo-detail`; `src/styles/auth.css`.
- **Category:** Accessibility / Typography
- **Impact:** The local demo credentials render at 11px, below the 12px body-text floor. It is only
  shown when the email provider is enabled (local demo); production is Google-only and hides it.
- **Evidence:** `impeccable detect http://127.0.0.1:5173/login --viewport 390x844` →
  `tiny-text`, selector `span.auth__demo-detail`, "11px body text".
- **Recommendation:** step the demo detail up to `--text-xs` (12px) or remove it from the mobile
  layout.
- **Suggested command:** `/impeccable clarify`

### [P3] Responsive CSS is desktop-first

- **Location:** `src/styles/*.css`; `src/styles/mobile.css`.
- **Category:** Implementation Integrity
- **Impact:** No current user-facing break, but new components start from the desktop composition
  and need manual `max-width` overrides. This is how the 200% hero overflow and the 320px name
  truncation were missed. `mobile.css` is only 52 lines and mainly owns the group tabs.
- **Evidence:** 17 `max-width` media queries vs 2 `min-width`; seven widths in use (480, 640, 760,
  900, 1023, 1100, 1180); `mobile.css` is 1,104 bytes.
- **Recommendation:** when the next mobile surface is built, move its base styles to the phone and
  use `min-width` expansions; consolidate the phone breakpoint. Do this incrementally, not as a
  rewrite.
- **Suggested command:** `/impeccable document`

### Accepted limits (not issues)

- `html`/`body` set `min-width: 320px`; a 280px cover display would scroll horizontally. 320px is
  the declared floor and every route passes there.
- `overscroll-behavior: none` disables browser pull-to-refresh; the custom pull-to-reload only runs
  in the installed PWA, while DESIGN.md says browser tabs keep native behavior. This is a deliberate
  app-like tradeoff; verify on hardware before changing it.
- No dark mode (`color-scheme: light`). Out of scope for this audit.
- Real iOS Safari, Android Chrome, notched-landscape, and 20-member fixtures still need hardware.

## Patterns & Systemic Issues

- The phone experience is complete and consistent, but it is achieved with down-breakpoints rather
  than a mobile-first cascade. The most complex hero (group detail) is the one that breaks under
  text scaling.
- Touch sizing is disciplined: every static control measured ≥44px; the only misses are the
  transient toast close and inline text links (a WCAG exception).
- Overlay geometry is solid: six bottom sheets fit 390×844 without body scroll, and the settle
  sheet re-centers to 560px and fits 844×390 landscape.

## Positive Findings

- **0 horizontal overflow** across 70 signed-in page/width combinations (10 routes × 7 widths), 9
  anonymous auth combinations, and landscape.
- **0 page-header overlaps**; the header wraps its actions below the title at phone widths.
- **0 static touch targets under 44px** in the responsive pass; 16px fields on coarse pointers.
- **All six mobile sheets fit** (settle 358×370, add friend 358×347, close account 358×665, QR
  preview 358×522, invite 358×466, add member 358×347); profile menu items are 44px.
- **axe-core: 0 violations** across 17 desktop/mobile states, including the mobile group tabs and
  composer.
- **200% text passes** on home, settings, composer, friends, and activity.
- **Platform floor is present:** `viewport-fit=cover`, `interactive-widget=resizes-content`,
  transparent tap highlight, `touch-action: manipulation`, hover gated behind fine pointers,
  `100dvh`, bottom-nav safe-area padding, and a 96px main bottom pad that clears the 64px nav.
- **PWA:** standalone manifest, 192/512/maskable/Apple icons, no console errors.

## Baseline Recommended Actions

All five were completed in the fix pass above and are kept here as the baseline plan.

1. **[P1] `/impeccable adapt`**: fix the group hero at 200% text, then re-run the 200% check.
2. **[P2] `/impeccable adapt`**: add left/right safe-area insets, enlarge the toast close hit area,
   and stop split-line names from collapsing at 320px.
3. **[P3] `/impeccable clarify`**: step the local demo hint to 12px and settle the
   pull-to-refresh/browser-tab copy.
4. **[P3] `/impeccable document`**: record the mobile-first rule for new surfaces and the accepted
   320px floor.
5. **`/impeccable polish`**: final pass after the adapt fixes.

Re-run this audit after the fixes; 18/20 is reachable without changing the visual system.

## Artifacts

- `.taste-skill/responsive/report.json` and screenshots.
- `.taste-skill/mobile/report.json` and screenshots.
- `.taste-skill/a11y/axe-report.json`.
- Ad hoc audit reports and screenshots in
  `%LOCALAPPDATA%\Temp\opencode\mobile-audit\` (not committed).
