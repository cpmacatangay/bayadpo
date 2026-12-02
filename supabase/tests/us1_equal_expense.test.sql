\ir helpers.sql

begin;

select plan(7);

create temp table ctx (
  ada uuid,
  ben uuid,
  cy uuid,
  group_id uuid,
  expense_id uuid
);

insert into ctx
select
  tests.create_user('ada@us1.test', 'Ada', '00000000-0000-0000-0000-000000000101'),
  tests.create_user('ben@us1.test', 'Ben', '00000000-0000-0000-0000-000000000102'),
  tests.create_user('cy@us1.test', 'Cy', '00000000-0000-0000-0000-000000000103'),
  null::uuid,
  null::uuid;

update ctx
set group_id = tests.create_group(
  (select ada from ctx),
  'Equal group',
  array[(select ben from ctx), (select cy from ctx)]
);

update ctx
set expense_id = tests.create_expense(
  (select group_id from ctx),
  (select ada from ctx),
  'Dinner',
  10000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 10000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0),
    jsonb_build_object('user_id', (select cy from ctx), 'paid_share_minor', 0)
  )
);

grant select on ctx to authenticated;

select tests.reset_auth();

select is(
  (select net_minor from public.group_net((select group_id from ctx)) where user_id = (select ada from ctx)),
  6666::bigint,
  'the payer is owed two equal shares'
);

select is(
  (select net_minor from public.group_net((select group_id from ctx)) where user_id = (select ben from ctx)),
  (-3333)::bigint,
  'the second member owes one share'
);

select is(
  (select net_minor from public.group_net((select group_id from ctx)) where user_id = (select cy from ctx)),
  (-3333)::bigint,
  'the third member owes one share'
);

select is(
  (select sum(net_minor)::bigint from public.group_net((select group_id from ctx))),
  0::bigint,
  'group nets stay zero-sum'
);

select is(
  (
    select owed_share_minor
    from public.expense_participants
    where expense_id = (select expense_id from ctx) and user_id = (select ada from ctx)
  ),
  3334::bigint,
  'the payer receives the deterministic final centavo'
);

select is(
  (select count(*) from public.expenses where group_id = (select group_id from ctx)),
  1::bigint,
  'the expense is attached to the group'
);

select tests.authenticate_as((select ada from ctx));

select throws_ok(
  format(
    'select public.update_expense(%L, 99, %L::jsonb)',
    (select expense_id from ctx),
    '{}'
  ),
  'P0001',
  'stale_version',
  'an old version cannot overwrite a newer expense'
);

select * from finish();
rollback;
