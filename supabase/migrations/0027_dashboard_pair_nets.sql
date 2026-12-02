-- Compute every counterparty net in one set-based pass. Group edges are
-- aggregated once per group instead of once per person; direct edges are added
-- per counterparty. The dashboard reuses this result for totals and friends.

create or replace function public.dashboard_counterparty_nets(p_user uuid)
returns table (other_id uuid, net_minor bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with related as (
    select case when f.user_a = p_user then f.user_b else f.user_a end as other_id
    from public.friendships f
    where f.user_a = p_user or f.user_b = p_user

    union

    select gm2.user_id
    from public.group_members gm1
    join public.group_members gm2
      on gm2.group_id = gm1.group_id
     and gm2.user_id <> p_user
     and gm2.left_at is null
    where gm1.user_id = p_user
      and gm1.left_at is null
  ),
  my_groups as (
    select gm.group_id
    from public.group_members gm
    where gm.user_id = p_user
      and gm.left_at is null
  ),
  group_edges as (
    select
      case when gp.user_a = p_user then gp.user_b else gp.user_a end as other_id,
      case when gp.user_a = p_user then -gp.net_minor else gp.net_minor end as net_minor
    from my_groups mg
    cross join lateral public.group_pairwise_net(mg.group_id) gp
    where (gp.user_a = p_user or gp.user_b = p_user)
      and exists (
        select 1
        from public.group_members gm_other
        where gm_other.group_id = mg.group_id
          and gm_other.user_id = case
            when gp.user_a = p_user then gp.user_b else gp.user_a
          end
          and gm_other.left_at is null
      )
  ),
  direct_edges as (
    select r.other_id, -public.non_group_pair_net(p_user, r.other_id) as net_minor
    from related r
  ),
  all_edges as (
    select other_id, net_minor from group_edges
    union all
    select other_id, net_minor from direct_edges
  )
  select r.other_id, coalesce(sum(e.net_minor), 0)::bigint
  from related r
  left join all_edges e on e.other_id = r.other_id
  group by r.other_id;
$$;

revoke execute on function public.dashboard_counterparty_nets(uuid) from public, anon, authenticated;

create or replace function public.get_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_profile jsonb;
  v_totals record;
  v_groups jsonb;
  v_friends jsonb;
  v_counterparties jsonb;
  v_activity jsonb;
begin
  select jsonb_build_object(
    'id', p.id,
    'display_name', p.display_name,
    'default_currency', p.default_currency,
    'locale', p.locale
  )
  into v_profile
  from public.profiles p
  where p.id = v_uid and p.deleted_at is null;

  if v_profile is null then
    perform public.app_error('not_found', 'Profile not found.');
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', g.id,
      'name', g.name,
      'group_type', g.group_type,
      'member_count', (
        select count(*) from public.group_members gm2
        where gm2.group_id = g.id and gm2.left_at is null
      ),
      'my_net_minor', coalesce((
        select gn.net_minor from public.group_net(g.id) gn
        where gn.user_id = v_uid
      ), 0),
      'simplify_by_default', g.simplify_by_default,
      'last_activity_at', coalesce((
        select max(ae.created_at) from public.activity_events ae
        where ae.group_id = g.id
      ), g.updated_at)
    )
    order by g.name
  ), '[]'::jsonb)
  into v_groups
  from public.groups g
  join public.group_members gm
    on gm.group_id = g.id
   and gm.user_id = v_uid
   and gm.left_at is null
  where g.archived_at is null;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'user_id', p.id,
      'display_name', p.display_name,
      'net_minor', n.net_minor,
      'shared_group_count', (
        select count(distinct gm_self.group_id)
        from public.group_members gm_self
        join public.group_members gm_friend
          on gm_friend.group_id = gm_self.group_id
         and gm_friend.user_id = p.id
         and gm_friend.left_at is null
        where gm_self.user_id = v_uid
          and gm_self.left_at is null
      ),
      'is_friend', public.is_friend_of(v_uid, p.id)
    )
    order by p.display_name
  ), '[]'::jsonb)
  into v_counterparties
  from public.profiles p
  join public.dashboard_counterparty_nets(v_uid) n on n.other_id = p.id
  where p.deleted_at is null;

  select
    coalesce(sum(greatest((x ->> 'net_minor')::bigint, 0)), 0)::bigint as owed_minor,
    coalesce(sum(greatest(-(x ->> 'net_minor')::bigint, 0)), 0)::bigint as owing_minor,
    coalesce(sum((x ->> 'net_minor')::bigint), 0)::bigint as net_minor
  into v_totals
  from jsonb_array_elements(v_counterparties) x;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'user_id', x ->> 'user_id',
      'display_name', x ->> 'display_name',
      'net_minor', (x ->> 'net_minor')::bigint,
      'shared_group_count', (x ->> 'shared_group_count')::integer
    )
    order by x ->> 'display_name'
  ), '[]'::jsonb)
  into v_friends
  from jsonb_array_elements(v_counterparties) x
  where (x ->> 'is_friend')::boolean;

  select coalesce(jsonb_agg(public.activity_json(x.id) order by x.created_at desc), '[]'::jsonb)
  into v_activity
  from (
    select ae.id, ae.created_at
    from public.activity_events ae
    where (ae.group_id is not null and public.is_group_member(ae.group_id, v_uid))
       or (ae.expense_id is not null and public.can_read_expense(ae.expense_id, v_uid))
       or (ae.settlement_id is not null and public.can_read_settlement(ae.settlement_id, v_uid))
    order by ae.created_at desc
    limit 5
  ) x;

  return jsonb_build_object(
    'profile', v_profile,
    'totals', jsonb_build_object(
      'currency_code', 'PHP',
      'owed_minor', coalesce(v_totals.owed_minor, 0),
      'owing_minor', coalesce(v_totals.owing_minor, 0),
      'net_minor', coalesce(v_totals.net_minor, 0)
    ),
    'groups', v_groups,
    'friends', v_friends,
    'settle_counterparties', v_counterparties,
    'recent_activity', v_activity
  );
end;
$$;
