-- Settlement history, friend context options, and the extra fields the detail
-- screens need. No money moves; these read the recorded ledger.

create or replace function public.settlement_json(p_settlement uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', s.id,
    'group_id', s.group_id,
    'group_name', g.name,
    'from_user', jsonb_build_object('id', fp.id, 'display_name', fp.display_name),
    'to_user', jsonb_build_object('id', tp.id, 'display_name', tp.display_name),
    'amount_minor', s.amount_minor,
    'settlement_date', s.settlement_date,
    'note', s.note,
    'created_at', s.created_at
  )
  from public.settlements s
  join public.profiles fp on fp.id = s.from_user_id
  join public.profiles tp on tp.id = s.to_user_id
  left join public.groups g on g.id = s.group_id
  where s.id = p_settlement;
$$;

/**
 * The contexts in which the viewer and one friend can record a payment: the
 * direct friendship balance plus every shared group that has a settleable
 * pairwise edge. The amount follows the same simplified-then-original rule as
 * create_settlement, so the sheet can never prefill more than the server allows.
 */
create or replace function public.get_settle_options(p_friend_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_friend jsonb;
  v_direct bigint;
  v_contexts jsonb;
begin
  if not public.is_friend_of(v_uid, p_friend_id)
     and not public.shares_group_with(v_uid, p_friend_id) then
    perform public.app_error('not_found', 'Friend not found.');
  end if;

  select jsonb_build_object(
    'user_id', p.id,
    'display_name', p.display_name,
    'net_minor', public.friend_net(v_uid, p.id)
  )
  into v_friend
  from public.profiles p
  where p.id = p_friend_id and p.deleted_at is null;

  if v_friend is null then
    perform public.app_error('not_found', 'Friend not found.');
  end if;

  v_direct := public.non_group_pair_net(v_uid, p_friend_id);

  select coalesce(jsonb_agg(context order by sort_name, context ->> 'kind'), '[]'::jsonb)
  into v_contexts
  from (
    select
      jsonb_build_object(
        'kind', 'direct',
        'group_id', null,
        'group_name', null,
        'from_user_id', case when v_direct > 0 then v_uid else p_friend_id end,
        'to_user_id', case when v_direct > 0 then p_friend_id else v_uid end,
        'amount_minor', abs(v_direct)
      ) as context,
      ''::text as sort_name
    where v_direct <> 0

    union all

    select
      jsonb_build_object(
        'kind', 'group',
        'group_id', x.group_id,
        'group_name', x.group_name,
        'from_user_id', x.from_user_id,
        'to_user_id', x.to_user_id,
        'amount_minor', x.amount_minor
      ) as context,
      x.group_name as sort_name
    from (
      select
        g.id as group_id,
        g.name as group_name,
        edge.from_user_id,
        edge.to_user_id,
        edge.amount_minor
      from public.groups g
      join public.group_members self_member
        on self_member.group_id = g.id
       and self_member.user_id = v_uid
       and self_member.left_at is null
      join public.group_members friend_member
        on friend_member.group_id = g.id
       and friend_member.user_id = p_friend_id
       and friend_member.left_at is null
      cross join lateral (
        select d.from_user_id, d.to_user_id, d.amount_minor
        from public.group_original_debts(g.id) d
        where (d.from_user_id = v_uid and d.to_user_id = p_friend_id)
           or (d.from_user_id = p_friend_id and d.to_user_id = v_uid)
        limit 1
      ) edge
      where g.archived_at is null
    ) x
  ) options;

  return jsonb_build_object(
    'friend', v_friend,
    'contexts', v_contexts
  );
end;
$$;

create or replace function public.get_group(
  p_group_id uuid,
  p_expense_limit integer default 50
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_group jsonb;
  v_members jsonb;
  v_original jsonb;
  v_simplified jsonb;
  v_expenses jsonb;
  v_activity jsonb;
  v_settlements jsonb;
  v_limit integer := least(greatest(coalesce(p_expense_limit, 50), 1), 200);
begin
  if not public.is_group_member(p_group_id, v_uid) then
    perform public.app_error('not_found', 'Group not found.');
  end if;

  select jsonb_build_object(
    'id', g.id,
    'name', g.name,
    'group_type', g.group_type,
    'default_currency', g.default_currency,
    'simplify_by_default', g.simplify_by_default,
    'created_by', g.created_by,
    'archived_at', g.archived_at,
    'member_count', (
      select count(*) from public.group_members gm2
      where gm2.group_id = g.id and gm2.left_at is null
    )
  )
  into v_group
  from public.groups g
  where g.id = p_group_id;

  with nets as (
    select gn.user_id, gn.net_minor from public.group_net(p_group_id) gn
  )
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'user_id', p.id,
      'display_name', p.display_name,
      'active', gm.left_at is null,
      'net_minor', coalesce(n.net_minor, 0)
    )
    order by (gm.left_at is null) desc, p.display_name
  ), '[]'::jsonb)
  into v_members
  from public.group_members gm
  join public.profiles p on p.id = gm.user_id
  left join nets n on n.user_id = gm.user_id
  where gm.group_id = p_group_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'from_user_id', d.from_user_id,
    'to_user_id', d.to_user_id,
    'amount_minor', d.amount_minor
  )), '[]'::jsonb)
  into v_original
  from public.group_original_debts(p_group_id) d;

  select coalesce(jsonb_agg(jsonb_build_object(
    'from_user_id', d.from_user_id,
    'to_user_id', d.to_user_id,
    'amount_minor', d.amount_minor
  )), '[]'::jsonb)
  into v_simplified
  from public.group_simplified_debts(p_group_id) d;

  select coalesce(jsonb_agg(public.expense_summary_json(x.id, v_uid) order by x.expense_date desc, x.created_at desc), '[]'::jsonb)
  into v_expenses
  from (
    select e.id, e.expense_date, e.created_at
    from public.expenses e
    where e.group_id = p_group_id and e.deleted_at is null
    order by e.expense_date desc, e.created_at desc
    limit v_limit
  ) x;

  select coalesce(jsonb_agg(public.activity_json(x.id) order by x.created_at desc), '[]'::jsonb)
  into v_activity
  from (
    select ae.id, ae.created_at
    from public.activity_events ae
    where ae.group_id = p_group_id
    order by ae.created_at desc
    limit 20
  ) x;

  select coalesce(jsonb_agg(public.settlement_json(x.id) order by x.created_at desc), '[]'::jsonb)
  into v_settlements
  from (
    select s.id, s.created_at
    from public.settlements s
    where s.group_id = p_group_id
      and s.deleted_at is null
    order by s.created_at desc
    limit 20
  ) x;

  return jsonb_build_object(
    'group', v_group,
    'members', v_members,
    'my_net_minor', coalesce((
      select gn.net_minor from public.group_net(p_group_id) gn
      where gn.user_id = v_uid
    ), 0),
    'original_debts', v_original,
    'simplified_debts', v_simplified,
    'expenses', v_expenses,
    'activity', v_activity,
    'settlements', v_settlements
  );
