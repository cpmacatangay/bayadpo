-- A closed profile must not read shared records through PostgREST while an
-- old access token is still valid. RLS policies call these helpers, so the
-- active-profile gate is enforced for direct table reads too.

create or replace function public.is_active_user(p_user uuid)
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

revoke execute on function public.is_active_user(uuid) from public, anon;
grant execute on function public.is_active_user(uuid) to authenticated;

create or replace function public.can_read_expense(p_expense uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p_expense is not null
    and p_user is not null
    and public.is_active_user(p_user)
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
          or (e.group_id is not null and public.is_group_member(e.group_id, p_user))
        )
    );
$$;

create or replace function public.can_read_settlement(p_settlement uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p_settlement is not null
    and p_user is not null
    and public.is_active_user(p_user)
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
          or (s.group_id is not null and public.is_group_member(s.group_id, p_user))
        )
    );
$$;

drop policy if exists profiles_read_related on public.profiles;
create policy profiles_read_related on public.profiles
for select to authenticated
using (
  id = auth.uid()
  or (
    public.is_active_user(auth.uid())
    and (
      public.is_friend_of(auth.uid(), id)
      or public.shares_group_with(auth.uid(), id)
      or public.shares_expense_with(auth.uid(), id)
    )
  )
);
