\ir helpers.sql

begin;

select plan(13);

create temp table ctx (
  ada uuid,
  ben uuid,
  cy uuid,
  group_id uuid,
  group_expense uuid,
  direct_expense uuid
);

insert into ctx
select
  tests.create_user('ada@settlements.test', 'Ada', '00000000-0000-0000-0000-000000000201'),
  tests.create_user('ben@settlements.test', 'Ben', '00000000-0000-0000-0000-000000000202'),
  tests.create_user('cy@settlements.test', 'Cy', '00000000-0000-0000-0000-000000000203'),
  null::uuid,
  null::uuid,
  null::uuid;

select tests.create_friendship((select ada from ctx), (select ben from ctx));

update ctx
set group_id = tests.create_group(
  (select ada from ctx),
  'Settlement group',
  array[(select ben from ctx), (select cy from ctx)]
);

update ctx
set group_expense = tests.create_expense(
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

update ctx
set direct_expense = tests.create_expense(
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

grant select on ctx to authenticated;

select tests.authenticate_as((select ada from ctx));

create temp table group_settlement as
select public.create_settlement(
  (select ben from ctx),
  (select ada from ctx),
  2000,
  (select group_id from ctx),
  '2026-11-30',
  'Cash'
) as payload;

select is(
  (select (payload #>> '{my_net_minor}')::bigint from group_settlement),
  4666::bigint,
  'Ada group net drops after Ben records a payment'
);

select is(
  (
    select count(*) from public.settlements
    where group_id = (select group_id from ctx) and amount_minor = 2000 and deleted_at is null
  ),
  1::bigint,
  'the group settlement row is stored'
);

select throws_ok(
  format(
    'select public.create_settlement(%L, %L, 1000, %L, %L, null)',
    (select ada from ctx),
    (select ben from ctx),
    (select group_id from ctx),
    '2026-11-30'
  ),
  'P0001',
  'validation_failed',
  'the wrong group direction is rejected'
);

select throws_ok(
  format(
    'select public.create_settlement(%L, %L, 999999, %L, %L, null)',
    (select ben from ctx),
    (select ada from ctx),
    (select group_id from ctx),
    '2026-11-30'
  ),
  'P0001',
  'validation_failed',
  'overpaying a group balance is rejected'
);

select is(
  (
    select (public.get_friend((select ben from ctx)) #>> '{direct_net_minor}')::bigint
  ),
  500::bigint,
  'friend detail exposes the direct non-group balance'
);

select is(
  (
    select (public.get_friend((select ben from ctx)) #>> '{friend,net_minor}')::bigint
  ),
  1833::bigint,
  'friend detail combines group and direct balances after a group payment'
);

select is(
  (
    select count(*)
    from jsonb_array_elements(
      public.get_settle_options((select ben from ctx)) -> 'contexts'
    ) context
  ),
  2::bigint,
  'settle options list the direct and group balances'
);

select is(
  (
    select (context ->> 'amount_minor')::bigint
    from jsonb_array_elements(
      public.get_settle_options((select ben from ctx)) -> 'contexts'
    ) context
    where context ->> 'kind' = 'group'
  ),
  1333::bigint,
  'the group settle option uses the post-payment pairwise balance'
);

create temp table direct_settlement as
select public.create_settlement(
  (select ben from ctx),
  (select ada from ctx),
  500,
  null,
  '2026-11-30',
  'Coffee payment'
) as payload;

select is(
  (select (payload #>> '{direct_net_minor}')::bigint from direct_settlement),
  0::bigint,
  'a full direct settlement clears the direct balance'
);

select is(
  (
    select count(*) from public.settlements
    where group_id is null and amount_minor = 500 and deleted_at is null
  ),
  1::bigint,
  'the direct settlement row is stored'
);

create temp table undo_payload as
select public.delete_settlement((
  select id from public.settlements
  where group_id is null and amount_minor = 500 and deleted_at is null
  limit 1
)) as payload;

select is(
  (select (payload #>> '{direct_net_minor}')::bigint from undo_payload),
  500::bigint,
  'undo restores the direct balance'
);

select is(
  (
    select (
      select (context ->> 'amount_minor')::bigint
      from jsonb_array_elements(
        public.get_settle_options((select ben from ctx)) -> 'contexts'
      ) context
      where context ->> 'kind' = 'direct'
    )
  ),
  500::bigint,
  'undo restores the direct settle option'
);

select tests.authenticate_as((select cy from ctx));

select throws_ok(
  format(
    'select public.delete_settlement(%L)',
    (
      select id from public.settlements
      where group_id = (select group_id from ctx) and amount_minor = 2000 and deleted_at is null
      limit 1
    )
  ),
  'P0001',
  'forbidden',
  'a non-party cannot undo another pair''s settlement'
);

select * from finish();
rollback;
