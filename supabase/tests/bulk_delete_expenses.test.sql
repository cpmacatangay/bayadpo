\ir helpers.sql

begin;

select plan(7);

create temp table ctx (
  ada uuid,
  ben uuid,
  cy uuid,
  group_id uuid,
  one uuid,
  two uuid,
  three uuid
);

insert into ctx
select
  tests.create_user('ada@bulk-delete.test', 'Ada', '00000000-0000-0000-0000-000000000301'),
  tests.create_user('ben@bulk-delete.test', 'Ben', '00000000-0000-0000-0000-000000000302'),
  tests.create_user('cy@bulk-delete.test', 'Cy', '00000000-0000-0000-0000-000000000303'),
  null::uuid,
  null::uuid,
  null::uuid,
  null::uuid;

update ctx
set group_id = tests.create_group(
  (select ada from ctx),
  'Bulk delete group',
  array[(select ben from ctx)]
);

update ctx
set one = tests.create_expense(
  (select group_id from ctx),
  (select ada from ctx),
  'Dinner',
  1000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0)
  )
);

update ctx
set two = tests.create_expense(
  (select group_id from ctx),
  (select ada from ctx),
  'Taxi',
  2000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 2000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0)
  )
);

update ctx
set three = tests.create_expense(
  (select group_id from ctx),
  (select ada from ctx),
  'Snacks',
  3000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 3000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0)
  )
);

grant select on ctx to authenticated;

select tests.authenticate_as((select ada from ctx));

select is(
  public.delete_expenses(array[(select one from ctx), (select two from ctx)]),
  2,
  'bulk delete returns the number of deleted expenses'
);

select tests.reset_auth();

select is(
  (
    select count(*) from public.expenses
    where id in ((select one from ctx), (select two from ctx))
      and deleted_at is not null
  ),
  2::bigint,
  'selected expenses are soft-deleted'
);

select is(
  (
    select count(*) from public.expenses
    where id = (select three from ctx) and deleted_at is null
  ),
  1::bigint,
  'an unselected expense stays'
);

select tests.authenticate_as((select ada from ctx));

select throws_ok(
  format(
    'select public.delete_expenses(array[%L, %L]::uuid[])',
    (select three from ctx),
    gen_random_uuid()
  ),
  'P0001',
  'not_found',
  'a missing expense rolls back the whole batch'
);

select is(
  (
    select count(*) from public.expenses
    where id = (select three from ctx) and deleted_at is null
  ),
  1::bigint,
  'the remaining expense is untouched after the failed batch'
);

select tests.authenticate_as((select cy from ctx));

select throws_ok(
  format('select public.delete_expenses(array[%L]::uuid[])', (select three from ctx)),
  'P0001',
  'not_found',
  'a non-member cannot bulk delete a group expense'
);

select tests.reset_auth();

select is(
  (
    select count(*) from public.expenses
    where id = (select three from ctx) and deleted_at is null
  ),
  1::bigint,
  'the expense stays after the non-member attempt'
);

select * from finish();
rollback;
