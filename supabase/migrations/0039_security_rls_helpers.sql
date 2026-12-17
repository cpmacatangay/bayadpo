-- Security remediation: keep cross-subject boolean policy helpers callable by
-- RLS policies without exposing them as authenticated /rpc endpoints.

create schema if not exists app_private;

create or replace function app_private.is_active_user(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_user and p.deleted_at is null
  );
$$;

create or replace function app_private.is_group_member(p_group uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p_group is not null
    and p_user is not null
    and exists (
      select 1
      from public.group_members gm
      where gm.group_id = p_group
        and gm.user_id = p_user
        and gm.left_at is null
    );
$$;

create or replace function app_private.is_friend_of(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p_a is not null
    and p_b is not null
    and p_a <> p_b
    and exists (
      select 1
      from public.friendships f
      where f.user_a = least(p_a, p_b)
        and f.user_b = greatest(p_a, p_b)
    );
$$;

create or replace function app_private.shares_group_with(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p_a is not null
    and p_b is not null
    and p_a <> p_b
    and exists (
      select 1
      from public.group_members a
      join public.group_members b on b.group_id = a.group_id
      where a.user_id = p_a
        and b.user_id = p_b
        and a.left_at is null
        and b.left_at is null
    );
$$;

create or replace function app_private.shares_expense_with(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p_a is not null
    and p_b is not null
    and p_a <> p_b
    and exists (
      select 1
      from public.expense_participants a
      join public.expense_participants b on b.expense_id = a.expense_id
      join public.expenses e on e.id = a.expense_id
      where a.user_id = p_a
        and b.user_id = p_b
        and e.deleted_at is null
    );
$$;

create or replace function app_private.can_read_expense(p_expense uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p_expense is not null
    and p_user is not null
    and app_private.is_active_user(p_user)
    and exists (
      select 1
      from public.expenses e
      where e.id = p_expense
        and e.deleted_at is null
        and (
          exists (
            select 1
            from public.expense_participants ep
            where ep.expense_id = e.id
              and ep.user_id = p_user
          )
          or (e.group_id is not null and app_private.is_group_member(e.group_id, p_user))
        )
    );
$$;

create or replace function app_private.can_read_settlement(p_settlement uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p_settlement is not null
    and p_user is not null
    and app_private.is_active_user(p_user)
    and exists (
      select 1
      from public.settlements s
      where s.id = p_settlement
        and (
          s.deleted_at is null
          or s.from_user_id = p_user
          or s.to_user_id = p_user
        )
        and (
          s.from_user_id = p_user
          or s.to_user_id = p_user
          or (s.group_id is not null and app_private.is_group_member(s.group_id, p_user))
        )
    );
$$;

create or replace function app_private.can_read_activity_event(p_event bigint, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p_event is not null
    and p_user is not null
    and app_private.is_active_user(p_user)
    and exists (
      select 1
      from public.activity_events ae
      where ae.id = p_event
        and (
          (ae.group_id is not null and app_private.is_group_member(ae.group_id, p_user))
          or (ae.expense_id is not null and app_private.can_read_expense(ae.expense_id, p_user))
          or (ae.settlement_id is not null and app_private.can_read_settlement(ae.settlement_id, p_user))
        )
    );
$$;

revoke execute on function app_private.is_active_user(uuid) from public, anon;
revoke execute on function app_private.is_group_member(uuid, uuid) from public, anon;
revoke execute on function app_private.is_friend_of(uuid, uuid) from public, anon;
revoke execute on function app_private.shares_group_with(uuid, uuid) from public, anon;
revoke execute on function app_private.shares_expense_with(uuid, uuid) from public, anon;
revoke execute on function app_private.can_read_expense(uuid, uuid) from public, anon;
revoke execute on function app_private.can_read_settlement(uuid, uuid) from public, anon;
revoke execute on function app_private.can_read_activity_event(bigint, uuid) from public, anon;

grant usage on schema app_private to authenticated;
grant execute on function app_private.is_active_user(uuid) to authenticated;
grant execute on function app_private.is_group_member(uuid, uuid) to authenticated;
grant execute on function app_private.is_friend_of(uuid, uuid) to authenticated;
grant execute on function app_private.shares_group_with(uuid, uuid) to authenticated;
grant execute on function app_private.shares_expense_with(uuid, uuid) to authenticated;
grant execute on function app_private.can_read_expense(uuid, uuid) to authenticated;
grant execute on function app_private.can_read_settlement(uuid, uuid) to authenticated;
grant execute on function app_private.can_read_activity_event(bigint, uuid) to authenticated;

drop policy if exists profiles_read_related on public.profiles;
create policy profiles_read_related on public.profiles
for select to authenticated
using (
  id = auth.uid()
  or (
    app_private.is_active_user(auth.uid())
    and (
      app_private.is_friend_of(auth.uid(), id)
      or app_private.shares_group_with(auth.uid(), id)
      or app_private.shares_expense_with(auth.uid(), id)
    )
  )
);

drop policy if exists groups_read_members on public.groups;
create policy groups_read_members on public.groups
for select to authenticated
using (app_private.is_group_member(id, auth.uid()));

drop policy if exists group_members_read_members on public.group_members;
create policy group_members_read_members on public.group_members
for select to authenticated
using (
  user_id = auth.uid()
  or app_private.is_group_member(group_id, auth.uid())
);

drop policy if exists expenses_read_authorized on public.expenses;
create policy expenses_read_authorized on public.expenses
for select to authenticated
using (app_private.can_read_expense(id, auth.uid()));

drop policy if exists expense_participants_read_authorized on public.expense_participants;
create policy expense_participants_read_authorized on public.expense_participants
for select to authenticated
using (app_private.can_read_expense(expense_id, auth.uid()));

drop policy if exists settlements_read_authorized on public.settlements;
create policy settlements_read_authorized on public.settlements
for select to authenticated
using (app_private.can_read_settlement(id, auth.uid()));

drop policy if exists comments_read_authorized on public.comments;
create policy comments_read_authorized on public.comments
for select to authenticated
using (app_private.can_read_expense(expense_id, auth.uid()));

drop policy if exists activity_read_authorized on public.activity_events;
create policy activity_read_authorized on public.activity_events
for select to authenticated
using (app_private.can_read_activity_event(id, auth.uid()));

revoke execute on function public.can_read_activity_event(bigint, uuid) from public, anon, authenticated;
revoke execute on function public.can_read_expense(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.can_read_settlement(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.is_friend_of(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.is_group_member(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.shares_expense_with(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.shares_group_with(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.is_active_user(uuid) from public, anon, authenticated;

create or replace function public.can_read_activity_event(p_event bigint, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p_event is not null
    and p_user is not null
    and public.is_active_user(p_user)
    and exists (
      select 1
      from public.activity_events ae
      where ae.id = p_event
        and (
          (ae.group_id is not null and public.is_group_member(ae.group_id, p_user))
          or (ae.expense_id is not null and public.can_read_expense(ae.expense_id, p_user))
          or (ae.settlement_id is not null and public.can_read_settlement(ae.settlement_id, p_user))
        )
    );
$$;
revoke execute on function public.can_read_activity_event(bigint, uuid) from public, anon, authenticated;
