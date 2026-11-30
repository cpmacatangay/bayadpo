# REA Research Plan: BayadPo Core MVP

**Feature**: `001-bayadpo-core` | **Created**: 2026-11-30

This plan is a **Phase 0 gate**. Complete R1-R6 before T001. It validates the product assumptions that
the spec cannot prove on its own, especially wiki-style group editing and settlement behavior. It is
observation-only: no Splitwise API, no copied assets, no credentials in the repository.

## R1 - Prepare the WSL browser

- Install Google Chrome for Linux in WSL. Playwright's bundled Chromium installer rejects Ubuntu 26.04,
  so the capture browser and E2E tests use the system Chrome (`channel: 'chrome'`).
- Launch a dedicated headful Chrome with CDP on `127.0.0.1:9222`, a disposable profile, `--no-sandbox`
  for this local WSL session, and `--remote-allow-origins=*`.
- Confirm `http://127.0.0.1:9222/json/version` responds from inside WSL.
- Record the exact launch command in `docs/rea/setup.md`.

## R2 - Create synthetic test data

- Use the consenting user's own Splitwise account.
- Create a disposable group named `REA Test` with three fake members and fake emails.
- Add expenses covering equal, exact, percentage, and share splits.
- Add a multi-payer expense, a settlement, a comment, and an edited expense.
- Do not use real friends, real amounts, or personal data.

## R3 - Capture the workflows

Capture these screens and flows with REA:

1. Dashboard: totals, groups, friends, recent activity.
2. Group: balances, expenses, totals, members, simplify-debts state.
3. Add expense: equal, exact, percentage, shares, multiple payers, currency/category.
4. Expense detail: split breakdown, comments, history.
5. Settle up: group and direct-friend contexts, amount cap, undo.
6. Friends: list, detail, add friend, cross-group balance.
7. Groups: create, invite link, add/remove member, archive.
8. Activity and settings.

For each screen use `inspect_web_page` with accessibility text, JSON body shapes, storage keys, and an
observation window; use `capture_web_screenshot`; run `analyze_web_bundle` once for routes and endpoints.

## R4 - Export evidence

- Export an evidence bundle.
- Write `docs/rea/capture-index.md` with screen, endpoint, evidence id, and the behavior it proves.
- Keep raw captures out of Git if they contain personal data.

## R5 - Validate the risky assumptions

- Confirm who may edit/delete a group expense. The spec assumes wiki-style editing by any active member.
- Confirm the settlement cap behavior and whether a settlement can be recorded by either party.
- Confirm original vs simplified debts and the effect of the toggle.
- Confirm equal/percentage/share rounding for a cost that does not divide evenly.
- Confirm direct friend expense visibility and whether a non-group participant can see the other
  participant's email.
- Confirm that group members cannot read invitee emails.

## R6 - Update the spec and parity notes

- If an observed rule differs from the spec, update `spec.md`, `plan.md`, `data-model.md`,
  `contracts/api.md`, and `tasks.md` before implementation.
- Record intentional differences in `docs/rea/parity-notes.md`.
- Do not copy Splitwise code, CSS, illustrations, copy, or trade dress.

## Status 2026-11-30

- **R1 complete:** Google Chrome 158 in WSL, CDP on `127.0.0.1:9222`, setup recorded in
  `docs/rea/setup.md`.
- **R2 complete:** `REA Test` group with four members and four expenses; the daily expense limit
  prevented additional records.
- **R3 complete for available surfaces:** group, all expenses, activity, dashboard, friend detail,
  settings, expense detail, exact/equal edit forms, and settle modal. The normal Add expense form was
  blocked by the daily limit.
- **R4 complete:** evidence bundle exported to
  `/home/cpm/.cache/bayadpo-rea-evidence/2026-11-30-splitwise` outside Git.
- **R5 partial:** equal and exact splits validated; percentage/share splits, multi-payer settlement
  cap, and cross-member editing were not observed.
- **R6 partial:** `docs/rea/capture-index.md` and `docs/rea/parity-notes.md` are drafted; the spec is
  unchanged pending the editing-permission decision.

**Decision 2026-11-30:** The project owner explicitly accepted wiki-style group editing as the product
rule: any active group member may edit or delete a group expense. The missing percentage/share and
multi-payer captures are accepted as documented spec assumptions and must be covered by the deterministic
split tests. The Phase 0 gate is satisfied for implementation.

## Exit criteria

- [x] R1-R6 complete for the available account, with missing captures explicitly accepted as spec assumptions.
- [x] Wiki-style editing is accepted as an explicit product decision (2026-11-30).
- [ ] Settlement cap and direction were not exercised; implement the spec cap and test it.
- [ ] Percentage/share rounding was not captured; cover it with the deterministic spec vectors.
- [ ] Invitee email privacy was not exercised live; enforce the RPC-only invite access in SQL.
- [x] `docs/rea/capture-index.md` references only redacted evidence.
