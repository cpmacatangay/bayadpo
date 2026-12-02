-- Close the public-function hole: client roles may only execute the RPCs the
-- app actually calls. Helpers stay internal to security-definer functions.

revoke execute on all functions in schema public from public;
revoke execute on all functions in schema public from anon;
revoke execute on all functions in schema public from authenticated;

grant execute on function public.get_join_preview(text) to anon, authenticated;

grant execute on function public.accept_group_invite(text) to authenticated;
grant execute on function public.account_closure_status() to authenticated;
grant execute on function public.add_comment(uuid, text) to authenticated;
grant execute on function public.add_friend(text) to authenticated;
grant execute on function public.add_group_member(uuid, text) to authenticated;
grant execute on function public.archive_group(uuid) to authenticated;
grant execute on function public.close_account() to authenticated;
grant execute on function public.create_expense(jsonb) to authenticated;
grant execute on function public.create_group(text, public.group_type, boolean, text[]) to authenticated;
grant execute on function public.create_group_invite(uuid, text) to authenticated;
grant execute on function public.create_settlement(uuid, uuid, bigint, uuid, date, text) to authenticated;
grant execute on function public.delete_comment(uuid) to authenticated;
grant execute on function public.delete_expense(uuid, integer) to authenticated;
grant execute on function public.delete_settlement(uuid) to authenticated;
grant execute on function public.get_dashboard() to authenticated;
grant execute on function public.get_expense(uuid) to authenticated;
grant execute on function public.get_friend(uuid) to authenticated;
grant execute on function public.get_group(uuid, integer) to authenticated;
grant execute on function public.get_settle_options(uuid) to authenticated;
grant execute on function public.list_activity(uuid, timestamp with time zone, integer) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.remove_group_member(uuid, uuid) to authenticated;
grant execute on function public.update_expense(uuid, integer, jsonb) to authenticated;
grant execute on function public.update_group(uuid, text, public.group_type, boolean) to authenticated;
grant execute on function public.update_profile(text, text) to authenticated;
