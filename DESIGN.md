---
name: BayadPo
description: A pastel-consumer shared expense ledger for friends, couples, and family.
colors:
  ground: "#f3f5f7"
  surface: "#ffffff"
  surface-sunken: "#f7f9fa"
  ink: "#1b1d1f"
  ink-soft: "#3d4145"
  muted: "#5c6064"
  line: "#e3e8ec"
  line-soft: "#eef1f4"
  control-border: "#8a9299"
  accent: "#1d5fd6"
  accent-ink: "#0a3a80"
  accent-field: "#eaf4ff"
  accent-soft: "#e4f1ff"
  positive: "#1f6b3a"
  positive-soft: "#e2f6e8"
  positive-ink: "#0f4a24"
  warning-soft: "#fff1d6"
  warning-ink: "#5c3200"
  danger: "#a21e2a"
  danger-soft: "#ffedf0"
  tile-blue-bg: "#dcebff"
  tile-blue-ink: "#123c78"
  tile-green-bg: "#d9f2e3"
  tile-green-ink: "#14533a"
  tile-amber-bg: "#ffe8c9"
  tile-amber-ink: "#6b3a00"
  tile-rose-bg: "#ffe0e6"
  tile-rose-ink: "#6f1d30"
  tile-plum-bg: "#efdffb"
  tile-plum-ink: "#51206b"
  ink-hover: "#303438"
  control-border-hover: "#6f777e"
  placeholder: "#6b7177"
  control-border-soft: "#ccd3d9"
  on-ink-link: "#cfe2ff"
  on-ink-muted: "#c9ced4"
typography:
  display:
    fontFamily: "Manrope Variable, Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "46px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Manrope Variable, Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  section:
    fontFamily: "Manrope Variable, Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Manrope Variable, Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  small:
    fontFamily: "Manrope Variable, Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  label:
    fontFamily: "Manrope Variable, Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "0em"
  wordmark:
    fontFamily: "Manrope Variable, Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.04em"
  lead:
    fontFamily: "Manrope Variable, Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  lead-strong:
    fontFamily: "Manrope Variable, Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  control:
    fontFamily: "Manrope Variable, Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0em"
  control-mobile:
    fontFamily: "Manrope Variable, Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0em"
  activity:
    fontFamily: "Manrope Variable, Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  display-phone:
    fontFamily: "Manrope Variable, Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "38px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.04em"
  lead-phone:
    fontFamily: "Manrope Variable, Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.02em"
rounded:
  card: "20px"
  tile: "12px"
  control: "10px"
  menu: "8px"
  pill: "999px"
  xs: "7px"
  avatar: "9px"
  group: "11px"
  panel: "14px"
  phone-card: "16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "24px"
  nav-active:
    backgroundColor: "{colors.surface-sunken}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
---

# Design System: BayadPo

## Overview

**Creative North Star: "The Split Receipt"**

BayadPo is the tab you keep with your people: a white receipt on a cool pale counter, split cleanly
between what you paid and what you still owe. The interface is flat, quiet, and exact. The money is
the loudest thing on the screen, not the chrome. Pale identity tiles give every person a place, while
ink and paper carry the structure.

The system is deliberately consumer-first, not bank-first. It borrows the friendliness of a pastel
wallet and the discipline of a ledger: one large radius, one typeface, one hundred percent of the
typeface loaded, and no decorative dashboard furniture. The auth entry is one quiet card; the working
screens stay compact and scan first.

**Key Characteristics:**

- Flat white cards on a cool pale ground; shadows only on true overlays.
- Ink chrome, near-black primary actions, cobalt only on links, selection, focus, and data.
- Pale same-hue person and group tiles with the dark of their own hue as ink.
- Manrope throughout; tabular figures; centavos smaller but never below 11px.
- Feedback-only motion, 120–240ms, with a strong ease-out and a reduced-motion path.

## Colors

A quiet neutral ground with pale identity fields and one cobalt data accent. Colour marks a person,
a status, or the action in focus; it never paints the shell.

### Primary

- **Cobalt Signal** (`#1d5fd6`): links, keyboard focus, selected data, and the small "Po" in the
  wordmark. Deep Cobalt Ink (`#0a3a80`) is the text-safe version on white and pale fields.

### Secondary

- **Quiet Green** (`#1f6b3a`): money that is owed to the viewer, "settled" states, and positive
  totals. It is dark enough for small type; it never appears as a large field. Pale green
  (`#e2f6e8`) is reserved for the all-square state.

### Neutral

- **Counter Grey** (`#f3f5f7`): the app ground; the pale surface the cards sit on.
- **Receipt White** (`#ffffff`): cards, forms, menus, dialogs. No card borders; tone separates.
- **Ink** (`#1b1d1f`): body text and the one primary button. **Soft Ink** (`#3d4145`) for statements.
- **Muted Ink** (`#5c6064`): labels, meta, zero values, and secondary notes; 6.3:1 on white.
- **Ledger Line** (`#e3e8ec`) and **Soft Line** (`#eef1f4`): quiet row rules and chrome edges.
- **Control Border** (`#8a9299`): the accessible 3.16:1 boundary on inputs.

