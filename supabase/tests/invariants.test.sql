\ir helpers.sql

begin;

select plan(14);

create temp table ctx (
  ada uuid,
  ben uuid,
  cy uuid,
  group_id uuid
);

insert into ctx
select
  tests.create_user('ada@invariants.test', 'Ada', '00000000-0000-0000-0000-000000000011'),
  tests.create_user('ben@invariants.test', 'Ben', '00000000-0000-0000-0000-000000000012'),
  tests.create_user('cy@invariants.test', 'Cy', '00000000-0000-0000-0000-000000000013'),
  null::uuid;

update ctx
set group_id = tests.create_group(
  (select ada from ctx),
  'Invariant group',
  array[(select ben from ctx), (select cy from ctx)]
);

create temp table valid_expense as
select tests.create_expense(
  (select group_id from ctx),
  (select ada from ctx),
  'Valid',
  1000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0),
    jsonb_build_object('user_id', (select cy from ctx), 'paid_share_minor', 0)
  )
) as id;

select is(
  (select count(*) from public.expense_participants where expense_id = (select id from valid_expense)),
  3::bigint,
  'valid expense has three participants'
);
select is(
  (select sum(paid_share_minor)::bigint from public.expense_participants where expense_id = (select id from valid_expense)),
  1000::bigint,
  'valid paid shares sum to cost'
);
select is(
  (select sum(owed_share_minor)::bigint from public.expense_participants where expense_id = (select id from valid_expense)),
  1000::bigint,
  'valid owed shares sum to cost'
);

select throws_ok(
  format($sql$
    with bad_paid as (
      insert into public.expenses
        (group_id, description, cost_minor, split_method, created_by, updated_by, client_request_id)
      values (%L, 'Bad paid', 1000, 'equal', %L, %L, gen_random_uuid())
      returning id
    )
    insert into public.expense_participants (expense_id, user_id, paid_share_minor, owed_share_minor)
    select bad_paid.id, p.user_id, p.paid, p.owed
    from bad_paid
    cross join (values
      (%L::uuid, 900::bigint, 500::bigint),
      (%L::uuid, 0::bigint, 500::bigint)
    ) as p(user_id, paid, owed);

    set constraints all immediate;
  $sql$,
    (select group_id from ctx),
    (select ada from ctx),
    (select ada from ctx),
    (select ada from ctx),
    (select ben from ctx)
  ),
  'P0001',
  'validation_failed',
  'paid shares that do not sum to cost are rejected'
);

select throws_ok(
  format($sql$
    with bad_count as (
      insert into public.expenses
        (group_id, description, cost_minor, split_method, created_by, updated_by, client_request_id)
      values (%L, 'One participant', 1000, 'equal', %L, %L, gen_random_uuid())
      returning id
    )
    insert into public.expense_participants (expense_id, user_id, paid_share_minor, owed_share_minor)
    select bad_count.id, %L, 1000, 1000 from bad_count;

    set constraints all immediate;
  $sql$,
    (select group_id from ctx),
    (select ada from ctx),
    (select ada from ctx),
    (select ada from ctx)
  ),
  'P0001',
  'validation_failed',
  'fewer than two participants are rejected'
);

create temp table many as
select tests.create_user('limit' || g || '@invariants.test', 'Limit ' || g) as id
from generate_series(1, 21) g;

select throws_ok(
  format($sql$
    with too_many as (
      insert into public.expenses
        (group_id, description, cost_minor, split_method, created_by, updated_by, client_request_id)
      values (%L, 'Too many participants', 2100, 'equal', %L, %L, gen_random_uuid())
      returning id
    )
    insert into public.expense_participants (expense_id, user_id, paid_share_minor, owed_share_minor)
    select
      too_many.id,
      m.id,
      case when row_number() over (order by m.id) = 1 then 2100 else 0 end,
      100
    from too_many
    cross join many m;

    set constraints all immediate;
  $sql$,
    (select group_id from ctx),
    (select ada from ctx),
    (select ada from ctx)
  ),
  'P0001',
  'validation_failed',
  'more than twenty participants are rejected'
);

