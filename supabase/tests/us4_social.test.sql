\ir helpers.sql

begin;

select plan(13);

create temp table ctx (
  ada uuid,
  ben uuid,
  cy uuid,
  dee uuid,
  group_id uuid
);

insert into ctx
select
  tests.create_user('ada@us4.test', 'Ada', '00000000-0000-0000-0000-000000000131'),
  tests.create_user('ben@us4.test', 'Ben', '00000000-0000-0000-0000-000000000132'),
  tests.create_user('cy@us4.test', 'Cy', '00000000-0000-0000-0000-000000000133'),
  tests.create_user('dee@us4.test', 'Dee', '00000000-0000-0000-0000-000000000134'),
  null::uuid;

grant select, update on ctx to authenticated, anon;

select tests.authenticate_as((select ada from ctx));

select is(
  (select public.add_friend('ben@us4.test') ->> 'display_name'),
  'Ben',
  'Ada can add an existing account as a friend'
);

update ctx
set group_id = (
  public.create_group(
    'US4 trip',
    'trip',
    true,
    array['ben@us4.test']
  ) -> 'group' ->> 'id'
)::uuid;

select is(
  (
    select count(*)
    from public.group_members
    where group_id = (select group_id from ctx)
      and left_at is null
  ),
  2::bigint,
  'creating a group with an email adds that member'
);

select lives_ok(
  format('select public.add_group_member(%L, %L)', (select group_id from ctx), 'cy@us4.test'),
  'an existing account can be added to the group'
);

create temp table invite as
select public.create_group_invite((select group_id from ctx)) ->> 'token' as token;

grant select on invite to authenticated, anon;

select tests.authenticate_anon();

select is(
  (select public.get_join_preview((select token from invite)) #>> '{group,name}'),
  'US4 trip',
  'an anonymous visitor can preview a valid invite'
);

select tests.reset_auth();
select tests.authenticate_as((select dee from ctx));

select is(
  (select public.accept_group_invite((select token from invite)) #>> '{group,name}'),
  'US4 trip',
  'an invited account can accept the link'
);

select is(
  (
    select count(*)
    from public.group_members
    where group_id = (select group_id from ctx)
      and user_id = (select dee from ctx)
      and left_at is null
  ),
  1::bigint,
  'accepting the invite creates the membership'
);

select is(
  (
    select count(*)
    from public.friendships
    where user_a = least((select ada from ctx), (select dee from ctx))
      and user_b = greatest((select ada from ctx), (select dee from ctx))
  ),
  1::bigint,
  'accepting the invite also makes the inviter a friend'
);

select tests.authenticate_as((select ada from ctx));

create temp table rotated as
select public.create_group_invite((select group_id from ctx)) ->> 'token' as token;

grant select on rotated to authenticated;

select tests.authenticate_as((select ben from ctx));

select throws_ok(
  format('select public.get_join_preview(%L)', (select token from invite)),
  'P0001',
  'invite_expired',
  'creating a new link revokes the old one'
);

select tests.authenticate_as((select ada from ctx));

select public.create_expense(jsonb_build_object(
  'group_id', (select group_id from ctx),
  'description', 'Dee dinner',
  'expense_date', '2026-11-30',
  'cost_minor', 1000,
  'currency_code', 'PHP',
  'split_method', 'equal',
  'client_request_id', gen_random_uuid(),
  'participants', jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000),
    jsonb_build_object('user_id', (select dee from ctx), 'paid_share_minor', 0)
  )
));

select is(
  (
    select count(*)
    from jsonb_array_elements(public.get_dashboard() -> 'friends') friend
    where friend ->> 'user_id' = (select cy from ctx)::text
  ),
  0::bigint,
  'a member added without an invite is not listed as a friend'
);

select is(
  (
    select (person ->> 'net_minor')::bigint
    from jsonb_array_elements(public.get_dashboard() -> 'settle_counterparties') person
    where person ->> 'user_id' = (select dee from ctx)::text
  ),
  500::bigint,
  'a group-only member appears in settle counterparties with their balance'
);

select is(
  (
    select (person ->> 'is_friend')::boolean
    from jsonb_array_elements(public.get_dashboard() -> 'settle_counterparties') person
    where person ->> 'user_id' = (select dee from ctx)::text
  ),
  true,
  'an invite friend keeps the friend flag true'
);

select public.create_expense(jsonb_build_object(
  'group_id', null,
  'description', 'Direct coffee',
  'expense_date', '2026-11-30',
  'cost_minor', 1000,
  'currency_code', 'PHP',
  'split_method', 'equal',
  'client_request_id', gen_random_uuid(),
  'participants', jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0)
  )
));

select throws_ok(
  format('select public.remove_friend(%L)', (select ben from ctx)),
  'P0001',
  'balance_nonzero',
  'a friend with an open direct balance cannot be removed'
);

select tests.authenticate_as((select ada from ctx));

create temp table archived_invite as
select public.create_group_invite((select group_id from ctx)) ->> 'token' as token;

grant select on archived_invite to authenticated;

select public.archive_group((select group_id from ctx));
select tests.authenticate_as((select cy from ctx));

select throws_ok(
  format('select public.accept_group_invite(%L)', (select token from archived_invite)),
  'P0001',
  'invite_expired',
  'archiving a group revokes its open invites'
);

select * from finish();
rollback;
