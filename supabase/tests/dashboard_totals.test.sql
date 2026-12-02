\ir helpers.sql

begin;

select plan(4);

create temp table ctx (
  ada uuid,
  ben uuid,
  cy uuid,
  group_id uuid
);

insert into ctx
select
  tests.create_user('ada@dashboard.test', 'Ada', '00000000-0000-0000-0000-000000000101'),
  tests.create_user('ben@dashboard.test', 'Ben', '00000000-0000-0000-0000-000000000102'),
  tests.create_user('cy@dashboard.test', 'Cy', '00000000-0000-0000-0000-000000000103'),
  null::uuid;

update ctx
set group_id = tests.create_group(
  (select ada from ctx),
  'Dashboard totals',
  array[(select ben from ctx), (select cy from ctx)]
);

select tests.create_friendship((select ada from ctx), (select ben from ctx));

select tests.create_expense(
  (select group_id from ctx),
  (select ada from ctx),
  'Group dinner',
  10000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 10000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0),
    jsonb_build_object('user_id', (select cy from ctx), 'paid_share_minor', 0)
  )
);

select tests.create_expense(
  null,
  (select ada from ctx),
  'Direct coffee',
  1000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0)
  )
);

select is(
  (select net_minor from public.dashboard_totals((select ada from ctx))),
  7166::bigint,
  'dashboard net counts the group pair and direct pair once'
);

select is(
  (select owed_minor from public.dashboard_totals((select ada from ctx))),
  7166::bigint,
  'dashboard owed total is not doubled by the friend row'
);

select is(
  (select owing_minor from public.dashboard_totals((select ada from ctx))),
  0::bigint,
  'dashboard owing total stays zero when Ada is only owed'
);

select tests.authenticate_as((select ada from ctx));

select is(
  (public.get_dashboard() -> 'totals' ->> 'net_minor')::bigint,
  7166::bigint,
  'the dashboard totals match the balance function'
);

select * from finish();
rollback;
