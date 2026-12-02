# REA Capture Index

**Date**: 2026-11-30
**Account**: consenting owner's own Splitwise account
**Data**: disposable `REA Test` group with synthetic members and amounts
**Environment**: `C:\projects\bayadpo\docs\rea\setup.md`

This index references retained REA evidence by ID. It does not contain credentials, cookies, tokens,
personal email addresses, or copied Splitwise assets.

## Exported evidence bundle

`/home/cpm/.cache/bayadpo-rea-evidence/2026-11-30-splitwise`

- 10,660,931 bytes, 32 records
- Contains screenshots, accessibility, and page evidence
- Outside the repository; may contain personal data. Do not commit or share.

## Captures

| ID | Surface | Evidence | What it shows |
|---|---|---|---|
| E1 | Login page | `ev_27ac0f0654b38dca8013c9b61b92983855a7b33dba1b4d928c83e8bc7695dec9` (screenshot); `ev_0f22584de37cfab5fd36865f4c051e549f382b9feb71309117e777598b795ab0` (inspect) | Public login page; 453 DOM nodes, 184 accessibility nodes, 6 scripts |
| E2 | Group overview | `ev_32029577aa5aac076c0f9ba06e8927a7e81e3a2f14d27a1355e807a5019da660` (screenshot); `ev_7b9c4a459f497733a5ce6142cb430fffdb0bcda86e9e305eee603a256bfd36b4` (inspect) | `REA Test` group, four members, group balances, Add an expense, Settle up, printable summary, member invite field |
| E3 | Route tour | `ev_8364539c07d9882993d0e0157badbce22e8689f19e03dbe327f0bd4aaf79cbb7` | Screenshots and accessibility for All expenses (steps 8-9), Activity (10-11), Dashboard (12-13), Friend detail (16-17), Settings (18-19) |
| E4 | Settle up | `ev_22d89d00a202338cdc108bee1392b29ac08c17e1841fd9eb7e8435f47031ec63` | Record a cash payment, PayPal option, amount prefilled to ₱69.25, notes, Cancel/Save |
| E5 | Expense detail | `ev_48a584f587c01e7db64fb115396fc362d5e52d1efb7a0695426d8b308b4cfa8f` (screenshot); `ev_434c2abd986a2b4e4e14f6ce695dd4ef5378596779b4a51f89cd5b59fd4d9ce7` (full text) | `sisig` ₱500.00, paid by owner, owner owes ₱250.00, Sasuke owes ₱75.00, Sakura owes ₱75.00, Naruto owes ₱100.00; comments and edit |
| E6 | Exact split editor | `ev_201e732d28a4784f3fedf01e0e6fd7772004bad821b1d8ed4ffede791d3b165a` | Edit `sisig`: description, ₱500.00, paid by owner, split by exact amounts, inputs 250.00 / 100.00 / 75.00 / 75.00 |
| E7 | Equal split editor | `ev_c7fb8053034adb348295b3dde082066648b78c7495ce1e8cca0cece3f9679730` | Edit `ube mcflurry`: ₱364.00, split equally, ₱91.00/person |
| E8 | Equal split editor | `ev_6e2e4a968a43df8f5b6afa202ec0d84d83407d7845bc70e065942d49403ea664` | Edit `bff fries`: ₱159.00, split equally, ₱39.75/person |
| E9 | Daily expense limit | `ev_f9572dbeefcfd176a4618d28fa04d520d5ab137f50d99ba8b2b9932f32b780a0` (inspect); `ev_8b07a4d81da5f8218ee9ba642bbaa3cdd710ecfcd0f8ffed21b7f3b5194fb01c` (blocked action) | Upgrade modal: "You've reached your daily expense limit"; the add-expense link is blocked by the fullscreen ad iframe |

## Endpoint inventory observed

The authenticated app calls a JSON API under `/api/v3.0/` and serves the page shell from
`secure.splitwise.com`. Observed endpoints include:

- `GET /api/v3.0/get_main_data`
- `GET /api/v3.0/get_groups`
- `GET /api/v3.0/get_friends`
- `GET /api/v3.0/get_expenses?visible=true&order=date&limit=25`
- `GET /api/v3.0/get_expenses?...&group_id=...`
- `GET /api/v3.0/get_expenses?...&friend_id=...&group_id=0`
- `GET /api/v3.0/get_comments?expense_id=...`
- `GET /api/v3.0/get_notifications`
- `GET /api/v3.0/charts/expense_details?expense_id=...`
- `POST /api/v3.0/update_user/{id}`
- `POST /api/v3.0/events`

Response bodies and values were not retained; only method, URL, and request/response metadata were
observed. Request initiators are unavailable in scenario captures.

## Navigation inventory

- `#/dashboard`
- `#/activity`
- `#/all`
- `#/groups/{group_id}`
- `#/friends/{user_id}`
- `#add_bill` (modal)
- `#settle_up` / `#settle_up_form` (modal)
- `/expenses/{expense_id}` (detail route; the app also renders detail inline in the group page)
- `/account/settings`

## Gaps caused by the daily limit

- The normal Add expense form was not reachable; the app showed the daily-expense-limit upgrade modal.
- Percentage and share split editors were not observed. Only equal and exact-amount editors were
  confirmed through existing expenses.
- Multi-payer entry was not observed; the existing edit forms show the owner as the only payer.
- Settlement creation was not submitted; only the modal structure and prefilled amount were captured.
- Comment creation and edit history were not exercised.
- Cross-member edit/delete permissions remain unvalidated. The owner can edit an expense; the
  wiki-style rule for other members still needs a second account or an explicit product decision.

## Privacy notes

- The group uses synthetic members and amounts, but the owner's display name and one friend email
  appeared in the browser. They are intentionally omitted from this index.
- Keep evidence bundles outside Git if they contain personal data.
- No Splitwise source code, CSS, illustrations, copy, or trade dress is copied into the repository.
