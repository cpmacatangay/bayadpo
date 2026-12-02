-- Compute each counterparty once. Totals and the friends list are derived from
-- the counterparty list instead of calling friend_net three times per person on
-- every two-second dashboard poll.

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

  with related as (
    select case when f.user_a = v_uid then f.user_b else f.user_a end as other_id
    from public.friendships f
    where f.user_a = v_uid or f.user_b = v_uid

    union

    select gm2.user_id
    from public.group_members gm1
    join public.group_members gm2
      on gm2.group_id = gm1.group_id
     and gm2.user_id <> v_uid
     and gm2.left_at is null
    where gm1.user_id = v_uid
      and gm1.left_at is null
  )
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'user_id', p.id,
      'display_name', p.display_name,
      'net_minor', public.friend_net(v_uid, p.id),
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
  where p.deleted_at is null
    and p.id in (select other_id from related);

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
