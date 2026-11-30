# States Audit

Date: 2026-11-30

| Surface           | Loading          | Empty                                                  | Error                                      | Offline                        | Pending                            | Special                                             |
| ----------------- | ---------------- | ------------------------------------------------------ | ------------------------------------------ | ------------------------------ | ---------------------------------- | --------------------------------------------------- |
| Sign in / sign up | Loading screen   | —                                                      | Role-alert summary, focus moved, form kept | Network error message          | Button progress                    | Demo sign-in in dev                                 |
| Home              | Skeleton         | No groups / no friends / no activity empty states      | Error card with retry                      | Offline strip with last data   | Refresh spinner                    | Refresh warning after a failed live refetch         |
| Friends           | Skeleton         | No friends with Add friend action                      | Error card with retry                      | Offline strip                  | —                                  | Add friend sheet errors                             |
| Friend detail     | Skeleton         | No shared groups / expenses / payments / activity copy | Error card with back link                  | Offline strip                  | Settle / remove pending            | Remove disabled while a balance is open             |
| Group detail      | Skeleton         | No debts / expenses / payments / activity copy         | Error card with retry                      | Offline strip                  | Settle / member / settings pending | Archived groups leave active lists                  |
| Expense composer  | Skeleton         | No groups or friends                                   | Error card with retry, group error         | Writes disabled with a message | Saving label                       | Stale-version dialog with reload                    |
| Expense detail    | Skeleton         | No comments / no payments / no history                 | Error card with back link                  | Offline strip                  | Delete pending                     | Author-only comment delete                          |
| Settle sheet      | Loading balances | No settleable balance                                  | Inline error                               | —                              | Recording label                    | Overpayment and wrong direction named by the server |
| Group settings    | —                | —                                                      | Inline error                               | —                              | Saving / archiving                 | Archive confirmation; owner-only controls           |
| Invite sheet      | —                | —                                                      | Inline error                               | —                              | Creating / rotating                | Expiry shown; old link revoked                      |
| Settings          | —                | —                                                      | Inline name error / closure error          | —                              | Saving / signing out               | Closure blockers listed                             |
| Activity          | Skeleton         | Nothing yet                                            | Error card with retry                      | Offline strip                  | Load older pending                 | Newest first; cursor pagination                     |
| Join group        | Skeleton         | —                                                      | Expired/revoked invite                     | —                              | Joining                            | Already-member link                                 |

## Notes

- Offline writes are blocked; the app never pretends a save succeeded.
- Deleted expenses and undone settlements stay in activity history.
- The composer keeps all four split methods visible but only submits the selected method.
- The settle sheet pre-fills the full outstanding amount and refuses more than the server allows.
