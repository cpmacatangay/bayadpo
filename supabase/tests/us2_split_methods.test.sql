\ir helpers.sql

begin;

select plan(10);

create temp table ctx (
  ada uuid,
  ben uuid,
  cy uuid,
  group_id uuid
);

insert into ctx
select
  tests.create_user('ada@us2.test', 'Ada', '00000000-0000-0000-0000-000000000111'),
  tests.create_user('ben@us2.test', 'Ben', '00000000-0000-0000-0000-000000000112'),
  tests.create_user('cy@us2.test', 'Cy', '00000000-0000-0000-0000-000000000113'),
  null::uuid;

update ctx
set group_id = tests.create_group(
  (select ada from ctx),
  'Split methods',
  array[(select ben from ctx), (select cy from ctx)]
);

grant select on ctx to authenticated;
select tests.authenticate_as((select ada from ctx));

create temp table exact_expense as
select public.create_expense(jsonb_build_object(
  'group_id', (select group_id from ctx),
  'description', 'Exact dinner',
  'expense_date', '2026-11-30',
  'cost_minor', 1000,
  'currency_code', 'PHP',
  'split_method', 'exact',
  'client_request_id', gen_random_uuid(),
  'participants', jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000, 'owed_share_minor', 400),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0, 'owed_share_minor', 600)
  )
)) as payload;

select is(
  (
    select (p ->> 'owed_share_minor')::bigint
    from jsonb_array_elements((select payload -> 'participants' from exact_expense)) p
    where p ->> 'user_id' = (select ben from ctx)::text
  ),
  600::bigint,
  'exact shares are stored as typed'
);

create temp table percent_expense as
select public.create_expense(jsonb_build_object(
  'group_id', (select group_id from ctx),
  'description', 'Percent dinner',
  'expense_date', '2026-11-30',
  'cost_minor', 1000,
  'currency_code', 'PHP',
  'split_method', 'percent',
  'client_request_id', gen_random_uuid(),
  'participants', jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000, 'split_value', 3333),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0, 'split_value', 6667)
  )
)) as payload;

select is(
  (
    select (p ->> 'owed_share_minor')::bigint
    from jsonb_array_elements((select payload -> 'participants' from percent_expense)) p
    where p ->> 'user_id' = (select ada from ctx)::text
  ),
  333::bigint,
  'percent splits use basis points and floor division'
);

select is(
  (
    select (p ->> 'owed_share_minor')::bigint
    from jsonb_array_elements((select payload -> 'participants' from percent_expense)) p
    where p ->> 'user_id' = (select ben from ctx)::text
  ),
  667::bigint,
  'the percent remainder goes to the larger fraction'
);

create temp table shares_expense as
select public.create_expense(jsonb_build_object(
  'group_id', (select group_id from ctx),
  'description', 'Shares dinner',
  'expense_date', '2026-11-30',
  'cost_minor', 1000,
  'currency_code', 'PHP',
  'split_method', 'shares',
  'client_request_id', gen_random_uuid(),
  'participants', jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000, 'split_value', 1),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0, 'split_value', 2)
  )
)) as payload;

select is(
  (
    select (p ->> 'owed_share_minor')::bigint
    from jsonb_array_elements((select payload -> 'participants' from shares_expense)) p
    where p ->> 'user_id' = (select ben from ctx)::text
  ),
  667::bigint,
  'share weights allocate proportionally'
);

select throws_ok(
  format(
    'select public.create_expense(%L::jsonb)',
    jsonb_build_object(
      'group_id', (select group_id from ctx),
      'description', 'Bad percent',
      'expense_date', '2026-11-30',
      'cost_minor', 1000,
      'currency_code', 'PHP',
      'split_method', 'percent',
      'client_request_id', gen_random_uuid(),
      'participants', jsonb_build_array(
        jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000, 'split_value', 5000),
        jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0, 'split_value', 4000)
      )
    )::text
  ),
  'P0001',
  'validation_failed',
  'percentages must sum to 10000 basis points'
);

select throws_ok(
  format(
    'select public.create_expense(%L::jsonb)',
    jsonb_build_object(
      'group_id', (select group_id from ctx),
      'description', 'Bad exact',
      'expense_date', '2026-11-30',
      'cost_minor', 1000,
      'currency_code', 'PHP',
      'split_method', 'exact',
      'client_request_id', gen_random_uuid(),
      'participants', jsonb_build_array(
        jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000, 'owed_share_minor', 400),
        jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0, 'owed_share_minor', 500)
      )
    )::text
  ),
  'P0001',
  'validation_failed',
  'exact amounts must sum to the cost'
);

select throws_ok(
  format(
    'select public.create_expense(%L::jsonb)',
    jsonb_build_object(
      'group_id', (select group_id from ctx),
      'description', 'Zero shares',
      'expense_date', '2026-11-30',
      'cost_minor', 1000,
      'currency_code', 'PHP',
      'split_method', 'shares',
      'client_request_id', gen_random_uuid(),
      'participants', jsonb_build_array(
        jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000, 'split_value', 1),
        jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0, 'split_value', 0)
      )
    )::text
  ),
  'P0001',
  'validation_failed',
  'zero share weights are rejected'
);

select throws_ok(
  format(
    'select public.create_expense(%L::jsonb)',
    jsonb_build_object(
      'group_id', (select group_id from ctx),
      'description', 'Bad paid total',
      'expense_date', '2026-11-30',
      'cost_minor', 1000,
      'currency_code', 'PHP',
      'split_method', 'equal',
      'client_request_id', gen_random_uuid(),
      'participants', jsonb_build_array(
        jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 500),
        jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 400)
      )
    )::text
  ),
  'P0001',
  'validation_failed',
  'paid shares must sum to the cost'
);

select is(
  (
    select count(*)
    from public.expenses
    where group_id = (select group_id from ctx)
      and split_method in ('exact', 'percent', 'shares')
  ),
  3::bigint,
  'all three advanced split methods were stored'
);

create temp table shares_id as
select (payload -> 'expense' ->> 'id')::uuid as id from shares_expense;

select is(
  (
    select sum(owed_share_minor)::bigint
    from public.expense_participants
    where expense_id = (select id from shares_id)
  ),
  1000::bigint,
  'stored shares still add up to the cost'
);

select * from finish();
rollback;
