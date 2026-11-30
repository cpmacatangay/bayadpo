-- Shared pgTAP helpers. This file is included by test files; it is not a test itself.

create schema if not exists tests;

create or replace function tests.create_user(
  p_email text,
  p_name text,
  p_id uuid default gen_random_uuid()
)
returns uuid
language plpgsql
as $$
declare
  v_id uuid := p_id;
begin
  insert into auth.users (
    id, instance_id, aud, role, email, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  )
  values (
    v_id,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    lower(p_email),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('display_name', p_name),
    now(),
    now()
  );

  return v_id;
end;
$$;

create or replace function tests.create_user_with_metadata(
  p_email text,
  p_metadata jsonb,
  p_id uuid default gen_random_uuid(),
  p_provider text default 'google'
)
returns uuid
language plpgsql
as $$
declare
  v_id uuid := p_id;
begin
  insert into auth.users (
    id, instance_id, aud, role, email, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  )
  values (
    v_id,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    lower(p_email),
    now(),
    jsonb_build_object('provider', p_provider, 'providers', jsonb_build_array(p_provider)),
    p_metadata,
    now(),
    now()
  );

  return v_id;
end;
$$;

create or replace function tests.create_friendship(p_a uuid, p_b uuid)
returns void
language sql
as $$
  insert into public.friendships (user_a, user_b)
  values (least(p_a, p_b), greatest(p_a, p_b))
  on conflict (user_a, user_b) do nothing;
$$;

create or replace function tests.create_group(
  p_owner uuid,
  p_name text,
  p_members uuid[] default '{}'
)
returns uuid
language plpgsql
as $$
declare
  v_group_id uuid;
  v_member uuid;
begin
  insert into public.groups (name, group_type, created_by)
  values (p_name, 'trip', p_owner)
  returning id into v_group_id;

  insert into public.group_members (group_id, user_id, added_by)
  values (v_group_id, p_owner, p_owner);

  foreach v_member in array coalesce(p_members, '{}') loop
    if v_member <> p_owner then
      insert into public.group_members (group_id, user_id, added_by)
      values (v_group_id, v_member, p_owner)
      on conflict (group_id, user_id) do update set left_at = null, added_by = p_owner;
    end if;
  end loop;

  return v_group_id;
end;
$$;

create or replace function tests.create_expense(
  p_group_id uuid,
  p_creator uuid,
  p_description text,
  p_cost bigint,
  p_method public.split_method,
  p_participants jsonb,
  p_date date default '2026-11-30'
)
returns uuid
language plpgsql
as $$
declare
  v_expense_id uuid;
begin
  insert into public.expenses (
    group_id, description, expense_date, cost_minor, split_method,
    created_by, updated_by, client_request_id
  )
  values (
    p_group_id, p_description, p_date, p_cost, p_method,
    p_creator, p_creator, gen_random_uuid()
  )
  returning id into v_expense_id;

  insert into public.expense_participants (
    expense_id, user_id, paid_share_minor, owed_share_minor, split_value
  )
  select v_expense_id, s.user_id, s.paid_share_minor, s.owed_share_minor, s.split_value
  from public.compute_expense_shares(p_cost, p_method, p_participants) s;

  return v_expense_id;
end;
$$;

create or replace function tests.create_settlement(
  p_group_id uuid,
  p_from uuid,
  p_to uuid,
  p_amount bigint,
  p_created_by uuid,
  p_date date default '2026-11-30'
)
returns uuid
language plpgsql
as $$
declare
  v_id uuid;
begin
  insert into public.settlements (
    group_id, from_user_id, to_user_id, amount_minor, settlement_date, created_by
  )
  values (p_group_id, p_from, p_to, p_amount, p_date, p_created_by)
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function tests.authenticate_as(p_user uuid)
returns void
language plpgsql
as $$
begin
  perform set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', p_user::text, 'role', 'authenticated')::text,
    true
  );
  execute 'set local role authenticated';
end;
$$;

create or replace function tests.authenticate_anon()
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}'::text, true);
  execute 'set local role anon';
end;
$$;

create or replace function tests.reset_auth()
returns void
language plpgsql
as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '{}'::text, true);
end;
$$;

grant usage on schema tests to authenticated, anon;
grant execute on all functions in schema tests to authenticated, anon;