### Named Rules

**The One Hue Rule.** Cobalt touches links, focus, selection, and data. It does not tint the shell,
cards, or primary buttons.

**The Quiet Zero Rule.** Zeros print in muted ink; red is only for destructive actions and errors.
A zero is a fact, not an alarm.

**The Pale Tile Rule.** Person and group tiles are pale, with the dark of their own hue as ink. A
whole panel is never tinted per person or category; the white card stays the surface.

## Typography

**Display Font:** Manrope Variable (with Manrope, Segoe UI, system-ui, sans-serif)
**Body Font:** Manrope Variable (same stack)

**Character:** A geometric humanist with a friendly open aperture and excellent tabular figures. It
can carry a 64px brand statement and a 14px balance row without changing voice. No second face, no
monospace costume.

All type sizes are rem-based; the px values below are the 16px-root equivalents. `index.html` opts
into `text-scale=scale`, so browser and operating-system text settings scale the interface. Every
surface must still pass 320px and 200% text.

### Hierarchy

- **Auth title** (600, 36px desktop / 28px phone, 1.05): the one brand statement on the auth entry.
  It uses the Title role, not a separate display size.
- **Display** (600, 46px desktop / 38px phone, 1.0): the viewer's gross balance in the direction of the net — the only figure this large. The ticket pairs it with the opposite direction and names the people on each side.
- **Title** (600, 28px desktop / 24px phone, 1.1): the page h1.
- **Section** (600, 18px, 1.2): card headings and empty-state titles.
- **Body** (400, 15px, 1.5): running copy and list names; 45–70 characters per line.
- **Small** (400, 12px, 1.45): metadata, labels, footnotes.
- **Label** (500, 11px, 1.2): the smallest permitted text; never tracked uppercase.
- **Wordmark** (600, 17px, 1.0): the BayadPo lockup only; not a running-text size.
- **Component figures:** lead 24px, strong lead 26px, control/list 14px, activity 13.5px, phone
  balance 38px, phone lead 22px. These are component roles, not new hierarchy levels.

### Named Rules

**The Figure Rule.** Money is always tabular. The centavos are smaller and equally dark; they never
drop below 11px. A figure used twice is one variable, not two independent numbers.

**The No Costume Rule.** No monospace outside code. A report is not more trustworthy because it
looks like a terminal.

## Layout

- **Desktop:** a 240px labelled sidebar and a 1120px content canvas. The main padding is 32px; the
  canvas is centred between equal outer margins. Sidebar: BayadPo wordmark, Home, Friends,
  Activity, Settings at the foot.
- **Tablet / phone:** the sidebar folds into a four-tab bottom bar at 1023px. The wordmark and
  account menu share one line above the page title. Settings omits the account menu because the
  page is the account surface. Safe-area padding is included.
- **Mobile-first platform:** form controls are 16px on coarse pointers so iOS does not zoom on focus;
  the document kills the tap highlight and horizontal overscroll; controls use `touch-action:
manipulation` and are not text-selectable; bottom sheets contain their own overscroll. Below 640px
  group detail uses **Balances / Expenses / Activity** section tabs instead of one long stack; those
  tabs stay sticky at the safe-area top. Long-pressing a group expense, or using **Select**, enters
  bulk selection with a confirmed atomic delete.

**The Phone-First Rule.** Base styles describe the phone; `min-width` expansions add the desktop
composition, and `src/styles/mobile.css` holds phone-only behavior. Every new surface must render at
320px and at 200% text before it is considered done.

- **Installable PWA:** standalone display, 192/512/maskable/Apple icons, iOS standalone metadata, and
  a network-first service worker with a cached shell fallback. In installed mode a downward pull at
  the top moves the page behind a circular refresh badge; release reloads the shell. Browser tabs
  keep native behavior.
- **PWA launch:** the installed shell opens on a ground-colored splash with the split mark, wordmark,
  and “Opening your tab…”, then fades out once the app mounts. Browsers do not see it.
- **Rhythm:** one 24px gap between cards, 24px panel padding, 8px tight grouping, 16px default,
  32px sections. No card is nested inside another card.
- **Home composition:** a two-column hero (balance ticket + settle next) over a lower row of groups
  and friends on the left and recent activity on the right. The balance ticket leads with the gross
  figure in the net direction, then names both directions.
  The primary **Record payment** sits in the balance ticket beside **Add expense** so the next payment
  is reachable on a phone. At 1100px the hero and lower row become one column. The home shows the
  latest four events; the Activity page carries the full latest feed.
