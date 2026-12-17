-- Security remediation: keep delete denials non-enumerating, sort bulk lock
-- acquisition, reject writes on archived groups, and tighten later RPC grants.

create or replace function public.delete_expense(
  p_expense_id uuid,
  p_version integer
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_current public.expenses%rowtype;
  v_current_group uuid;
  v_lock_ids uuid[];
begin
  select group_id into v_current_group
  from public.expenses
  where id = p_expense_id and deleted_at is null;

  if v_current_group is not null then
    perform public.lock_group(v_current_group);
  end if;

  select * into v_current
  from public.expenses
  where id = p_expense_id and deleted_at is null
  for update;

  if not found then
    perform public.app_error('not_found', 'Expense not found.');
  end if;

  if v_current.group_id is not null then
    if not public.is_group_member(v_current.group_id, v_uid) then
      perform public.app_error('not_found', 'Expense not found.');
    end if;

    if exists (
      select 1 from public.groups g
      where g.id = v_current.group_id and g.archived_at is not null
    ) then
      perform public.app_error('forbidden', 'Archived groups cannot change expenses.');
    end if;
  else
    select array_agg(user_id) into v_lock_ids
    from public.expense_participants
    where expense_id = p_expense_id;

    perform public.lock_user_pairs(v_lock_ids);

    if v_current.created_by <> v_uid
       and not exists (
         select 1 from public.expense_participants ep
         where ep.expense_id = p_expense_id and ep.user_id = v_uid and ep.paid_share_minor > 0
       ) then
      perform public.app_error('not_found', 'Expense not found.');
    end if;
  end if;

  if p_version is null or p_version <> v_current.version then
    perform public.app_error('stale_version', 'This expense changed. Reload it and try again.');
  end if;

  update public.expenses
  set deleted_at = now(), deleted_by = v_uid
  where id = p_expense_id;

  insert into public.activity_events (group_id, expense_id, actor_id, type, metadata)
  values (
    v_current.group_id,
    p_expense_id,
    v_uid,
    'expense_deleted',
    jsonb_build_object(
      'summary', 'Deleted ' || v_current.description || ' · ₱' || to_char(v_current.cost_minor / 100.0, 'FM999,999,990.00'),
      'description', v_current.description,
      'cost_minor', v_current.cost_minor
    )
  );

  return jsonb_build_object('success', true);
end;
$$;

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

  select array_agg(distinct ids.id order by ids.id) into v_ids
  from unnest(p_expense_ids) as ids(id);

  foreach v_id in array v_ids loop
    select version into v_version
    from public.expenses
    where id = v_id and deleted_at is null;

    if not found then
      perform public.app_error('not_found', 'Expense not found.');
    end if;

    perform public.delete_expense(v_id, v_version);
    v_deleted := v_deleted + 1;
  end loop;

  return v_deleted;
end;
$$;

revoke execute on function public.delete_expenses(uuid[]) from public, anon;
