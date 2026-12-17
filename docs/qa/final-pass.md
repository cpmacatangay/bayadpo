# Final Pass

Date: 2026-11-30

## Automated verification

| Check                 | Result                                                        |
| --------------------- | ------------------------------------------------------------- |
| `npm run typecheck`   | pass                                                          |
| `npm run lint`        | pass, 0 warnings                                              |
| `npm test`            | 53 tests pass                                                 |
| `npm run test:db`     | 127 pgTAP assertions pass                                     |
| `npm run build`       | pass, no chunk-size warning                                   |
| `npx playwright test` | 16 tests pass                                                 |
| axe-core              | 0 violations across 17 scans                                  |
| responsive audit      | 40 page/width combinations, 0 overflow, 0 controls under 44px |

## Two-user journey covered by Playwright

1. Ada signs in and creates a group with Ben.
2. Ben opens the group in a second browser context.
3. Ada adds an equal expense.
4. Ben sees the expense through the 2-second live refetch without a manual reload.
5. Ada opens the group, sees the pairwise debt, records a settlement, and sees “All square”.
6. Ada undoes the settlement and the balance returns.
7. Ada opens the expense, adds a comment, deletes it, then deletes the expense.
8. Ada creates an invite, Cy joins in a third browser context, and Ada archives the group.

The test cleans up after itself, but its activity events remain in the developer database until the
next reset. Run `npx supabase db reset && npm run seed:demo` before a demo or screenshot pass.

Settlements are recorded against the original pairwise balance. The simplified group view is a
recommendation only, so recording a simplified transfer can never overpay the person shown.

## Manual gaps

- Google OAuth: the button and Supabase redirect are covered by Playwright; the real consent screen
  still needs a staging smoke test with provider credentials.
- Apple sign-in: deferred until the native-iOS milestone.
- Account closure: the gate and blocker UI are tested; the destructive Edge Function was not run
  against the demo seed.
- Screen-reader review with VoiceOver/NVDA remains manual.
- A 20-member/500-expense browser fixture is built (`scripts/perf-fixture.mjs`,
  `scripts/perf-browser.mjs`) and recorded in `performance-review.md`; the group-mount long task is
  still open.
