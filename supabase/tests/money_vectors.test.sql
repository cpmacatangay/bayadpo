\ir helpers.sql

begin;

select plan(17);

create temp table ctx (
  ada uuid,
  ben uuid,
  cy uuid
);

insert into ctx
select
  tests.create_user('ada@money.test', 'Ada', '00000000-0000-0000-0000-000000000001'),
  tests.create_user('ben@money.test', 'Ben', '00000000-0000-0000-0000-000000000002'),
  tests.create_user('cy@money.test', 'Cy', '00000000-0000-0000-0000-000000000003');

create temp table equal_shares as
select * from public.compute_expense_shares(
  10000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 10000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0),
    jsonb_build_object('user_id', (select cy from ctx), 'paid_share_minor', 0)
  )
);

select is((select owed_share_minor from equal_shares where user_id = (select ada from ctx)), 3334::bigint, 'equal remainder goes to the lowest user id');
select is((select owed_share_minor from equal_shares where user_id = (select ben from ctx)), 3333::bigint, 'equal second share');
select is((select owed_share_minor from equal_shares where user_id = (select cy from ctx)), 3333::bigint, 'equal third share');
select is((select sum(owed_share_minor)::bigint from equal_shares), 10000::bigint, 'equal shares sum to cost');
select is((select sum(paid_share_minor)::bigint from equal_shares), 10000::bigint, 'equal paid shares sum to cost');

create temp table exact_shares as
select * from public.compute_expense_shares(
  10000,
  'exact',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 10000, 'owed_share_minor', 5000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0, 'owed_share_minor', 3000),
    jsonb_build_object('user_id', (select cy from ctx), 'paid_share_minor', 0, 'owed_share_minor', 2000)
  )
);

select is((select owed_share_minor from exact_shares where user_id = (select ada from ctx)), 5000::bigint, 'exact first share');
select is((select owed_share_minor from exact_shares where user_id = (select ben from ctx)), 3000::bigint, 'exact second share');
select is((select owed_share_minor from exact_shares where user_id = (select cy from ctx)), 2000::bigint, 'exact third share');

create temp table percent_shares as
select * from public.compute_expense_shares(
  10000,
  'percent',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 10000, 'split_value', 5000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0, 'split_value', 3000),
    jsonb_build_object('user_id', (select cy from ctx), 'paid_share_minor', 0, 'split_value', 2000)
  )
);

select is((select owed_share_minor from percent_shares where user_id = (select ada from ctx)), 5000::bigint, 'percent first share');
select is((select owed_share_minor from percent_shares where user_id = (select ben from ctx)), 3000::bigint, 'percent second share');
select is((select owed_share_minor from percent_shares where user_id = (select cy from ctx)), 2000::bigint, 'percent third share');

create temp table share_shares as
select * from public.compute_expense_shares(
  10000,
  'shares',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 10000, 'split_value', 1),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0, 'split_value', 2),
    jsonb_build_object('user_id', (select cy from ctx), 'paid_share_minor', 0, 'split_value', 3)
  )
);

select is((select owed_share_minor from share_shares where user_id = (select ada from ctx)), 1667::bigint, 'share first amount');
select is((select owed_share_minor from share_shares where user_id = (select ben from ctx)), 3333::bigint, 'share second amount');
select is((select owed_share_minor from share_shares where user_id = (select cy from ctx)), 5000::bigint, 'share third amount');

select throws_ok(
  format(
    'select * from public.compute_expense_shares(10000, ''exact'', %L::jsonb)',
    jsonb_build_array(
      jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 10000, 'owed_share_minor', 4000),
      jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0, 'owed_share_minor', 3000),
      jsonb_build_object('user_id', (select cy from ctx), 'paid_share_minor', 0, 'owed_share_minor', 2000)
    )::text
  ),
  'P0001',
  'validation_failed',
  'exact amounts that do not sum are rejected'
);

select throws_ok(
  format(
    'select * from public.compute_expense_shares(10000, ''percent'', %L::jsonb)',
    jsonb_build_array(
      jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 10000, 'split_value', 5000),
      jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0, 'split_value', 3000),
      jsonb_build_object('user_id', (select cy from ctx), 'paid_share_minor', 0, 'split_value', 1999)
    )::text
  ),
  'P0001',
  'validation_failed',
  'percentages that do not sum to 10000 are rejected'
);

select throws_ok(
  format(
    'select * from public.compute_expense_shares(10000, ''shares'', %L::jsonb)',
    jsonb_build_array(
      jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 10000, 'split_value', 0),
      jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0, 'split_value', 1),
      jsonb_build_object('user_id', (select cy from ctx), 'paid_share_minor', 0, 'split_value', 1)
    )::text
  ),
  'P0001',
  'validation_failed',
  'zero share weights are rejected'
);

select * from finish();
rollback;