- **Secondary lists:** Friends and Activity use the standard 1120 canvas. Friends pairs the three-column
  table with a **Your circle** summary and a **How balances work** rail on wide screens, collapsing to
  one column below 1100px. Activity is a wide feed with context and time columns, collapsing to the
  compact two-line row at 900px.
- **Auth:** a single centered 420px white card on the cool ground: wordmark, “Keep the tab honest.”,
  the form, and a one-line records-payments note. No split brand field or example content.

## Elevation & Depth

The system is flat by default. Cards, rows, and fields are separated by tone and spacing, never by a
shadow. Depth appears only where an element truly floats: dialogs, menus, sheets, and toasts. The
dialogs and menus use a soft offset and blur; no glows and no zero-offset halos.

### Shadow Vocabulary

- **Float** (`0 18px 48px rgb(27 29 31 / 0.16), 0 2px 8px rgb(27 29 31 / 0.06)`): dialogs, sheets,
  toasts.
- **Menu** (`0 12px 32px rgb(27 29 31 / 0.14), 0 1px 3px rgb(27 29 31 / 0.08)`): dropdown menus.

### Named Rules

**The Flat-At-Rest Rule.** If it does not float, it has no shadow. A card earns separation with a
tone step, not a drop shadow.

## Shapes

One large card radius (20px), a softer identity tile (12px), a control radius (10px), and a tight
menu row (8px). Pills are reserved for status or round controls, not for every chip. Primary and
secondary buttons are both 10px rectangles with a 44px height; the primary is ink, the secondary is
white with an accessible 3.16:1 boundary and an ink label. The auth form card uses the same 20px card
radius. Borders appear on inputs and menus; cards do not use borders. Small component steps exist for
a reason: 14px breakdown panels and settings panels, 16px phone auth card, 11px group tiles, 9px small
avatars, and 7px toast close controls.

## Components

### Buttons

- **Shape:** 10px rectangle, 44px height, 16px horizontal padding, 14px/600 label.
- **Alignment:** action rows sit on the trailing edge with the primary action rightmost — card actions,
  composer footers, group/friend heroes, settings panels, and create/join forms. Full-width buttons
  are reserved for auth CTAs and the single primary action of a narrow panel.
- **Primary:** ink `#1b1d1f` with white text. One per screen; on the home it is **Add expense**.
- **Secondary:** white with the same 3.16:1 `#8a9299` boundary and ink text; used for contextual
  actions such as **Record payment** and **Sign out**.
- **Hover / Focus:** background or border shifts over 120ms; a 3px cobalt focus ring with 2px offset;
  active press scales to 0.97 over 120ms. Hover styles are gated behind a fine pointer.
- **Disabled / Pending:** opacity 0.55; the label changes to the action in progress ("Signing in…")
  and a 15px spinner appears. Loading text remains in the button's accessible name.
- **Phone actions:** primary and secondary actions stack and fill the row at phone width; compact
  inline actions such as Undo, Remove, and text links stay compact.

### Inputs / Fields

- **Style:** white, 44px, 10px radius, 1px `#8a9299` border (3.16:1), 16px padding, 15px text.
  On coarse pointers the text steps up to 16px so iOS does not zoom the layout on focus.
- **Focus:** cobalt border plus a 3px 18%-opacity cobalt ring; 3px solid focus ring on buttons and
  links. Error fields switch to danger red and tie the message with `aria-describedby`.
- **Money:** a fixed peso prefix, tabular figures, raw while focused, formatted to two decimals on blur;
  invalid text never overwrites the last valid centavos.

### Cards / Containers

- **Corner Style:** 20px.
- **Background:** white on `#f3f5f7`; sunken panels `#f7f9fa` for breakdowns and settings panels.
- **Shadow Strategy:** none at rest.
- **Border:** none on cards; 1px soft line between rows and sections.
- **Internal Padding:** 24px.

### Navigation

- **Desktop:** 240px white sidebar; product wordmark at the top; 44px rows with 19px outline icons and
  14px labels; active row is a quiet `#f7f9fa` pill with ink text; Settings sits at the foot.
- **Phone:** 56px four-tab bottom bar with icon and 11px label; active state is cobalt, not a filled
  pill. The page header keeps the wordmark and account menu on one line above the title, vertically
  centred as one row. Settings is a primary destination in the sidebar and bottom bar; the account
  menu contains Sign out only.
- **Focus:** every destination has a visible 3px cobalt ring; the skip link is first in reading order.

### Signature: Split Line

The **SplitLine** is the product's one custom component. A debtor and creditor sit on opposite sides
of a single amount, with the direction written in words ("owes you" / "to pay"). Every row uses the
same geometry and 15px tabular amount; the first row is not enlarged, and the home and group sections
read as one consistent list. Group debt rows separate with the 1px soft line, never a 2px ink rule.
The avatars carry the pale person identity; the row itself stays white. Direction is never carried by
colour alone.

