\ir helpers.sql

begin;

select plan(30);

create temp table ctx (
  ada uuid,
  ben uuid,
  cy uuid,
  dee uuid,
  erin uuid,
  no_email uuid,
  group_id uuid,
  group2_id uuid,
  group4_id uuid,
  direct_expense_id uuid,
  group_expense_id uuid
);

insert into ctx
select
  tests.create_user('ada@security.test', 'Ada', '00000000-0000-0000-0000-000000000401'),
  tests.create_user('ben@security.test', 'Ben', '00000000-0000-0000-0000-000000000402'),
  tests.create_user('cy@security.test', 'Cy', '00000000-0000-0000-0000-000000000403'),
  tests.create_user('dee@security.test', 'Dee', '00000000-0000-0000-0000-000000000404'),
  tests.create_user('erin@security.test', 'Erin', '00000000-0000-0000-0000-000000000406'),
  null::uuid,
  null::uuid,
  null::uuid,
  null::uuid,
  null::uuid,
  null::uuid;

insert into auth.users (
  id, instance_id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values (
  '00000000-0000-0000-0000-000000000405',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  null,
  null,
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"display_name":"No Email"}'::jsonb,
  now(),
  now()
);

update ctx set no_email = '00000000-0000-0000-0000-000000000405';

update ctx
set group_id = tests.create_group(
  (select ada from ctx),
  'Security group',
  array[(select ben from ctx), (select cy from ctx)]
);

-- Cy owes Ben 500 and is owed 500 by Ada, so Cy's signed group net is zero.
select tests.create_expense(
  (select group_id from ctx),
  (select ben from ctx),
  'Cy owes Ben',
  1000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 1000),
    jsonb_build_object('user_id', (select cy from ctx), 'paid_share_minor', 0)
  )
);

select tests.create_expense(
  (select group_id from ctx),
  (select cy from ctx),
  'Ada owes Cy',
  1000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select cy from ctx), 'paid_share_minor', 1000),
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 0)
  )
);

-- Ada is owed 500 by Ben and owes 500 to Cy, so Ada also has zero net.
select tests.create_expense(
  (select group_id from ctx),
  (select ada from ctx),
  'Ben owes Ada',
  1000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0)
  )
);

update ctx
set group_expense_id = (
  select id from public.expenses
  where group_id = (select group_id from ctx)
  order by created_at asc, id
  limit 1
);

update ctx
set direct_expense_id = tests.create_expense(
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

update ctx
set group2_id = tests.create_group(
  (select ada from ctx),
  'Durable group',
  array[(select ben from ctx), (select cy from ctx)]
);

update ctx
set group4_id = tests.create_group(
  (select ada from ctx),
  'Closure history group',
  array[(select dee from ctx)]
);

grant select, update on ctx to authenticated, anon;

select tests.reset_auth();

select is(
  (
    select net_minor::bigint
    from public.group_net((select group_id from ctx))
    where user_id = (select cy from ctx)
  ),
  0::bigint,
  'Cy has zero signed group net while pairwise debts remain'
);

select ok(
  (
    select prosrc like '%lock_user_pair%'
    from pg_proc
    where proname = 'remove_friend' and pronamespace = 'public'::regnamespace
  ),
  'remove_friend takes the pair lock before reading the balance'
);

select tests.authenticate_as((select ada from ctx));

select throws_ok(
  format(
    'select public.remove_group_member(%L, %L)',
    (select group_id from ctx),
    (select cy from ctx)
  ),
  'P0001',
  'balance_nonzero',
  'owner cannot remove a member with offsetting pairwise debts'
);

select tests.reset_auth();
select tests.reset_auth();
select tests.create_friendship((select ada from ctx), (select dee from ctx));
select tests.authenticate_as((select ada from ctx));

select lives_ok(
  format('select public.remove_friend(%L)', (select dee from ctx)),
  'a friend with zero balance can still be removed'
);

select tests.reset_auth();
select tests.authenticate_as((select cy from ctx));
create temp table invite1 as
select public.create_group_invite((select group2_id from ctx)) ->> 'token' as token;
grant select on invite1 to authenticated;

select is(
  (select token from invite1) is not null,
  true,
  'a member can create an invite before removal'
);

select tests.reset_auth();
select tests.authenticate_as((select ada from ctx));

select lives_ok(
  format(
    'select public.remove_group_member(%L, %L)',
    (select group2_id from ctx),
    (select cy from ctx)
  ),
  'owner can remove a member with no pairwise balances'
);

select tests.reset_auth();

select is(
  (
    select removed_by
    from public.group_members
    where group_id = (select group2_id from ctx) and user_id = (select cy from ctx)
  ),
  (select ada from ctx),
  'removal records the owner as the remover'
);

select tests.authenticate_as((select cy from ctx));

select throws_ok(
  format('select public.accept_group_invite(%L)', (select token from invite1)),
  'P0001',
  'invite_expired',
  'removal revokes the removed member''s invite'
);

select tests.reset_auth();
select tests.authenticate_as((select ben from ctx));

select throws_ok(
  format(
    'select public.add_group_member(%L, %L)',
    (select group2_id from ctx),
    'cy@security.test'
  ),
  'P0001',
  'forbidden',
  'a non-owner cannot re-add a removed member'
);

select tests.reset_auth();
select tests.authenticate_as((select ada from ctx));

select lives_ok(
  format(
    'select public.add_group_member(%L, %L)',
    (select group2_id from ctx),
    'cy@security.test'
  ),
  'the owner can re-add a removed member'
);

select tests.reset_auth();
select tests.authenticate_as((select ben from ctx));
create temp table invite2 as
select public.create_group_invite((select group2_id from ctx)) ->> 'token' as token;
grant select on invite2 to authenticated;

select tests.reset_auth();
select tests.authenticate_as((select ada from ctx));

select lives_ok(
  format(
    'select public.remove_group_member(%L, %L)',
    (select group2_id from ctx),
    (select cy from ctx)
  ),
  'the owner can remove the re-added member again'
);

select tests.reset_auth();
select tests.authenticate_as((select cy from ctx));

select throws_ok(
  format('select public.accept_group_invite(%L)', (select token from invite2)),
  'P0001',
  'forbidden',
  'a removed member cannot rejoin through another member''s invite'
);

select tests.reset_auth();
select tests.authenticate_as((select ada from ctx));
create temp table invite3 as
select public.create_group_invite(
  (select group2_id from ctx),
  'ben@security.test'
) ->> 'token' as token;
grant select on invite3 to authenticated;

select tests.reset_auth();
select tests.authenticate_as((select no_email from ctx));

select throws_ok(
  format('select public.accept_group_invite(%L)', (select token from invite3)),
  'P0001',
  'forbidden',
  'a NULL-email account cannot bypass targeted invite binding'
);

select tests.reset_auth();
select tests.authenticate_as((select ada from ctx));

select is(
  (public.account_closure_status() ->> 'has_open_pair_debts')::boolean,
  true,
  'closure status reports open pairwise debts even with zero net'
);

select is(
  (public.account_closure_status() ->> 'can_close')::boolean,
  false,
  'closure is blocked while pairwise debts remain'
);

select throws_ok(
  'select public.close_account()',
  'P0001',
  'forbidden',
  'close_account rejects a canceling aggregate net with pairwise debts'
);

-- Dee's frozen history contains their name, then Dee closes a clean account.
select tests.reset_auth();
insert into public.activity_events (group_id, actor_id, type, metadata)
values (
  (select group4_id from ctx),
  (select ada from ctx),
  'member_joined',
  jsonb_build_object('summary', 'Dee joined the group', 'user_id', (select dee from ctx))
);

select tests.reset_auth();
select tests.authenticate_as((select dee from ctx));

select is(
  (public.close_account() ->> 'success')::boolean,
  true,
  'a clean account with no pairwise debts can close'
);

select tests.reset_auth();

select ok(
  (
    select strpos(metadata ->> 'summary', 'Former member') > 0
      and strpos(metadata ->> 'summary', 'Dee') = 0
    from public.activity_events
    where group_id = (select group4_id from ctx)
      and metadata ->> 'user_id' = (select dee from ctx)::text
    order by id desc
    limit 1
  ),
  'closing scrubs the old display name from frozen activity summaries'
);

-- Payment QR access must reject a closed profile with an old token.
select tests.create_friendship((select ada from ctx), (select erin from ctx));
select tests.create_expense(
  null,
  (select ada from ctx),
  'QR closed direct',
  1000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000),
    jsonb_build_object('user_id', (select erin from ctx), 'paid_share_minor', 0)
  )
);
select tests.reset_auth();
select tests.authenticate_as((select ada from ctx));
select public.set_payment_qr((select ada from ctx)::text || '/qr.png');
select tests.reset_auth();
update public.profiles set deleted_at = now() where id = (select erin from ctx);
select tests.authenticate_as((select erin from ctx));

