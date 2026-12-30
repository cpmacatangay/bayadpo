-- Audit fixes: serialize settlement undo with pair/group locks, keep archived
-- groups read-only for expense edits and comments, keep archived-group
-- balances settleable, and page activity with a (created_at, id) cursor.

create or replace function public.delete_settlement(p_settlement_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_settlement public.settlements%rowtype;
  v_from_name text;
  v_to_name text;
  v_summary text;
  v_other uuid;
begin
  select * into v_settlement
  from public.settlements
  where id = p_settlement_id and deleted_at is null;

  if not found then
    perform public.app_error('not_found', 'Payment not found.');
  end if;

  if v_uid <> v_settlement.from_user_id and v_uid <> v_settlement.to_user_id then
    perform public.app_error('forbidden', 'You can only undo a payment you are part of.');
  end if;

  if v_settlement.group_id is not null then
    perform public.lock_group(v_settlement.group_id);
  end if;

  perform public.lock_user_pair(v_settlement.from_user_id, v_settlement.to_user_id);

  select * into v_settlement
  from public.settlements
  where id = p_settlement_id and deleted_at is null
  for update;

  if not found then
    perform public.app_error('not_found', 'Payment not found.');
  end if;

  update public.settlements
  set deleted_at = now(), deleted_by = v_uid
  where id = p_settlement_id;

  select display_name into v_from_name from public.profiles where id = v_settlement.from_user_id;
  select display_name into v_to_name from public.profiles where id = v_settlement.to_user_id;

  v_summary := format(
    '%s undid a ₱%s payment between %s and %s',
    (select display_name from public.profiles where id = v_uid),
    to_char(v_settlement.amount_minor / 100.0, 'FM999,999,990.00'),
    v_from_name,
    v_to_name
  );

  insert into public.activity_events (
    group_id, settlement_id, actor_id, type, metadata
  )
  values (
    v_settlement.group_id,
    p_settlement_id,
    v_uid,
    'settlement_deleted',
    jsonb_build_object(
      'summary', v_summary,
      'from_user_id', v_settlement.from_user_id,
      'to_user_id', v_settlement.to_user_id,
      'amount_minor', v_settlement.amount_minor
    )
  );

  if v_settlement.group_id is not null then
    return public.get_group(v_settlement.group_id);
  end if;

  v_other := case
    when v_uid = v_settlement.from_user_id then v_settlement.to_user_id
    else v_settlement.from_user_id
  end;
  return public.get_friend(v_other);
end;
$$;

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

  if v_expense.group_id is not null and exists (
    select 1 from public.groups g
    where g.id = v_expense.group_id and g.archived_at is not null
  ) then
    perform public.app_error('forbidden', 'Archived groups cannot change expenses.');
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

  if v_expense.group_id is not null and exists (
    select 1 from public.groups g
    where g.id = v_expense.group_id and g.archived_at is not null
  ) then
    perform public.app_error('forbidden', 'Archived groups cannot change expenses.');
  end if;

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

create or replace function public.get_settle_options(p_friend_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_friend jsonb;
  v_direct bigint;
  v_contexts jsonb;
begin
  if not public.is_friend_of(v_uid, p_friend_id)
     and not public.shares_group_with(v_uid, p_friend_id) then
    perform public.app_error('not_found', 'Friend not found.');
  end if;

  select jsonb_build_object(
    'user_id', p.id,
    'display_name', p.display_name,
    'net_minor', public.friend_net(v_uid, p.id)
  )
  into v_friend
  from public.profiles p
  where p.id = p_friend_id and p.deleted_at is null;

  if v_friend is null then
    perform public.app_error('not_found', 'Friend not found.');
  end if;

  v_direct := public.non_group_pair_net(v_uid, p_friend_id);

  select coalesce(jsonb_agg(context order by sort_name, context ->> 'kind'), '[]'::jsonb)
  into v_contexts
  from (
    select
      jsonb_build_object(
        'kind', 'direct',
        'group_id', null,
        'group_name', null,
        'from_user_id', case when v_direct > 0 then v_uid else p_friend_id end,
        'to_user_id', case when v_direct > 0 then p_friend_id else v_uid end,
        'amount_minor', abs(v_direct)
      ) as context,
      ''::text as sort_name
    where v_direct <> 0

    union all

    select
      jsonb_build_object(
        'kind', 'group',
        'group_id', x.group_id,
        'group_name', x.group_name,
        'from_user_id', x.from_user_id,
        'to_user_id', x.to_user_id,
        'amount_minor', x.amount_minor
      ) as context,
      x.group_name as sort_name
    from (
      select
        g.id as group_id,
        g.name as group_name,
        edge.from_user_id,
        edge.to_user_id,
        edge.amount_minor
      from public.groups g
      join public.group_members self_member
        on self_member.group_id = g.id
       and self_member.user_id = v_uid
       and self_member.left_at is null
      join public.group_members friend_member
        on friend_member.group_id = g.id
       and friend_member.user_id = p_friend_id
       and friend_member.left_at is null
      cross join lateral (
        select d.from_user_id, d.to_user_id, d.amount_minor
        from public.group_original_debts(g.id) d
        where (d.from_user_id = v_uid and d.to_user_id = p_friend_id)
           or (d.from_user_id = p_friend_id and d.to_user_id = v_uid)
        limit 1
      ) edge
    ) x
  ) options;

  return jsonb_build_object(
    'friend', v_friend,
    'contexts', v_contexts
  );
end;
$$;

create or replace function public.has_open_balance_with(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    auth.uid() is not null
    and public.is_active_user(auth.uid())
    and p_user is not null
    and p_user <> auth.uid()
    and (
      coalesce(public.non_group_pair_net(auth.uid(), p_user), 0) <> 0
      or exists (
        select 1
        from public.groups g
        join public.group_members me
          on me.group_id = g.id
         and me.user_id = auth.uid()
         and me.left_at is null
        join public.group_members them
          on them.group_id = g.id
         and them.user_id = p_user
         and them.left_at is null
        cross join lateral public.group_original_debts(g.id) d
        where d.amount_minor > 0
          and (
            (d.from_user_id = auth.uid() and d.to_user_id = p_user)
            or (d.from_user_id = p_user and d.to_user_id = auth.uid())
          )
      )
    );
$$;

drop function if exists public.list_activity(uuid, timestamptz, integer);

create or replace function public.list_activity(
  p_group_id uuid default null,
  p_before timestamptz default null,
  p_limit integer default 20,
  p_before_id bigint default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_cursor_id bigint := coalesce(p_before_id, 0);
  v_items jsonb;
  v_next timestamptz;
  v_next_id bigint;
  v_count integer;
begin
  if p_group_id is not null and not public.is_group_member(p_group_id, v_uid) then
    perform public.app_error('not_found', 'Group not found.');
  end if;

  select count(*)
  into v_count
  from (
    select ae.id
    from public.activity_events ae
    where (p_group_id is null or ae.group_id = p_group_id)
      and (p_before is null or (ae.created_at, ae.id) < (p_before, v_cursor_id))
      and (
        (ae.group_id is not null and public.is_group_member(ae.group_id, v_uid))
        or (ae.expense_id is not null and public.can_read_expense(ae.expense_id, v_uid))
        or (ae.settlement_id is not null and public.can_read_settlement(ae.settlement_id, v_uid))
      )
    order by ae.created_at desc, ae.id desc
    limit v_limit
  ) counted;

  select coalesce(jsonb_agg(public.activity_json(x.id) order by x.created_at desc, x.id desc), '[]'::jsonb)
  into v_items
  from (
    select ae.id, ae.created_at
    from public.activity_events ae
    where (p_group_id is null or ae.group_id = p_group_id)
      and (p_before is null or (ae.created_at, ae.id) < (p_before, v_cursor_id))
      and (
        (ae.group_id is not null and public.is_group_member(ae.group_id, v_uid))
        or (ae.expense_id is not null and public.can_read_expense(ae.expense_id, v_uid))
        or (ae.settlement_id is not null and public.can_read_settlement(ae.settlement_id, v_uid))
      )
    order by ae.created_at desc, ae.id desc
    limit v_limit
  ) x;

  if v_count = v_limit then
    select x.created_at, x.id into v_next, v_next_id
    from (
      select ae.created_at, ae.id
      from public.activity_events ae
      where (p_group_id is null or ae.group_id = p_group_id)
        and (p_before is null or (ae.created_at, ae.id) < (p_before, v_cursor_id))
        and (
          (ae.group_id is not null and public.is_group_member(ae.group_id, v_uid))
          or (ae.expense_id is not null and public.can_read_expense(ae.expense_id, v_uid))
          or (ae.settlement_id is not null and public.can_read_settlement(ae.settlement_id, v_uid))
        )
      order by ae.created_at desc, ae.id desc
      limit v_limit
    ) x
    order by x.created_at asc, x.id asc
    limit 1;
  end if;

  return jsonb_build_object(
    'items', v_items,
    'next_before', v_next,
    'next_before_id', v_next_id
  );
end;
$$;

revoke execute on function public.list_activity(uuid, timestamptz, integer, bigint) from public, anon;
grant execute on function public.list_activity(uuid, timestamptz, integer, bigint) to authenticated;