select throws_ok(
  format($sql$
    with bad_percent as (
      insert into public.expenses
        (group_id, description, cost_minor, split_method, created_by, updated_by, client_request_id)
      values (%L, 'Bad percent', 1000, 'percent', %L, %L, gen_random_uuid())
      returning id
    )
    insert into public.expense_participants
      (expense_id, user_id, paid_share_minor, owed_share_minor, split_value)
    select bad_percent.id, p.user_id, p.paid, p.owed, p.split
    from bad_percent
    cross join (values
      (%L::uuid, 1000::bigint, 500::bigint, 5000::bigint),
      (%L::uuid, 0::bigint, 500::bigint, 4000::bigint)
    ) as p(user_id, paid, owed, split);

    set constraints all immediate;
  $sql$,
    (select group_id from ctx),
    (select ada from ctx),
    (select ada from ctx),
    (select ada from ctx),
    (select ben from ctx)
  ),
  'P0001',
  'validation_failed',
  'percentages that do not sum to 10000 are rejected'
);

select throws_ok(
  format($sql$
    with bad_shares as (
      insert into public.expenses
        (group_id, description, cost_minor, split_method, created_by, updated_by, client_request_id)
      values (%L, 'Bad shares', 1000, 'shares', %L, %L, gen_random_uuid())
      returning id
    )
    insert into public.expense_participants
      (expense_id, user_id, paid_share_minor, owed_share_minor, split_value)
    select bad_shares.id, p.user_id, p.paid, p.owed, p.split
    from bad_shares
    cross join (values
      (%L::uuid, 1000::bigint, 500::bigint, 0::bigint),
      (%L::uuid, 0::bigint, 500::bigint, 1::bigint)
    ) as p(user_id, paid, owed, split);

    set constraints all immediate;
  $sql$,
    (select group_id from ctx),
    (select ada from ctx),
    (select ada from ctx),
    (select ada from ctx),
    (select ben from ctx)
  ),
  'P0001',
  'validation_failed',
  'zero share weights are rejected'
);

create temp table limit_group as
select tests.create_group(
  (select ada from ctx),
  'Member limit',
  array(select id from many order by id limit 19)
) as id;

select throws_ok(
  format($sql$
    insert into public.group_members (group_id, user_id, added_by)
    values (%L, %L, %L);
  $sql$,
    (select id from limit_group),
    (select id from many order by id offset 19 limit 1),
    (select ada from ctx)
  ),
  'P0001',
  'limit_reached',
  'a group cannot exceed twenty active members'
);

select throws_ok(
  format($sql$
    insert into public.settlements
      (group_id, from_user_id, to_user_id, amount_minor, created_by)
    values (%L, %L, %L, 0, %L);
  $sql$,
    (select group_id from ctx),
    (select ada from ctx),
    (select ben from ctx),
    (select ada from ctx)
  ),
  '23514',
  null,
  'a settlement amount must be positive'
);

select throws_ok(
  format($sql$
    insert into public.settlements
      (group_id, from_user_id, to_user_id, amount_minor, created_by)
    values (%L, %L, %L, 100, %L);
  $sql$,
    (select group_id from ctx),
    (select ada from ctx),
    (select ada from ctx),
    (select ada from ctx)
  ),
  '23514',
  null,
  'a settlement cannot have the same sender and recipient'
);

update public.expenses
set deleted_at = now(), deleted_by = (select ada from ctx)
where id = (select id from valid_expense);

select is(
  (select coalesce(sum(net_minor), 0)::bigint from public.group_net((select group_id from ctx))),
  0::bigint,
  'a deleted expense contributes nothing to balances'
);

select throws_ok(
  format($sql$
    insert into public.expenses
      (group_id, description, cost_minor, split_method, created_by, updated_by, client_request_id)
    values (%L, 'Duplicate request', 1000, 'equal', %L, %L, '00000000-0000-0000-0000-000000000099');
    insert into public.expenses
      (group_id, description, cost_minor, split_method, created_by, updated_by, client_request_id)
    values (%L, 'Duplicate request 2', 1000, 'equal', %L, %L, '00000000-0000-0000-0000-000000000099');
  $sql$,
    (select group_id from ctx),
    (select ada from ctx),
    (select ada from ctx),
    (select group_id from ctx),
    (select ada from ctx),
    (select ada from ctx)
  ),
  '23505',
  null,
  'a creator cannot reuse a client request id'
);

grant select on ctx to authenticated;

select tests.authenticate_as((select ada from ctx));

select throws_ok(
  format('select public.remove_group_member(%L, %L)', (select group_id from ctx), (select ada from ctx)),
  'P0001',
  'forbidden',
  'the owner cannot remove themselves'
);

select tests.reset_auth();

select * from finish();
rollback;
