-- Expense edits and deletes take the same group/pair locks as creates and
-- settlements, so a member removal or archive cannot race a share change.

create or replace function public.lock_user_pairs(p_users uuid[])
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ids uuid[];
  v_i integer;
  v_j integer;
begin
  select array_agg(distinct u order by u) into v_ids from unnest(p_users) u;

  if v_ids is null or array_length(v_ids, 1) < 2 then
    return;
  end if;

  for v_i in 1..array_length(v_ids, 1) loop
    for v_j in v_i + 1..array_length(v_ids, 1) loop
      perform public.lock_user_pair(v_ids[v_i], v_ids[v_j]);
    end loop;
  end loop;
end;
$$;

revoke execute on function public.lock_user_pairs(uuid[]) from public, anon, authenticated;

create or replace function public.update_expense(
  p_expense_id uuid,
  p_version integer,
  p_expense jsonb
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
  v_group_id uuid;
  v_description text;
  v_details text;
  v_expense_date date;
  v_cost bigint;
  v_currency text;
  v_category integer;
  v_method public.split_method;
  v_participants jsonb;
  v_count integer;
  v_old_summary text;
  v_lock_ids uuid[];
  v_new_ids uuid[];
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
      perform public.app_error('forbidden', 'Only the creator or a payer may edit this expense.');
    end if;
  end if;

  if p_version is null or p_version <> v_current.version then
    perform public.app_error('stale_version', 'This expense changed. Reload it and try again.');
  end if;

  v_group_id := coalesce(nullif(p_expense ->> 'group_id', '')::uuid, v_current.group_id);
  v_description := trim(coalesce(p_expense ->> 'description', ''));
  v_details := nullif(p_expense ->> 'details', '');
  v_expense_date := coalesce(
    nullif(p_expense ->> 'expense_date', '')::date,
    v_current.expense_date
  );
  v_cost := nullif(p_expense ->> 'cost_minor', '')::bigint;
  v_currency := coalesce(nullif(p_expense ->> 'currency_code', ''), 'PHP');
  v_category := nullif(p_expense ->> 'category_id', '')::integer;
  v_method := (p_expense ->> 'split_method')::public.split_method;
  v_participants := p_expense -> 'participants';

  if v_group_id is distinct from v_current.group_id then
    perform public.app_error('validation_failed', 'An expense cannot move between groups.');
  end if;
  if v_currency <> 'PHP' then
    perform public.app_error('validation_failed', 'The MVP supports PHP only.');
  end if;
  if char_length(v_description) < 1 or char_length(v_description) > 120 then
    perform public.app_error('validation_failed', 'Description must be 1-120 characters.');
  end if;
  if v_details is not null and char_length(v_details) > 1000 then
    perform public.app_error('validation_failed', 'Notes must be at most 1000 characters.');
  end if;
  if v_cost is null or v_cost <= 0 then
    perform public.app_error('validation_failed', 'Cost must be greater than zero.');
  end if;
  if v_method is null or jsonb_typeof(v_participants) <> 'array' then
    perform public.app_error('validation_failed', 'Choose a split method and participants.');
  end if;

  v_count := jsonb_array_length(v_participants);
  if v_count < 2 or v_count > 20 then
    perform public.app_error('validation_failed', 'An expense must have between 2 and 20 participants.');
  end if;

  if v_current.group_id is null then
    select array_agg((x ->> 'user_id')::uuid) into v_new_ids
    from jsonb_array_elements(v_participants) x;

    perform public.lock_user_pairs(v_new_ids);
  end if;

  if v_group_id is not null then
    if exists (
      select 1
      from jsonb_array_elements(v_participants) x
      where not public.is_group_member(v_group_id, (x ->> 'user_id')::uuid)
        and not exists (
          select 1 from public.expense_participants ep
          where ep.expense_id = p_expense_id and ep.user_id = (x ->> 'user_id')::uuid
        )
    ) then
      perform public.app_error('validation_failed', 'New participants must be active group members.');
    end if;
  else
    if exists (
      select 1
      from jsonb_array_elements(v_participants) x
      where (x ->> 'user_id')::uuid <> v_uid
        and not public.is_friend_of(v_uid, (x ->> 'user_id')::uuid)
        and not exists (
          select 1 from public.expense_participants ep
          where ep.expense_id = p_expense_id and ep.user_id = (x ->> 'user_id')::uuid
        )
    ) then
      perform public.app_error('validation_failed', 'New participants must be friends.');
    end if;
  end if;

  v_old_summary := v_current.description || ' · ₱' || to_char(v_current.cost_minor / 100.0, 'FM999,999,990.00');

  delete from public.expense_participants where expense_id = p_expense_id;

  insert into public.expense_participants (
    expense_id, user_id, paid_share_minor, owed_share_minor, split_value
  )
  select p_expense_id, s.user_id, s.paid_share_minor, s.owed_share_minor, s.split_value
  from public.compute_expense_shares(v_cost, v_method, v_participants) s;

  update public.expenses
  set description = v_description,
      details = v_details,
      expense_date = v_expense_date,
      cost_minor = v_cost,
      category_id = v_category,
      split_method = v_method,
      updated_by = v_uid,
      version = version + 1
  where id = p_expense_id;

  insert into public.activity_events (group_id, expense_id, actor_id, type, metadata)
  values (
    v_group_id,
    p_expense_id,
    v_uid,
    'expense_updated',
    jsonb_build_object(
      'summary', 'Updated ' || v_description || ' · ₱' || to_char(v_cost / 100.0, 'FM999,999,990.00'),
      'before', v_old_summary,
      'after', v_description || ' · ₱' || to_char(v_cost / 100.0, 'FM999,999,990.00')
    )
  );

  return public.get_expense(p_expense_id);
end;
$$;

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
      perform public.app_error('forbidden', 'Only the creator or a payer may delete this expense.');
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
