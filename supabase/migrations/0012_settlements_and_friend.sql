-- Friend detail and reversible settlement records. These are the write/read
-- functions the detail and settle surfaces need; no money moves.
create or replace function public.activity_json(p_event_id bigint)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', ae.id,
    'type', ae.type,
    'actor', jsonb_build_object('id', p.id, 'display_name', p.display_name),
    'group_id', ae.group_id,
    'group_name', g.name,
    'expense_id', ae.expense_id,
    'settlement_id', ae.settlement_id,
    'summary', coalesce(ae.metadata ->> 'summary', ''),
    'metadata', ae.metadata,
    'created_at', ae.created_at
  )
  from public.activity_events ae
  join public.profiles p on p.id = ae.actor_id
  left join public.groups g on g.id = ae.group_id
  where ae.id = p_event_id;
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

create or replace function public.get_friend(p_user_id uuid)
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
  v_groups jsonb;
  v_expenses jsonb;
  v_activity jsonb;
begin
  if not public.is_friend_of(v_uid, p_user_id) then
    perform public.app_error('not_found', 'Friend not found.');
  end if;

  select jsonb_build_object(
    'user_id', p.id,
    'display_name', p.display_name,
    'net_minor', public.friend_net(v_uid, p.id)
  )
  into v_friend
  from public.profiles p
  where p.id = p_user_id and p.deleted_at is null;

  if v_friend is null then
    perform public.app_error('not_found', 'Friend not found.');
  end if;

  v_direct := -public.non_group_pair_net(v_uid, p_user_id);

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', g.id,
      'name', g.name,
      'my_net_minor', coalesce((
        select gn.net_minor from public.group_net(g.id) gn where gn.user_id = v_uid
      ), 0)
    )
    order by g.name
  ), '[]'::jsonb)
  into v_groups
  from public.groups g
  join public.group_members self_member
    on self_member.group_id = g.id
   and self_member.user_id = v_uid
   and self_member.left_at is null
  join public.group_members friend_member
    on friend_member.group_id = g.id
   and friend_member.user_id = p_user_id
   and friend_member.left_at is null
  where g.archived_at is null;

  select coalesce(public.list_expenses(null, p_user_id, null, null, 15) -> 'items', '[]'::jsonb)
  into v_expenses;

  select coalesce(jsonb_agg(public.activity_json(x.id) order by x.created_at desc), '[]'::jsonb)
  into v_activity
  from (
    select distinct ae.id, ae.created_at
    from public.activity_events ae
    where (
      (
        ae.group_id is not null
        and public.is_group_member(ae.group_id, v_uid)
        and public.is_group_member(ae.group_id, p_user_id)
      )
      or (
        ae.expense_id is not null
        and public.can_read_expense(ae.expense_id, v_uid)
        and exists (
          select 1 from public.expense_participants ep
          where ep.expense_id = ae.expense_id and ep.user_id = p_user_id
        )
      )
      or (
        ae.settlement_id is not null
        and public.can_read_settlement(ae.settlement_id, v_uid)
        and exists (
          select 1 from public.settlements s
          where s.id = ae.settlement_id
            and (s.from_user_id = p_user_id or s.to_user_id = p_user_id)
        )
      )
    )
    order by ae.created_at desc
    limit 20
  ) x;

  return jsonb_build_object(
    'friend', v_friend,
    'direct_net_minor', v_direct,
    'groups', v_groups,
    'expenses', v_expenses,
    'activity', v_activity
  );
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

    -- Payments are recorded against the pairwise balance between the two people.
    -- The simplified view is a recommendation, not a settlement context: paying a
    -- simplified transfer to one person would otherwise overpay their real pair.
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

grant execute on function public.get_friend(uuid) to authenticated;
grant execute on function public.create_settlement(uuid, uuid, bigint, uuid, date, text) to authenticated;
grant execute on function public.delete_settlement(uuid) to authenticated;
