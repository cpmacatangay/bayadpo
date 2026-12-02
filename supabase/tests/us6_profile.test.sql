\ir helpers.sql

begin;

select plan(13);

create temp table ctx (
  ada uuid,
  ben uuid
);

insert into ctx
select
  tests.create_user('ada@us6.test', 'Ada', '00000000-0000-0000-0000-000000000151'),
  tests.create_user('ben@us6.test', 'Ben', '00000000-0000-0000-0000-000000000152');

grant select on ctx to authenticated;
select tests.authenticate_as((select ada from ctx));

select is(
  (
    select public.update_profile('Ada Cruz', 'en-PH') ->> 'display_name'
  ),
  'Ada Cruz',
  'a person can update their display name'
);

select tests.reset_auth();
select tests.authenticate_as((select ben from ctx));

select is(
  (
    select display_name
    from public.profiles
    where id = (select ben from ctx)
  ),
  'Ben',
  'updating one profile never touches another'
);

select tests.reset_auth();
select tests.authenticate_as((select ada from ctx));

select lives_ok(
  $$select public.update_profile('', null)$$,
  'an empty name is ignored instead of clearing the profile'
);

select throws_ok(
  $$select public.update_profile(repeat('a', 51), null)$$,
  'P0001',
  'validation_failed',
  'a display name longer than 50 characters is rejected'
);

select throws_ok(
  $$select public.update_profile(null, 'x')$$,
  'P0001',
  'validation_failed',
  'a locale shorter than two characters is rejected'
);

select tests.reset_auth();

create temp table owned_groups as
select
  tests.create_group((select ada from ctx), 'Solo group', '{}') as solo_id,
  tests.create_group(
    (select ada from ctx),
    'Shared group',
    array[(select ben from ctx)]
  ) as shared_id;

grant select on owned_groups to authenticated;

select tests.create_expense(
  null,
  (select ada from ctx),
  'Direct closure',
  1000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 500),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 500)
  )
);

select tests.authenticate_as((select ada from ctx));

select is(
  (public.account_closure_status() ->> 'can_close')::boolean,
  false,
  'an owner of an active shared group cannot close their account'
);

select is(
  jsonb_array_length(public.account_closure_status() -> 'owned_groups'),
  1,
  'the shared group is named as the blocker'
);

select tests.reset_auth();
update public.groups set archived_at = now() where id = (select shared_id from owned_groups);
select tests.authenticate_as((select ada from ctx));

select is(
  (public.account_closure_status() ->> 'can_close')::boolean,
  true,
  'a clean account with only a solo group can close'
);

select is(
  (public.close_account() ->> 'success')::boolean,
  true,
  'a clean account closes in one call'
);

select tests.reset_auth();

select is(
  (select deleted_at is not null from public.profiles where id = (select ada from ctx)),
  true,
  'closure anonymizes and marks the profile'
);

select tests.authenticate_as((select ada from ctx));

select throws_ok(
  $$select public.update_profile('Still here', null)$$,
  'P0001',
  'not_authenticated',
  'a closed profile cannot use RPCs with an old token'
);

select is(
  (select count(*) from public.expenses),
  0::bigint,
  'a closed profile cannot read direct expenses'
);

select tests.reset_auth();
delete from auth.users where id = (select ada from ctx);

select is(
  (select deleted_at is not null from public.profiles where id = (select ada from ctx)),
  true,
  'the anonymized profile survives auth-user deletion'
);

select * from finish();
rollback;
