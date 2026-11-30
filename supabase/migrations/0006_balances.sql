-- Derived balances. Positive net means the person is owed; negative means they owe.

create or replace function public.expense_repayments(p_expense uuid)
returns table (from_user_id uuid, to_user_id uuid, amount_minor bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with nets as (
    select
      ep.user_id,
      (ep.paid_share_minor - ep.owed_share_minor)::bigint as net_minor
    from public.expense_participants ep
    join public.expenses e on e.id = ep.expense_id
    where ep.expense_id = p_expense
      and e.deleted_at is null
  ),
  debtors as (
    select
      user_id,
      (-net_minor)::bigint as amount_minor,
      sum(-net_minor) over (order by user_id)::bigint as cumulative_minor
    from nets
    where net_minor < 0
  ),
  creditors as (
    select
      user_id,
      net_minor::bigint as amount_minor,
      sum(net_minor) over (order by user_id)::bigint as cumulative_minor
    from nets
    where net_minor > 0
  )
  select
    d.user_id,
    c.user_id,
    (least(d.cumulative_minor, c.cumulative_minor)
      - greatest(d.cumulative_minor - d.amount_minor, c.cumulative_minor - c.amount_minor))::bigint
  from debtors d
  join creditors c
    on d.cumulative_minor > (c.cumulative_minor - c.amount_minor)
   and c.cumulative_minor > (d.cumulative_minor - d.amount_minor)
  where (least(d.cumulative_minor, c.cumulative_minor)
      - greatest(d.cumulative_minor - d.amount_minor, c.cumulative_minor - c.amount_minor)) > 0;
$$;

create or replace function public.group_net(p_group uuid)
returns table (user_id uuid, net_minor bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with members as (
    select gm.user_id
    from public.group_members gm
    where gm.group_id = p_group
  ),
  expense_net as (
    select
      ep.user_id,
      sum(ep.paid_share_minor - ep.owed_share_minor)::bigint as net_minor
    from public.expense_participants ep
    join public.expenses e on e.id = ep.expense_id
    where e.group_id = p_group
      and e.deleted_at is null
    group by ep.user_id
  ),
  settlement_net as (
    select
      movement.user_id,
      sum(movement.net_minor)::bigint as net_minor
    from (
      select s.from_user_id as user_id, s.amount_minor as net_minor
      from public.settlements s
      where s.group_id = p_group and s.deleted_at is null
      union all
      select s.to_user_id as user_id, -s.amount_minor as net_minor
      from public.settlements s
      where s.group_id = p_group and s.deleted_at is null
    ) movement
    group by movement.user_id
  )
  select
    m.user_id,
    (coalesce(en.net_minor, 0) + coalesce(sn.net_minor, 0))::bigint as net_minor
  from members m
  left join expense_net en on en.user_id = m.user_id
  left join settlement_net sn on sn.user_id = m.user_id;
$$;

create or replace function public.group_pairwise_net(p_group uuid)
returns table (user_a uuid, user_b uuid, net_minor bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with expense_edges as (
    select r.from_user_id as debtor, r.to_user_id as creditor, r.amount_minor
    from public.expenses e
    cross join lateral public.expense_repayments(e.id) r
    where e.group_id = p_group
      and e.deleted_at is null
  ),
  settlement_edges as (
    select s.to_user_id as debtor, s.from_user_id as creditor, s.amount_minor
    from public.settlements s
    where s.group_id = p_group
      and s.deleted_at is null
  ),
  edges as (
    select * from expense_edges
    union all
    select * from settlement_edges
  ),
  signed as (
    select
      least(debtor, creditor) as user_a,
      greatest(debtor, creditor) as user_b,
      sum(case when debtor < creditor then amount_minor else -amount_minor end)::bigint as net_minor
    from edges
    group by least(debtor, creditor), greatest(debtor, creditor)
  )
  select user_a, user_b, net_minor
  from signed
  where net_minor <> 0;
$$;

create or replace function public.group_original_debts(p_group uuid)
returns table (from_user_id uuid, to_user_id uuid, amount_minor bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    case when p.net_minor > 0 then p.user_a else p.user_b end,
    case when p.net_minor > 0 then p.user_b else p.user_a end,
    abs(p.net_minor)::bigint
  from public.group_pairwise_net(p_group) p
  where p.net_minor <> 0
  order by 1, 2;
$$;

create or replace function public.group_simplified_debts(p_group uuid)
returns table (from_user_id uuid, to_user_id uuid, amount_minor bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with nets as (
    select gn.user_id, gn.net_minor
    from public.group_net(p_group) gn
    where gn.net_minor <> 0
  ),
  debtors as (
    select
      user_id,
      (-net_minor)::bigint as amount_minor,
      sum(-net_minor) over (order by user_id)::bigint as cumulative_minor
    from nets
    where net_minor < 0
  ),
  creditors as (
    select
      user_id,
      net_minor::bigint as amount_minor,
      sum(net_minor) over (order by user_id)::bigint as cumulative_minor
    from nets
    where net_minor > 0
  )
  select
    d.user_id,
    c.user_id,
    (least(d.cumulative_minor, c.cumulative_minor)
      - greatest(d.cumulative_minor - d.amount_minor, c.cumulative_minor - c.amount_minor))::bigint
  from debtors d
  join creditors c
    on d.cumulative_minor > (c.cumulative_minor - c.amount_minor)
   and c.cumulative_minor > (d.cumulative_minor - d.amount_minor)
  where (least(d.cumulative_minor, c.cumulative_minor)
      - greatest(d.cumulative_minor - d.amount_minor, c.cumulative_minor - c.amount_minor)) > 0
  order by 1, 2;
$$;

create or replace function public.non_group_pair_net(p_a uuid, p_b uuid)
returns bigint
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with edges as (
    select r.from_user_id as debtor, r.to_user_id as creditor, r.amount_minor
    from public.expenses e
    cross join lateral public.expense_repayments(e.id) r
    where e.group_id is null
      and e.deleted_at is null
      and exists (
        select 1 from public.expense_participants epa
        where epa.expense_id = e.id and epa.user_id = p_a
      )
      and exists (
        select 1 from public.expense_participants epb
        where epb.expense_id = e.id and epb.user_id = p_b
      )
      and (
        (r.from_user_id = p_a and r.to_user_id = p_b)
        or (r.from_user_id = p_b and r.to_user_id = p_a)
      )
    union all
    select s.to_user_id as debtor, s.from_user_id as creditor, s.amount_minor
    from public.settlements s
    where s.group_id is null
      and s.deleted_at is null
      and (
        (s.from_user_id = p_a and s.to_user_id = p_b)
        or (s.from_user_id = p_b and s.to_user_id = p_a)
      )
  )
  select coalesce(
    sum(
      case
        when debtor = p_a and creditor = p_b then amount_minor
        when debtor = p_b and creditor = p_a then -amount_minor
        else 0
      end
    ),
    0
  )::bigint
  from edges;
$$;

create or replace function public.friend_net(p_viewer uuid, p_friend uuid)
returns bigint
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with shared_groups as (
    select gm1.group_id
    from public.group_members gm1
    join public.group_members gm2 on gm2.group_id = gm1.group_id
    where gm1.user_id = p_viewer
      and gm2.user_id = p_friend
      and gm1.left_at is null
      and gm2.left_at is null
  ),
  group_pairs as (
    select gp.user_a, gp.user_b, gp.net_minor
    from shared_groups sg
    cross join lateral public.group_pairwise_net(sg.group_id) gp
    where (gp.user_a = p_viewer and gp.user_b = p_friend)
       or (gp.user_a = p_friend and gp.user_b = p_viewer)
  )
  select
    coalesce(
      (
        select sum(
          case
            when user_a = p_viewer and user_b = p_friend then -net_minor
            when user_a = p_friend and user_b = p_viewer then net_minor
            else 0
          end
        )::bigint
        from group_pairs
      ),
      0
    )
    + coalesce(-public.non_group_pair_net(p_viewer, p_friend), 0)::bigint;
$$;

create or replace function public.dashboard_totals(p_user uuid)
returns table (owed_minor bigint, owing_minor bigint, net_minor bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with group_nets as (
    select gn.net_minor
    from public.group_members gm
    cross join lateral public.group_net(gm.group_id) gn
    where gm.user_id = p_user
      and gm.left_at is null
      and gn.user_id = p_user
  ),
  friend_nets as (
    select public.friend_net(p_user, f.user_b) as net_minor
    from public.friendships f
    where f.user_a = p_user
    union all
    select public.friend_net(p_user, f.user_a) as net_minor
    from public.friendships f
    where f.user_b = p_user
  ),
  all_nets as (
    select net_minor from group_nets
    union all
    select net_minor from friend_nets
  )
  select
    coalesce(sum(greatest(net_minor, 0)), 0)::bigint,
    coalesce(sum(greatest(-net_minor, 0)), 0)::bigint,
    coalesce(sum(net_minor), 0)::bigint
  from all_nets;
$$;
