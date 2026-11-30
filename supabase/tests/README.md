# Database Tests

BayadPo uses pgTAP through the Supabase CLI. Tests run against the local Supabase stack and roll back
their data.

## Run

```bash
npm run test:db
```

Equivalent:

```bash
npx supabase test db \
  supabase/tests/money_vectors.test.sql \
  supabase/tests/invariants.test.sql \
  supabase/tests/access.test.sql
```

The helper file is included by each test with `\ir helpers.sql`; it is intentionally not passed as a
test file because it has no pgTAP plan.

## Helpers

`helpers.sql` creates the `tests` schema and:

- `tests.create_user(email, name, id?)` — inserts an auth user and lets the profile trigger create the
  profile.
- `tests.create_friendship(a, b)` — canonical friendship row.
- `tests.create_group(owner, name, members[])` — group, owner, and active members.
- `tests.create_expense(group, creator, description, cost, method, participants, date?)` — expense and
  participant rows using the production share engine.
- `tests.create_settlement(group, from, to, amount, created_by, date?)` — settlement row.
- `tests.authenticate_as(user)` — sets `request.jwt.claims` and switches the local role to
  `authenticated`.
- `tests.authenticate_anon()` — switches to `anon` for public preview tests.
- `tests.reset_auth()` — resets the role and claims.

Temporary tables are owned by the test role (`postgres`). When a test switches to `authenticated` or
`anon`, grant `select` on those temp tables to the new role first.

## Coverage

- `money_vectors.test.sql` — equal, exact, percentage, and share allocation; one-cent remainders;
  invalid split rejection.
- `invariants.test.sql` — paid/owed sums, participant bounds, percentage/share validation, group
  member limit, settlement constraints, soft-delete exclusion, client-request idempotency, owner
  self-removal block.
- `access.test.sql` — group and expense isolation, profile isolation, invite-table denial, account
  lookup error, anonymous preview, invite acceptance, post-join access.

## Notes

- Every test runs in a transaction and ends with `rollback`.
- `tests.create_expense` bypasses RPC relationship checks so the schema can be tested directly; the
  RPC paths are covered by `scripts/dev-smoke.py`.
- Do not run these tests against a remote production project. They create and roll back auth users.
