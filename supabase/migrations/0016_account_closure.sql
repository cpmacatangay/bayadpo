-- Account closure is deliberately gated: no open balance and no active group
-- the person owns with other members. The Edge Function performs the write.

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
begin
  select * into v_totals from public.dashboard_totals(v_uid);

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
    'can_close', coalesce(v_totals.net_minor, 0) = 0 and v_owned_count = 0,
    'net_minor', coalesce(v_totals.net_minor, 0),
    'owed_minor', coalesce(v_totals.owed_minor, 0),
    'owing_minor', coalesce(v_totals.owing_minor, 0),
    'owned_groups', v_owned
  );
end;
$$;

grant execute on function public.account_closure_status() to authenticated;
