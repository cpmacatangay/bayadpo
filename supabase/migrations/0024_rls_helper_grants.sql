-- RLS policies execute as the querying role. These boolean helpers must be
-- callable by authenticated clients for the policies to work; the data-
-- returning helpers stay internal.

grant execute on function public.can_read_activity_event(bigint, uuid) to authenticated;
grant execute on function public.can_read_expense(uuid, uuid) to authenticated;
grant execute on function public.can_read_settlement(uuid, uuid) to authenticated;
grant execute on function public.is_friend_of(uuid, uuid) to authenticated;
grant execute on function public.is_group_member(uuid, uuid) to authenticated;
grant execute on function public.shares_expense_with(uuid, uuid) to authenticated;
grant execute on function public.shares_group_with(uuid, uuid) to authenticated;
