-- Security remediation: make account closure require pairwise balances to be
-- zero, not just a canceling aggregate net, and scrub frozen activity text that
-- identifies the closed account.

create schema if not exists app_private;

create or replace function app_private.has_open_pair_debts(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p_user is not null
    and (
      exists (
        select 1
        from public.group_members gm
        cross join lateral public.group_original_debts(gm.group_id) d
        where gm.user_id = p_user
          and (d.from_user_id = p_user or d.to_user_id = p_user)
          and d.amount_minor <> 0
      )
      or exists (
        select 1
        from public.profiles p
        where p.id <> p_user
          and public.non_group_pair_net(p_user, p.id) <> 0
      )
    );
$$;

revoke execute on function app_private.has_open_pair_debts(uuid) from public, anon, authenticated;

create or replace function public.account_closure_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_totals record;
  v_owned jsonb;
  v_owned_count integer;
  v_has_pair_debts boolean;
begin
  select * into v_totals from public.dashboard_totals(v_uid);
  v_has_pair_debts := app_private.has_open_pair_debts(v_uid);

  select
    coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name) order by g.name), '[]'::jsonb),
    count(*)
  into v_owned, v_owned_count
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

  return jsonb_build_object(
    'can_close', coalesce(v_totals.net_minor, 0) = 0 and not v_has_pair_debts and v_owned_count = 0,
    'has_open_pair_debts', v_has_pair_debts,
    'net_minor', coalesce(v_totals.net_minor, 0),
    'owed_minor', coalesce(v_totals.owed_minor, 0),
    'owing_minor', coalesce(v_totals.owing_minor, 0),
    'owned_groups', v_owned
  );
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
  v_old_name text;
  v_totals record;
  v_owned_count integer;
  v_has_pair_debts boolean;
begin
  if v_uid is null then
    perform public.app_error('not_authenticated', 'Please sign in.');
  end if;

  perform pg_advisory_xact_lock(982451653);

  select p.deleted_at, p.display_name into v_deleted, v_old_name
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
  v_has_pair_debts := app_private.has_open_pair_debts(v_uid);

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

  if coalesce(v_totals.net_minor, 0) <> 0 or v_has_pair_debts or v_owned_count > 0 then
    perform public.app_error(
      'forbidden',
      'Close every pairwise balance and archive or hand over any shared group you own before closing your account.'
    );
  end if;

  if v_old_name is not null and v_old_name <> 'Former member' then
    update public.activity_events ae
    set metadata = jsonb_set(
      ae.metadata,
      '{summary}',
      to_jsonb(replace(ae.metadata ->> 'summary', v_old_name, 'Former member'))
    )
    where ae.metadata ? 'summary'
      and strpos(ae.metadata ->> 'summary', v_old_name) > 0
      and (
        ae.actor_id = v_uid
        or ae.metadata ->> 'user_id' = v_uid::text
        or (
          ae.settlement_id is not null
          and exists (
            select 1
            from public.settlements s
            where s.id = ae.settlement_id
              and (s.from_user_id = v_uid or s.to_user_id = v_uid)
          )
        )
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

-- Scrub frozen summaries for accounts that were already closed before this fix.
with closed as (
  select id from public.profiles where deleted_at is not null
)
update public.activity_events ae
set metadata = jsonb_set(
  ae.metadata,
  '{summary}',
  to_jsonb(
    case ae.type
      when 'member_joined' then 'Former member joined the group'
      when 'settlement_created' then 'Former member recorded a payment'
      when 'settlement_deleted' then 'Former member undid a payment'
      else 'Former member activity'
    end
  )
)
where ae.metadata ? 'summary'
  and ae.type in ('member_joined', 'settlement_created', 'settlement_deleted')
  and (
    ae.actor_id in (select id from closed)
    or (
      (ae.metadata ->> 'user_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      and (ae.metadata ->> 'user_id')::uuid in (select id from closed)
    )
    or (
      ae.settlement_id is not null
      and exists (
        select 1
        from public.settlements s
        where s.id = ae.settlement_id
          and (s.from_user_id in (select id from closed) or s.to_user_id in (select id from closed))
      )
    )
  );