end;
$$;

create or replace function public.get_friend(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_friend jsonb;
  v_direct bigint;
  v_shared integer;
  v_groups jsonb;
  v_expenses jsonb;
  v_activity jsonb;
  v_settlements jsonb;
begin
  if not public.is_friend_of(v_uid, p_user_id) then
    perform public.app_error('not_found', 'Friend not found.');
  end if;

  select jsonb_build_object(
    'user_id', p.id,
    'display_name', p.display_name,
    'net_minor', public.friend_net(v_uid, p.id)
  )
  into v_friend
  from public.profiles p
  where p.id = p_user_id and p.deleted_at is null;

  if v_friend is null then
    perform public.app_error('not_found', 'Friend not found.');
  end if;

  v_direct := -public.non_group_pair_net(v_uid, p_user_id);

  select count(distinct gm_self.group_id)
  into v_shared
  from public.group_members gm_self
  join public.group_members gm_friend
    on gm_friend.group_id = gm_self.group_id
   and gm_friend.user_id = p_user_id
   and gm_friend.left_at is null
  join public.groups g on g.id = gm_self.group_id and g.archived_at is null
  where gm_self.user_id = v_uid
    and gm_self.left_at is null;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', g.id,
      'name', g.name,
      'my_net_minor', coalesce((
        select gn.net_minor from public.group_net(g.id) gn where gn.user_id = v_uid
      ), 0),
      'pair_net_minor', coalesce((
        select case
          when gp.user_a = p_user_id then gp.net_minor
          else -gp.net_minor
        end
        from public.group_pairwise_net(g.id) gp
        where (gp.user_a = v_uid and gp.user_b = p_user_id)
           or (gp.user_a = p_user_id and gp.user_b = v_uid)
      ), 0)
    )
    order by g.name
  ), '[]'::jsonb)
  into v_groups
  from public.groups g
  join public.group_members self_member
    on self_member.group_id = g.id
   and self_member.user_id = v_uid
   and self_member.left_at is null
  join public.group_members friend_member
    on friend_member.group_id = g.id
   and friend_member.user_id = p_user_id
   and friend_member.left_at is null
  where g.archived_at is null;

  select coalesce(public.list_expenses(null, p_user_id, null, null, 15) -> 'items', '[]'::jsonb)
  into v_expenses;

  select coalesce(jsonb_agg(public.activity_json(x.id) order by x.created_at desc), '[]'::jsonb)
  into v_activity
  from (
    select distinct ae.id, ae.created_at
    from public.activity_events ae
    where (
      (
        ae.group_id is not null
        and public.is_group_member(ae.group_id, v_uid)
        and public.is_group_member(ae.group_id, p_user_id)
      )
      or (
        ae.expense_id is not null
        and public.can_read_expense(ae.expense_id, v_uid)
        and exists (
          select 1 from public.expense_participants ep
          where ep.expense_id = ae.expense_id and ep.user_id = p_user_id
        )
      )
      or (
        ae.settlement_id is not null
        and public.can_read_settlement(ae.settlement_id, v_uid)
        and exists (
          select 1 from public.settlements s
          where s.id = ae.settlement_id
            and (s.from_user_id = p_user_id or s.to_user_id = p_user_id)
        )
      )
    )
    order by ae.created_at desc
    limit 20
  ) x;

  select coalesce(jsonb_agg(public.settlement_json(x.id) order by x.created_at desc), '[]'::jsonb)
  into v_settlements
  from (
    select s.id, s.created_at
    from public.settlements s
    where s.deleted_at is null
      and (
        (s.from_user_id = v_uid and s.to_user_id = p_user_id)
        or (s.from_user_id = p_user_id and s.to_user_id = v_uid)
      )
    order by s.created_at desc
    limit 20
  ) x;

  return jsonb_build_object(
    'friend', v_friend,
    'direct_net_minor', v_direct,
    'shared_group_count', v_shared,
    'groups', v_groups,
    'expenses', v_expenses,
    'activity', v_activity,
    'settlements', v_settlements
  );
end;
$$;

grant execute on function public.get_settle_options(uuid) to authenticated;
grant execute on function public.get_group(uuid, integer) to authenticated;
grant execute on function public.get_friend(uuid) to authenticated;