select throws_ok(
  format('select public.get_payment_qr(%L)', (select ada from ctx)),
  'P0001',
  'not_authenticated',
  'a closed profile cannot call get_payment_qr with an old token'
);

select is(
  public.has_open_balance_with((select ada from ctx)),
  false,
  'a closed profile has no open-balance QR access'
);

select tests.reset_auth();
select tests.authenticate_as((select ben from ctx));

select throws_ok(
  format(
    'select payment_qr_path from public.profiles where id = %L',
    (select ada from ctx)
  ),
  '42501',
  null,
  'related profiles cannot select the payment QR path column'
);

select is(
  (
    select display_name
    from public.profiles
    where id = (select ada from ctx)
  ),
  'Ada',
  'related profiles can still read allowed profile columns'
);

select tests.reset_auth();
select tests.authenticate_as((select ada from ctx));
select public.archive_group((select group_id from ctx));

select throws_ok(
  format(
    'select public.delete_expense(%L, 1)',
    (select group_expense_id from ctx)
  ),
  'P0001',
  'forbidden',
  'an archived group rejects expense deletion'
);

select tests.reset_auth();
select tests.authenticate_as((select no_email from ctx));

select throws_ok(
  format(
    'select public.delete_expense(%L, 1)',
    (select direct_expense_id from ctx)
  ),
  'P0001',
  'not_found',
  'unauthorized direct expense deletion uses the not-found shape'
);

select throws_ok(
  format(
    'select public.delete_expenses(array[%L]::uuid[])',
    (select group_expense_id from ctx)
  ),
  'P0001',
  'not_found',
  'unauthorized bulk deletion uses the not-found shape'
);

select tests.reset_auth();

select ok(
  not has_function_privilege('authenticated', 'public.is_group_member(uuid, uuid)', 'execute'),
  'public policy helper is no longer executable by authenticated clients'
);

select ok(
  not has_function_privilege('authenticated', 'public.is_active_user(uuid)', 'execute'),
  'public active-user helper is no longer executable by authenticated clients'
);

select ok(
  has_function_privilege('authenticated', 'app_private.is_group_member(uuid, uuid)', 'execute'),
  'the private policy helper is available to RLS policies'
);

select ok(
  not has_function_privilege('anon', 'public.delete_expenses(uuid[])', 'execute'),
  'anonymous callers cannot execute bulk delete'
);

select ok(
  not has_function_privilege('anon', 'public.get_payment_qr(uuid)', 'execute'),
  'anonymous callers cannot execute get_payment_qr'
);

select * from finish();
rollback;