### Expense composer

The **Add expense** screen is a working form, not a dialog: a white form card with the group or
direct-friend context, description, cost, date, category, notes, participant checkboxes, a paid-by
editor for one or more payers, and the split method, beside a sticky split preview on desktop. At
1100px and below it becomes one column, and the split preview moves **inside the form, before the
actions**, so the payer can see each share before saving. The preview uses the same tabular money and
pale person tiles as the home; the primary is **Add expense** or **Save changes**, the secondary
**Cancel**. Loading, empty (no groups or friends), group-error, offline, pending, server-error,
stale-version, and success-toast states are present. Equal, exact, percentage, and share splits are
supported; paid amounts must add up to the cost and the server remains authoritative.

### Settle sheet and payment history

The settle sheet uses the same bottom-sheet shell as the other overlays, capped at 560px on desktop
and full-bleed on phone. It lists the people with an open balance, then the **pairwise** contexts
(direct or a named group) with the direction written in words. When opened from a simplified row, it
repeats the net suggestion, names the actual pair amount on that row's action, and preselects the pair
for that person. The full outstanding amount is prefilled and the server rejects more than the actual
pair owes. The simplified group view is a recommendation, not a settlement context: payments are
recorded against the original pair. Never batch a simplified net into one action; the net can route a
debt through another member, so only the named pair is recorded. Payment history rows keep the amount,
context, date, note, and an **Undo** action for either party.

### Expense, friend, and group detail

- **Expense detail:** total, paid/owed/net rows, repayments, history, comments, and edit/delete.
- **Friend detail:** total, direct, and per-group balances, shared expenses, payment history, activity,
  and a guarded remove action.
- **Group detail:** gross balance hero with **Choose a payment**, a simplified/original switch,
  a suggested-plan framing for the netted transfers, pairwise settle actions in both views, members,
  expenses with long-press/Select bulk deletion, payment history, activity, invite, and owner settings.

All detail pages use the white-card system, 24px rhythm, and the same pale person tiles. Lists are
linked rows, not cards inside cards.

### Social and settings

Create group, add friend, add member, invite link, join preview, profile name, install, and
account closure all use the same sheet or form patterns. One private payment QR can be uploaded in
Settings; it is shown only to a person paying the owner in the settle sheet, through a short-lived
signed URL. Invite links are retained on the creating device until they expire or are rotated; the
server stores only the hash. A join still waits for the explicit **Join group** action on the
preview; accepting it adds the person to the group and makes them friends with the link's creator,
not with every member. Account closure is a gated sheet: it names the open balance or owned
shared group that blocks it, requires the word CLOSE, and never implies that BayadPo can delete
financial history.

### Menus, Dialogs, and Feedback

Menus open from their trigger with a 150ms 0.96 scale; dialogs use a centered 0.96 scale and a 180ms
fade; sheets enter from their edge over 240ms with the drawer curve. Toasts enter from below and can
be swiped or dismissed; on touch they track the finger, hide the close until keyboard focus, and still
pause while focused. All are Radix primitives: focus trap, Escape close, and focus restore are built
in. Destructive confirmation names the object and uses the danger palette.

### States

- **Loading:** layout-preserving skeletons with `aria-busy` and a single screen-reader status; no
  spinner storm.
- **Empty:** a named heading, one honest sentence, and a real next action where one exists. The
  balance ticket prints zero in muted ink, not a fake activity.
- **Error:** a named problem, a retry, and a path back; authorization failures are calm not-found pages.
- **Offline:** a warning strip with the last known balances; writes will be disabled when they exist.
- **Auth failure:** a role-alert summary, focus moved to the message, and the form left intact.

## Do's and Don'ts

### Do:

- **Do** keep the balance ticket the largest thing on the home and the settle-next card beside it.
- **Do** use pale person/group tiles with dark same-hue ink; keep the viewer blue and other people
  at least 60° apart.
- **Do** set every amount in tabular figures with an explicit peso symbol and a spoken label.
- **Do** name the action on every button and the recovery in every error.
- **Do** keep cards flat, fields bordered, and overlays floating.
- **Do** use one h1, one 20px card radius, and one 24px gap rhythm.

### Don't:

- **Don't** add a tinted KPI tile, icon-in-a-tinted-square card, sparkline, gradient, glow, glass, or
  fake chart.
- **Don't** use red for ordinary outgoing money; red is destructive or an error.
- **Don't** use colour as the only sign of debt direction; write "owes you" or "you owe".
- **Don't** put monospace or tracked uppercase labels in the interface.
- **Don't** animate functional figures, page entrances, or keyboard-initiated actions.
- **Don't** imply BayadPo can move, hold, or collect money; it records payments.
