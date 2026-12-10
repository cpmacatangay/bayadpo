---
version: 1
slug: "src-features-dashboard-dashboardpage-tsx"
primary_target: "src/features/dashboard/DashboardPage.tsx"
related_targets: ["route:/login","route:/signup"]
---

# Home

## Scope and mode

- Primary target: the signed-in home at `/`; related public entry screens `/login` and `/signup`.
- Mode: **Operate**. The visitor is checking a shared tab and deciding what to settle next.
- This checkpoint covers session restore, email/password sign-in and sign-up, the app shell, the home, and read-only Friends, Activity, and Settings destinations. Expense composer, settle sheet, and group detail are later surfaces.

## Audience, job, and action

- Ada, on her phone after a Baguio trip or on a laptop while reviewing the group chat.
- She needs to know, in one glance: am I owed or do I owe, who is next, and what changed.
- The primary action is adding the next expense; the secondary action is settling the next balance.
- Proof/content: live `get_dashboard` data for the seeded Baguio Trip, its people, and its real activity. No invented testimonials, totals, or charts.

## Constraints

- Must work at 1440, 768, and 390 with one equal outer margin and no clipped rows.
- WCAG 2.2 AA, 44px targets, visible focus, text-not-colour direction, reduced motion.
- PHP only, integer centavos, Asia/Manila. BayadPo never moves money.
- No gradients, glows, glass, icon KPI cards, sparklines, fake charts, lorem, or Splitwise trade dress.
- The app shell and tokens must extend to the later group, friend, expense, settle, and settings surfaces.

## Chosen direction and memorable moment

- Direction: **Pastel consumer**, user-pinned from the design-taste app sheet. Pale same-hue tiles, one 20px card radius, Manrope figures, quiet money polarity, each person a distinct hue.
- The face: the viewer's balance is the face — a large tabular figure with the centavos set smaller, inside the card that explains it.
- Memorable moment: the **settle-next split line** — two people on either side of an amount, with the direction written in words, not colour. It repeats in groups, friends, and later debt rows.
- Shell: the dealt icon rail was redrawn as a **240px labelled sidebar**: the product must name itself in the signed-in shell, and the four destinations need visible labels. The phone keeps the four-tab bottom bar, with the wordmark above the page title.

## Direction contract

**THESIS**: The home is a settlement desk, not an analytics dashboard. The viewer's gross position in the net direction and the single next payment lead; the KPI strip, chart, and greeting-first dashboard are refused.

**OWN-WORLD**: Ground `#f3f5f7`; white cards at a 20px radius with no shadow at rest; Manrope 400/500/600; pale person and group tiles whose ink is the dark of the same hue; near-black primary actions; cobalt only where data or selection needs it; a 240px labelled sidebar with the BayadPo wordmark and Settings at the foot; a four-tab bottom bar and a mobile wordmark on the phone.

**STORY**: Ada opens BayadPo and immediately reads “You're owed ₱1,634.01”, then sees the two-way breakdown name Ben and Cy. She recognises Baguio Trip and knows the last four things that happened. The settle card carries the next payment action; Add expense is the one primary action. If she owes instead, the same ticket says “You owe” and names the person to pay.

**FIRST VIEWPORT**: A 240px labelled sidebar and a 1120px canvas. One `h1` (“Your tab”) with a one-line greeting. A two-column hero: the balance ticket holding the 46px gross figure in the net direction, the two-way breakdown with names, and the Add expense action; beside it the settle-next card with the top person lines and Record payment at its foot. Below: groups, friends, four recent events. At 1440×900 the hero and all four block headers are visible.

**FORM**: Pastel consumer app sheet from the design-taste library, user-pinned; its dealt overview chart is replaced by the balance ticket + settle-next composition because this product's question is a payment, not a time series. The dealt icon rail is redrawn as a labelled sidebar so the product names itself and destinations stay legible. Position: the only direction considered after the user rejected the achromatic ledger.

seed: none (pinned)

Pin: The user chose **Pastel consumer** before the build; the direction sheet is seed 559498197 and the first-surface words are "balance ticket + settle-next split line". The roll was bypassed because the direction was pinned, not because a reference was unavailable.

**FINISH**: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Unresolved decisions

- Google OAuth is deferred until credentials exist; the UI says so plainly rather than showing a dead provider button.
- Expense composer and settle sheet are not part of this checkpoint. Their entry buttons must not pretend to save anything.
- Group detail, friend detail, and expense detail routes remain later work.
