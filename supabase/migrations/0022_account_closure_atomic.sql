-- Account closure is one transaction behind an exclusive write gate. Every
-- authenticated RPC takes the shared side in require_auth, so closure waits
-- for in-flight work, rechecks the account, and blocks new writes until it
-- commits. The Edge Function then only applies the auth ban.

create or replace function public.require_auth()
returns uuid
language plpgsql
volatile
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    perform public.app_error('not_authenticated', 'Please sign in.');
  end if;

  perform pg_advisory_xact_lock_shared(982451653);

  if not exists (
    select 1
    from public.profiles p
    where p.id = v_uid and p.deleted_at is null
  ) then
    perform public.app_error('not_authenticated', 'Please sign in.');
  end if;

  return v_uid;
end;
$$;

create or replace function public.close_account()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_deleted timestamptz;
  v_totals record;
  v_owned_count integer;
begin
  if v_uid is null then
    perform public.app_error('not_authenticated', 'Please sign in.');
  end if;

  perform pg_advisory_xact_lock(982451653);

  select p.deleted_at into v_deleted
  from public.profiles p
  where p.id = v_uid
  for update;

  if not found then
    perform public.app_error('not_authenticated', 'Please sign in.');
  end if;

  if v_deleted is not null then
    return jsonb_build_object('success', true, 'already_closed', true);
  end if;

  select * into v_totals from public.dashboard_totals(v_uid);

  select count(*) into v_owned_count
  from public.groups g
  where g.created_by = v_uid
    and g.archived_at is null
    and exists (
      select 1
      from public.group_members gm
      where gm.group_id = g.id
        and gm.user_id <> v_uid
        and gm.left_at is null
    );

  if coalesce(v_totals.net_minor, 0) <> 0 or v_owned_count > 0 then
    perform public.app_error(
      'forbidden',
      'Close every balance and archive or hand over any shared group you own before closing your account.'
    );
  end if;

  update public.groups
  set archived_at = now()
  where created_by = v_uid and archived_at is null;

  update public.group_members
  set left_at = now()
  where user_id = v_uid and left_at is null;

  delete from public.friendships
  where user_a = v_uid or user_b = v_uid;

  update public.profiles
  set display_name = 'Former member',
      avatar_url = null,
      deleted_at = now()
  where id = v_uid;

  return jsonb_build_object('success', true, 'already_closed', false);
end;
$$;
