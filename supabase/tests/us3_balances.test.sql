\ir helpers.sql

begin;

select plan(13);

create temp table ctx (
  ada uuid,
  ben uuid,
  cy uuid,
  group_id uuid
);

insert into ctx
select
  tests.create_user('ada@us3.test', 'Ada', '00000000-0000-0000-0000-000000000121'),
  tests.create_user('ben@us3.test', 'Ben', '00000000-0000-0000-0000-000000000122'),
  tests.create_user('cy@us3.test', 'Cy', '00000000-0000-0000-0000-000000000123'),
  null::uuid;

update ctx
set group_id = tests.create_group(
  (select ada from ctx),
  'Balance group',
  array[(select ben from ctx), (select cy from ctx)]
);

select tests.create_friendship((select ada from ctx), (select cy from ctx));
select tests.create_friendship((select ben from ctx), (select cy from ctx));

-- Ada pays for Ada and Ben. Ben pays for Ben and Cy. The original view has two
-- pairwise debts; the simplified view nets Ben out and suggests Cy pays Ada.
-- Payments are still recorded against the original pairs.
select tests.create_expense(
  (select group_id from ctx),
  (select ada from ctx),
  'Ada paid',
  3000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 3000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0)
  )
);

select tests.create_expense(
  (select group_id from ctx),
  (select ben from ctx),
  'Ben paid',
  3000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 3000),
    jsonb_build_object('user_id', (select cy from ctx), 'paid_share_minor', 0)
  )
);

grant select on ctx to authenticated;
select tests.authenticate_as((select ada from ctx));

select is(
  (select (public.get_group((select group_id from ctx)) ->> 'my_net_minor')::bigint),
  1500::bigint,
  'Ada is owed ₱15 in the group'
);

select tests.reset_auth();

select is(
  (
    select net_minor
    from public.group_net((select group_id from ctx))
    where user_id = (select ben from ctx)
  ),
  0::bigint,
  'Ben nets to zero after paying for Cy'
);

select is(
  (select count(*) from public.group_original_debts((select group_id from ctx))),
  2::bigint,
  'the original view keeps both pairwise debts'
);

select is(
  (select count(*) from public.group_simplified_debts((select group_id from ctx))),
  1::bigint,
  'the simplified view reduces the group to one transfer'
);

select is(
  (
    select amount_minor
    from public.group_simplified_debts((select group_id from ctx))
    where from_user_id = (select cy from ctx)
      and to_user_id = (select ada from ctx)
  ),
  1500::bigint,
  'the simplified recommendation is Cy pays Ada'
);

select tests.authenticate_as((select ada from ctx));

select is(
  (
    select (context ->> 'amount_minor')::bigint
    from jsonb_array_elements(
      public.get_settle_options((select ben from ctx)) -> 'contexts'
    ) context
    where context ->> 'kind' = 'group'
  ),
  1500::bigint,
  'settle options use Ben and Cy''s pairwise balance, not the simplified route'
);

select tests.authenticate_as((select cy from ctx));

select lives_ok(
  format(
    'select public.create_settlement(%L, %L, 500, %L, %L, null)',
    (select cy from ctx),
    (select ben from ctx),
    (select group_id from ctx),
    '2026-11-30'
  ),
  'Cy can pay Ben against their original pairwise balance'
);

select tests.reset_auth();

select is(
  (
    select net_minor
    from public.group_net((select group_id from ctx))
    where user_id = (select cy from ctx)
  ),
  (-1000)::bigint,
  'the partial payment reduces Cy''s net'
);

select is(
  (
    select amount_minor
    from public.group_original_debts((select group_id from ctx))
    where from_user_id = (select cy from ctx)
      and to_user_id = (select ben from ctx)
  ),
  1000::bigint,
  'the original pairwise debt reflects the partial payment'
);

select tests.authenticate_as((select cy from ctx));

select lives_ok(
  format(
    'select public.create_settlement(%L, %L, 1000, %L, %L, null)',
    (select cy from ctx),
    (select ben from ctx),
    (select group_id from ctx),
    '2026-11-30'
  ),
  'Cy can clear the rest of the pairwise balance'
);

select tests.authenticate_as((select ben from ctx));

select lives_ok(
  format(
    'select public.create_settlement(%L, %L, 1500, %L, %L, null)',
    (select ben from ctx),
    (select ada from ctx),
    (select group_id from ctx),
    '2026-11-30'
  ),
  'Ben can then pay Ada their pairwise balance'
);

select tests.reset_auth();

select is(
  (
    select sum(net_minor)::bigint
    from public.group_net((select group_id from ctx))
  ),
  0::bigint,
  'the group is zero-sum after all pairwise payments'
);

select is(
  (select count(*) from public.group_original_debts((select group_id from ctx))),
  0::bigint,
  'no pairwise debt remains after the full settle-up'
);

select * from finish();
rollback;
