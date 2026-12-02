-- Serialize balance writes with the same locks the membership and settlement
-- rules already take: group writes lock the group, direct writes lock every
-- participant pair. This closes the remove-vs-expense and settlement-vs-expense
-- races.

create or replace function public.create_expense(p_expense jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_expense_id uuid;
  v_existing uuid;
  v_group_id uuid;
  v_description text;
  v_details text;
  v_expense_date date;
  v_cost bigint;
  v_currency text;
  v_category integer;
  v_method public.split_method;
  v_client_request_id uuid;
  v_participants jsonb;
  v_count integer;
  v_ids uuid[];
  v_i integer;
  v_j integer;
begin
  v_group_id := nullif(p_expense ->> 'group_id', '')::uuid;
  v_description := trim(coalesce(p_expense ->> 'description', ''));
  v_details := nullif(p_expense ->> 'details', '');
  v_expense_date := coalesce(
    nullif(p_expense ->> 'expense_date', '')::date,
    (now() at time zone 'Asia/Manila')::date
  );
  v_cost := nullif(p_expense ->> 'cost_minor', '')::bigint;
  v_currency := coalesce(nullif(p_expense ->> 'currency_code', ''), 'PHP');
  v_category := nullif(p_expense ->> 'category_id', '')::integer;
  v_method := (p_expense ->> 'split_method')::public.split_method;
  v_client_request_id := (p_expense ->> 'client_request_id')::uuid;
  v_participants := p_expense -> 'participants';

  select id into v_existing
  from public.expenses
  where created_by = v_uid and client_request_id = v_client_request_id;

  if v_existing is not null then
    return public.get_expense(v_existing);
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
  if v_currency <> 'PHP' then
    perform public.app_error('validation_failed', 'The MVP supports PHP only.');
  end if;
  if v_method is null then
    perform public.app_error('validation_failed', 'Choose a split method.');
  end if;
  if v_client_request_id is null then
    perform public.app_error('validation_failed', 'A client request id is required.');
  end if;
  if jsonb_typeof(v_participants) <> 'array' then
    perform public.app_error('validation_failed', 'Participants must be an array.');
  end if;

  v_count := jsonb_array_length(v_participants);
  if v_count < 2 or v_count > 20 then
    perform public.app_error('validation_failed', 'An expense must have between 2 and 20 participants.');
  end if;

  if v_group_id is not null then
    perform public.lock_group(v_group_id);
  else
    select array_agg((x ->> 'user_id')::uuid order by (x ->> 'user_id')::uuid)
    into v_ids
    from jsonb_array_elements(v_participants) x;

    for v_i in 1..v_count loop
      for v_j in v_i + 1..v_count loop
        perform public.lock_user_pair(v_ids[v_i], v_ids[v_j]);
      end loop;
    end loop;
  end if;

  if v_group_id is not null then
    if not public.is_group_member(v_group_id, v_uid) then
      perform public.app_error('not_found', 'Group not found.');
    end if;
    if exists (select 1 from public.groups g where g.id = v_group_id and g.archived_at is not null) then
      perform public.app_error('forbidden', 'Archived groups cannot receive new expenses.');
    end if;
    if exists (
      select 1
      from jsonb_array_elements(v_participants) x
      where not public.is_group_member(v_group_id, (x ->> 'user_id')::uuid)
    ) then
      perform public.app_error('validation_failed', 'Every participant must be an active group member.');
    end if;
  else
    if not exists (
      select 1 from jsonb_array_elements(v_participants) x
      where (x ->> 'user_id')::uuid = v_uid
    ) then
      perform public.app_error('validation_failed', 'You must be a participant in a non-group expense.');
    end if;
    if exists (
      select 1
      from jsonb_array_elements(v_participants) x
      where (x ->> 'user_id')::uuid <> v_uid
        and not public.is_friend_of(v_uid, (x ->> 'user_id')::uuid)
    ) then
      perform public.app_error('validation_failed', 'Non-group participants must be friends.');
    end if;
  end if;

  insert into public.expenses (
    group_id, description, details, expense_date, cost_minor, currency_code,
    category_id, split_method, created_by, updated_by, client_request_id
  )
  values (
    v_group_id, v_description, v_details, v_expense_date, v_cost, 'PHP',
    v_category, v_method, v_uid, v_uid, v_client_request_id
  )
  returning id into v_expense_id;

  insert into public.expense_participants (
    expense_id, user_id, paid_share_minor, owed_share_minor, split_value
  )
  select v_expense_id, s.user_id, s.paid_share_minor, s.owed_share_minor, s.split_value
  from public.compute_expense_shares(v_cost, v_method, v_participants) s;

  insert into public.activity_events (group_id, expense_id, actor_id, type, metadata)
  values (
    v_group_id,
    v_expense_id,
    v_uid,
    'expense_created',
    jsonb_build_object(
      'summary', 'Added ' || v_description || ' · ₱' || to_char(v_cost / 100.0, 'FM999,999,990.00'),
      'description', v_description,
      'cost_minor', v_cost
    )
  );

  return public.get_expense(v_expense_id);
exception
  when unique_violation then
    select id into v_existing
    from public.expenses
    where created_by = v_uid and client_request_id = v_client_request_id;

    if v_existing is not null then
      return public.get_expense(v_existing);
    end if;
    raise;
end;
$$;

create or replace function public.create_settlement(
  p_from_user_id uuid,
  p_to_user_id uuid,
  p_amount_minor bigint,
  p_group_id uuid default null,
  p_settlement_date date default null,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_amount bigint := p_amount_minor;
  v_date date := coalesce(p_settlement_date, (now() at time zone 'Asia/Manila')::date);
  v_outstanding bigint := 0;
  v_original_forward bigint := 0;
  v_original_reverse bigint := 0;
  v_id uuid;
  v_from_name text;
  v_to_name text;
  v_summary text;
  v_other uuid;
begin
  if p_from_user_id is null or p_to_user_id is null or p_from_user_id = p_to_user_id then
    perform public.app_error('validation_failed', 'Choose two different people.');
  end if;

  if v_uid <> p_from_user_id and v_uid <> p_to_user_id then
    perform public.app_error('forbidden', 'You can only record a payment you are part of.');
  end if;

  if v_amount is null or v_amount <= 0 then
    perform public.app_error('validation_failed', 'Payment must be greater than zero.');
  end if;

  if p_note is not null and char_length(p_note) > 300 then
    perform public.app_error('validation_failed', 'Keep the note to 300 characters or fewer.');
  end if;

  select display_name into v_from_name
  from public.profiles where id = p_from_user_id and deleted_at is null;
  select display_name into v_to_name
  from public.profiles where id = p_to_user_id and deleted_at is null;

  if v_from_name is null or v_to_name is null then
    perform public.app_error('not_found', 'One of those people is no longer available.');
  end if;

  if p_group_id is not null then
    perform public.lock_group(p_group_id);
  end if;

  perform public.lock_user_pair(p_from_user_id, p_to_user_id);

  if p_group_id is not null then
    if not public.is_group_member(p_group_id, p_from_user_id)
       or not public.is_group_member(p_group_id, p_to_user_id) then
      perform public.app_error('not_found', 'Group not found.');
    end if;

    select coalesce((
      select d.amount_minor from public.group_original_debts(p_group_id) d
      where d.from_user_id = p_from_user_id and d.to_user_id = p_to_user_id
    ), 0) into v_original_forward;

    select coalesce((
      select d.amount_minor from public.group_original_debts(p_group_id) d
      where d.from_user_id = p_to_user_id and d.to_user_id = p_from_user_id
    ), 0) into v_original_reverse;

    if v_original_forward > 0 then
      v_outstanding := v_original_forward;
    elsif v_original_reverse > 0 then
      perform public.app_error(
        'validation_failed',
        'The payment direction does not match the group balance.'
      );
    else
      perform public.app_error('validation_failed', 'There is no balance to settle in this group.');
    end if;

    if v_amount > v_outstanding then
      perform public.app_error(
        'validation_failed',
        'The payment is more than the outstanding balance.'
      );
    end if;

    insert into public.settlements (
      group_id, from_user_id, to_user_id, amount_minor, settlement_date, note, created_by
    )
    values (p_group_id, p_from_user_id, p_to_user_id, v_amount, v_date, p_note, v_uid)
    returning id into v_id;

    v_summary := format(
      '%s recorded a ₱%s payment to %s',
      v_from_name,
      to_char(v_amount / 100.0, 'FM999,999,990.00'),
      v_to_name
    );

    insert into public.activity_events (
      group_id, settlement_id, actor_id, type, metadata
    )
    values (
      p_group_id,
      v_id,
      v_uid,
      'settlement_created',
      jsonb_build_object(
        'summary', v_summary,
        'from_user_id', p_from_user_id,
        'to_user_id', p_to_user_id,
        'amount_minor', v_amount
      )
    );

    return public.get_group(p_group_id);
  else
    if not public.is_friend_of(p_from_user_id, p_to_user_id) then
      perform public.app_error('not_found', 'Friend not found.');
    end if;

    v_outstanding := public.non_group_pair_net(p_from_user_id, p_to_user_id);

    if v_outstanding <= 0 then
      if public.non_group_pair_net(p_to_user_id, p_from_user_id) > 0 then
        perform public.app_error(
          'validation_failed',
          'The payment direction does not match the outstanding balance.'
        );
      else
        perform public.app_error('validation_failed', 'There is no direct balance to settle.');
      end if;
    end if;

    if v_amount > v_outstanding then
      perform public.app_error(
        'validation_failed',
        'The payment is more than the outstanding balance.'
      );
    end if;

    insert into public.settlements (
      group_id, from_user_id, to_user_id, amount_minor, settlement_date, note, created_by
    )
    values (null, p_from_user_id, p_to_user_id, v_amount, v_date, p_note, v_uid)
    returning id into v_id;

    v_summary := format(
      '%s recorded a ₱%s payment to %s',
      v_from_name,
      to_char(v_amount / 100.0, 'FM999,999,990.00'),
      v_to_name
    );

    insert into public.activity_events (
      group_id, settlement_id, actor_id, type, metadata
    )
    values (
      null,
      v_id,
      v_uid,
      'settlement_created',
      jsonb_build_object(
        'summary', v_summary,
        'from_user_id', p_from_user_id,
        'to_user_id', p_to_user_id,
        'amount_minor', v_amount
      )
    );

    v_other := case when v_uid = p_from_user_id then p_to_user_id else p_from_user_id end;
    return public.get_friend(v_other);
  end if;
end;
$$;
