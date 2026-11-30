-- Expense comments. Comments are visible to anyone who can read the expense;
-- only the author can delete their own comment.

create or replace function public.add_comment(p_expense_id uuid, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_body text := trim(coalesce(p_body, ''));
  v_expense public.expenses%rowtype;
  v_comment_id uuid;
  v_actor text;
begin
  if not public.can_read_expense(p_expense_id, v_uid) then
    perform public.app_error('not_found', 'Expense not found.');
  end if;

  if char_length(v_body) < 1 or char_length(v_body) > 1000 then
    perform public.app_error('validation_failed', 'Keep the comment to 1,000 characters or fewer.');
  end if;

  select * into v_expense
  from public.expenses
  where id = p_expense_id and deleted_at is null;

  if not found then
    perform public.app_error('not_found', 'Expense not found.');
  end if;

  insert into public.comments (expense_id, author_id, body)
  values (p_expense_id, v_uid, v_body)
  returning id into v_comment_id;

  select display_name into v_actor from public.profiles where id = v_uid;

  insert into public.activity_events (group_id, expense_id, actor_id, type, metadata)
  values (
    v_expense.group_id,
    p_expense_id,
    v_uid,
    'comment_created',
    jsonb_build_object(
      'summary', format('%s commented on “%s”', v_actor, v_expense.description),
      'comment_id', v_comment_id
    )
  );

  return public.get_expense(p_expense_id);
end;
$$;

create or replace function public.delete_comment(p_comment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_comment public.comments%rowtype;
  v_expense public.expenses%rowtype;
  v_actor text;
begin
  select * into v_comment
  from public.comments
  where id = p_comment_id and deleted_at is null;

  if not found then
    perform public.app_error('not_found', 'Comment not found.');
  end if;

  if v_comment.author_id <> v_uid then
    perform public.app_error('forbidden', 'Only the author can delete this comment.');
  end if;

  if not public.can_read_expense(v_comment.expense_id, v_uid) then
    perform public.app_error('not_found', 'Comment not found.');
  end if;

  select * into v_expense
  from public.expenses
  where id = v_comment.expense_id and deleted_at is null;

  update public.comments
  set deleted_at = now(), deleted_by = v_uid
  where id = p_comment_id;

  select display_name into v_actor from public.profiles where id = v_uid;

  insert into public.activity_events (group_id, expense_id, actor_id, type, metadata)
  values (
    v_expense.group_id,
    v_comment.expense_id,
    v_uid,
    'comment_deleted',
    jsonb_build_object(
      'summary', format('%s deleted a comment on “%s”', v_actor, v_expense.description),
      'comment_id', p_comment_id
    )
  );

  return public.get_expense(v_comment.expense_id);
end;
$$;

grant execute on function public.add_comment(uuid, text) to authenticated;
grant execute on function public.delete_comment(uuid) to authenticated;
