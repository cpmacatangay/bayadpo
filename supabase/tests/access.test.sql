\ir helpers.sql

begin;

select plan(18);

create temp table ctx (
  ada uuid,
  ben uuid,
  cy uuid,
  dee uuid,
  group_id uuid
);

insert into ctx
select
  tests.create_user('ada@access.test', 'Ada', '00000000-0000-0000-0000-000000000021'),
  tests.create_user('ben@access.test', 'Ben', '00000000-0000-0000-0000-000000000022'),
  tests.create_user('cy@access.test', 'Cy', '00000000-0000-0000-0000-000000000023'),
  tests.create_user('dee@access.test', 'Dee', '00000000-0000-0000-0000-000000000024'),
  null::uuid;

update ctx
set group_id = tests.create_group(
  (select ada from ctx),
  'Access group',
  array[(select ben from ctx), (select cy from ctx)]
);

create temp table group_expense as
select tests.create_expense(
  (select group_id from ctx),
  (select ada from ctx),
  'Group dinner',
  1000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0),
    jsonb_build_object('user_id', (select cy from ctx), 'paid_share_minor', 0)
  )
) as id;

create temp table direct_expense as
select tests.create_expense(
  null,
  (select ada from ctx),
  'Direct coffee',
  2000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 2000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0)
  )
) as id;

grant select on ctx, group_expense, direct_expense to authenticated;

select tests.authenticate_as((select ben from ctx));

select is(
  (select count(*) from public.groups where id = (select group_id from ctx)),
  1::bigint,
  'a group member can read the group row'
);

select is(
  (select count(*) from public.expenses where id = (select id from group_expense)),
  1::bigint,
  'a group member can read a group expense'
);

select lives_ok(
  format('select public.get_expense(%L)', (select id from direct_expense)),
  'a direct-expense participant can read the expense'
);

select tests.reset_auth();

select tests.authenticate_as((select dee from ctx));

select is(
  (select count(*) from public.groups where id = (select group_id from ctx)),
  0::bigint,
  'a non-member cannot read the group row'
);

select is(
  (select count(*) from public.expenses where id = (select id from group_expense)),
  0::bigint,
  'a non-member cannot read the group expense row'
);

select is(
  (select count(*) from public.profiles where id = (select ada from ctx)),
  0::bigint,
  'a stranger cannot read a profile outside their relationships'
);

select throws_ok(
  format('select public.get_group(%L)', (select group_id from ctx)),
  'P0001',
  'not_found',
  'get_group hides a group from a non-member'
);

select throws_ok(
  format('select public.get_expense(%L)', (select id from group_expense)),
  'P0001',
  'not_found',
  'get_expense hides a group expense from a non-member'
);

select throws_ok(
  format('select public.get_expense(%L)', (select id from direct_expense)),
  'P0001',
  'not_found',
  'get_expense hides a direct expense from a non-participant'
);

select tests.reset_auth();

select tests.authenticate_as((select ada from ctx));

select throws_ok(
  'select * from public.group_invites',
  '42501',
  null,
  'even an active member cannot read the invite table directly'
);

select throws_ok(
  $$select public.add_friend('nobody@access.test')$$,
  'P0001',
  'validation_failed',
  'account lookup reports a validation failure'
);

select tests.reset_auth();

select (select group_id from ctx) as group_id \gset

select tests.authenticate_as((select ada from ctx));
create temp table invite as
select public.create_group_invite(:'group_id'::uuid) as payload;
select payload ->> 'token' as invite_token from invite \gset
select tests.reset_auth();

select tests.authenticate_anon();

select is(
  (public.get_join_preview(:'invite_token') -> 'group' ->> 'id')::uuid,
  :'group_id'::uuid,
  'anonymous callers can preview a valid invite'
);

select tests.reset_auth();
select tests.authenticate_as((select dee from ctx));

select is(
  (public.accept_group_invite(:'invite_token') -> 'group' ->> 'id')::uuid,
  :'group_id'::uuid,
  'a signed-in recipient can accept the invite'
);

select is(
  jsonb_typeof(public.get_group(:'group_id'::uuid)),
  'object',
  'the new member can read the joined group'
);

select ok(
  not has_function_privilege('anon', 'public.activity_json(bigint)', 'execute'),
  'anonymous callers cannot execute the activity helper'
);

select ok(
  not has_function_privilege('anon', 'public.expense_summary_json(uuid, uuid)', 'execute'),
  'anonymous callers cannot execute the expense helper'
);

select ok(
  not has_function_privilege('authenticated', 'public.expense_summary_json(uuid, uuid)', 'execute'),
  'signed-in callers cannot execute the expense helper directly'
);

select ok(
  has_function_privilege('anon', 'public.get_join_preview(text)', 'execute'),
  'anonymous callers can still preview an invite'
);

select tests.reset_auth();

select * from finish();
rollback;
