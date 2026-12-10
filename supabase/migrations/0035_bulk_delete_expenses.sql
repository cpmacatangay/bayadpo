create or replace function public.delete_expenses(p_expense_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ids uuid[];
  v_id uuid;
  v_version integer;
  v_deleted integer := 0;
begin
  perform public.require_auth();

  if p_expense_ids is null or cardinality(p_expense_ids) = 0 then
    perform public.app_error('validation_failed', 'Choose at least one expense.');
  end if;

  if cardinality(p_expense_ids) > 50 then
    perform public.app_error('validation_failed', 'Delete at most 50 expenses at a time.');
  end if;

  select array_agg(distinct ids.id) into v_ids
  from unnest(p_expense_ids) as ids(id);

  foreach v_id in array v_ids loop
    select version into v_version
    from public.expenses
    where id = v_id and deleted_at is null;

    if not found then
      perform public.app_error('not_found', 'An expense was already removed. Refresh and try again.');
    end if;

    perform public.delete_expense(v_id, v_version);
    v_deleted := v_deleted + 1;
  end loop;

  return v_deleted;
end;
$$;

grant execute on function public.delete_expenses(uuid[]) to authenticated;
