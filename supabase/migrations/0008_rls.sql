-- Row Level Security and direct table privileges.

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

alter table public.currencies enable row level security;
alter table public.categories enable row level security;
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_invites enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_participants enable row level security;
alter table public.settlements enable row level security;
alter table public.comments enable row level security;
alter table public.activity_events enable row level security;

drop policy if exists currencies_read on public.currencies;
create policy currencies_read on public.currencies
for select to anon, authenticated
using (true);

drop policy if exists categories_read on public.categories;
create policy categories_read on public.categories
for select to anon, authenticated
using (true);

drop policy if exists profiles_read_related on public.profiles;
create policy profiles_read_related on public.profiles
for select to authenticated
using (
  id = auth.uid()
  or public.is_friend_of(auth.uid(), id)
  or public.shares_group_with(auth.uid(), id)
  or public.shares_expense_with(auth.uid(), id)
);

drop policy if exists friendships_read_own on public.friendships;
create policy friendships_read_own on public.friendships
for select to authenticated
using (user_a = auth.uid() or user_b = auth.uid());

drop policy if exists groups_read_members on public.groups;
create policy groups_read_members on public.groups
for select to authenticated
using (public.is_group_member(id, auth.uid()));

drop policy if exists group_members_read_members on public.group_members;
create policy group_members_read_members on public.group_members
for select to authenticated
using (
  user_id = auth.uid()
  or public.is_group_member(group_id, auth.uid())
);

-- group_invites has no client policy. Tokens and invitee emails are RPC-only.

drop policy if exists expenses_read_authorized on public.expenses;
create policy expenses_read_authorized on public.expenses
for select to authenticated
using (public.can_read_expense(id, auth.uid()));

drop policy if exists expense_participants_read_authorized on public.expense_participants;
create policy expense_participants_read_authorized on public.expense_participants
for select to authenticated
using (public.can_read_expense(expense_id, auth.uid()));

drop policy if exists settlements_read_authorized on public.settlements;
create policy settlements_read_authorized on public.settlements
for select to authenticated
using (public.can_read_settlement(id, auth.uid()));

drop policy if exists comments_read_authorized on public.comments;
create policy comments_read_authorized on public.comments
for select to authenticated
using (public.can_read_expense(expense_id, auth.uid()));

drop policy if exists activity_read_authorized on public.activity_events;
create policy activity_read_authorized on public.activity_events
for select to authenticated
using (public.can_read_activity_event(id, auth.uid()));

revoke all on public.currencies from anon, authenticated;
revoke all on public.categories from anon, authenticated;
revoke all on public.profiles from anon, authenticated;
revoke all on public.friendships from anon, authenticated;
revoke all on public.groups from anon, authenticated;
revoke all on public.group_members from anon, authenticated;
revoke all on public.group_invites from anon, authenticated;
revoke all on public.expenses from anon, authenticated;
revoke all on public.expense_participants from anon, authenticated;
revoke all on public.settlements from anon, authenticated;
revoke all on public.comments from anon, authenticated;
revoke all on public.activity_events from anon, authenticated;

grant select on public.currencies to anon, authenticated;
grant select on public.categories to anon, authenticated;
grant select on public.profiles to authenticated;
grant select on public.friendships to authenticated;
grant select on public.groups to authenticated;
grant select on public.group_members to authenticated;
grant select on public.expenses to authenticated;
grant select on public.expense_participants to authenticated;
grant select on public.settlements to authenticated;
grant select on public.comments to authenticated;
grant select on public.activity_events to authenticated;
