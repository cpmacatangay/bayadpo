-- Dashboard totals must count each person once, not group rows plus friend rows.
-- A friend's net already includes every shared group, so summing group nets and
-- friend nets double-counts a group balance. Build the distinct counterparties
-- first, then read each pair's net once.
create or replace function public.dashboard_totals(p_user uuid)
returns table (owed_minor bigint, owing_minor bigint, net_minor bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with counterparties as (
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
  nets as (
    select public.friend_net(p_user, c.other_id) as net_minor
    from counterparties c
  )
  select
    coalesce(sum(greatest(net_minor, 0)), 0)::bigint,
    coalesce(sum(greatest(-net_minor, 0)), 0)::bigint,
    coalesce(sum(net_minor), 0)::bigint
  from nets;
$$;
