-- Application RPCs. All functions are security-definer and check auth.uid().

create or replace function public.app_error(
  p_code text,
  p_message text,
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
as $$
begin
  raise exception using
    errcode = 'P0001',
    message = p_code,
    detail = p_message,
    hint = p_details::text;
end;
$$;

create or replace function public.require_auth()
returns uuid
language plpgsql
stable
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    perform public.app_error('not_authenticated', 'Please sign in.');
  end if;
  return v_uid;
end;
$$;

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
    'created_at', ae.created_at
  )
  from public.activity_events ae
  join public.profiles p on p.id = ae.actor_id
  left join public.groups g on g.id = ae.group_id
  where ae.id = p_event_id;
$$;

create or replace function public.expense_summary_json(p_expense uuid, p_viewer uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', e.id,
    'description', e.description,
    'expense_date', e.expense_date,
    'cost_minor', e.cost_minor,
    'currency_code', e.currency_code,
    'group_id', e.group_id,
    'group_name', g.name,
    'category', case
      when c.id is null then null
      else jsonb_build_object('id', c.id, 'name', c.name)
    end,
    'paid_by', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'user_id', ep.user_id,
          'display_name', p.display_name,
          'amount_minor', ep.paid_share_minor
        )
        order by p.display_name
      )
      from public.expense_participants ep
      join public.profiles p on p.id = ep.user_id
      where ep.expense_id = e.id and ep.paid_share_minor > 0
    ), '[]'::jsonb),
    'my_owed_minor', coalesce((
      select ep.owed_share_minor
      from public.expense_participants ep
      where ep.expense_id = e.id and ep.user_id = p_viewer
    ), 0),
    'comment_count', (
      select count(*)
      from public.comments c2
      where c2.expense_id = e.id and c2.deleted_at is null
    ),
    'created_at', e.created_at
  )
  from public.expenses e
  left join public.groups g on g.id = e.group_id
  left join public.categories c on c.id = e.category_id
  where e.id = p_expense
    and e.deleted_at is null;
$$;

create or replace function public.get_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_profile jsonb;
  v_totals record;
  v_groups jsonb;
  v_friends jsonb;
  v_activity jsonb;
begin
  select jsonb_build_object(
    'id', p.id,
    'display_name', p.display_name,
    'default_currency', p.default_currency,
    'locale', p.locale
  )
  into v_profile
  from public.profiles p
  where p.id = v_uid and p.deleted_at is null;

  if v_profile is null then
    perform public.app_error('not_found', 'Profile not found.');
  end if;

  select * into v_totals from public.dashboard_totals(v_uid);

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', g.id,
      'name', g.name,
      'group_type', g.group_type,
      'member_count', (
        select count(*) from public.group_members gm2
        where gm2.group_id = g.id and gm2.left_at is null
      ),
      'my_net_minor', coalesce((
        select gn.net_minor from public.group_net(g.id) gn
        where gn.user_id = v_uid
      ), 0),
      'simplify_by_default', g.simplify_by_default,
      'last_activity_at', coalesce((
        select max(ae.created_at) from public.activity_events ae
        where ae.group_id = g.id
      ), g.updated_at)
    )
    order by g.name
  ), '[]'::jsonb)
  into v_groups
  from public.groups g
  join public.group_members gm
    on gm.group_id = g.id
   and gm.user_id = v_uid
   and gm.left_at is null
  where g.archived_at is null;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'user_id', p.id,
      'display_name', p.display_name,
      'net_minor', public.friend_net(v_uid, p.id)
    )
    order by p.display_name
  ), '[]'::jsonb)
  into v_friends
  from public.friendships f
  join public.profiles p
    on p.id = case when f.user_a = v_uid then f.user_b else f.user_a end
  where f.user_a = v_uid or f.user_b = v_uid;

  select coalesce(jsonb_agg(public.activity_json(x.id) order by x.created_at desc), '[]'::jsonb)
  into v_activity
  from (
    select ae.id, ae.created_at
    from public.activity_events ae
    where (ae.group_id is not null and public.is_group_member(ae.group_id, v_uid))
       or (ae.expense_id is not null and public.can_read_expense(ae.expense_id, v_uid))
       or (ae.settlement_id is not null and public.can_read_settlement(ae.settlement_id, v_uid))
    order by ae.created_at desc
    limit 5
  ) x;

  return jsonb_build_object(
    'profile', v_profile,
    'totals', jsonb_build_object(
      'currency_code', 'PHP',
      'owed_minor', coalesce(v_totals.owed_minor, 0),
      'owing_minor', coalesce(v_totals.owing_minor, 0),
      'net_minor', coalesce(v_totals.net_minor, 0)
    ),
    'groups', v_groups,
    'friends', v_friends,
    'recent_activity', v_activity
  );
end;
$$;

create or replace function public.get_group(
  p_group_id uuid,
  p_expense_limit integer default 50
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_group jsonb;
  v_members jsonb;
  v_original jsonb;
  v_simplified jsonb;
  v_expenses jsonb;
  v_activity jsonb;
  v_limit integer := least(greatest(coalesce(p_expense_limit, 50), 1), 200);
begin
  if not public.is_group_member(p_group_id, v_uid) then
    perform public.app_error('not_found', 'Group not found.');
  end if;

  select jsonb_build_object(
    'id', g.id,
    'name', g.name,
    'group_type', g.group_type,
    'default_currency', g.default_currency,
    'simplify_by_default', g.simplify_by_default,
    'created_by', g.created_by,
    'archived_at', g.archived_at,
    'member_count', (
      select count(*) from public.group_members gm2
      where gm2.group_id = g.id and gm2.left_at is null
    )
  )
  into v_group
  from public.groups g
  where g.id = p_group_id;

  with nets as (
    select gn.user_id, gn.net_minor from public.group_net(p_group_id) gn
  )
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'user_id', p.id,
      'display_name', p.display_name,
      'active', gm.left_at is null,
      'net_minor', coalesce(n.net_minor, 0)
    )
    order by (gm.left_at is null) desc, p.display_name
  ), '[]'::jsonb)
  into v_members
  from public.group_members gm
  join public.profiles p on p.id = gm.user_id
  left join nets n on n.user_id = gm.user_id
  where gm.group_id = p_group_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'from_user_id', d.from_user_id,
    'to_user_id', d.to_user_id,
    'amount_minor', d.amount_minor
  )), '[]'::jsonb)
  into v_original
  from public.group_original_debts(p_group_id) d;

  select coalesce(jsonb_agg(jsonb_build_object(
    'from_user_id', d.from_user_id,
    'to_user_id', d.to_user_id,
    'amount_minor', d.amount_minor
  )), '[]'::jsonb)
  into v_simplified
  from public.group_simplified_debts(p_group_id) d;

  select coalesce(jsonb_agg(public.expense_summary_json(x.id, v_uid) order by x.expense_date desc, x.created_at desc), '[]'::jsonb)
  into v_expenses
  from (
    select e.id, e.expense_date, e.created_at
    from public.expenses e
    where e.group_id = p_group_id and e.deleted_at is null
    order by e.expense_date desc, e.created_at desc
    limit v_limit
  ) x;

  select coalesce(jsonb_agg(public.activity_json(x.id) order by x.created_at desc), '[]'::jsonb)
  into v_activity
  from (
    select ae.id, ae.created_at
    from public.activity_events ae
    where ae.group_id = p_group_id
    order by ae.created_at desc
    limit 20
  ) x;

  return jsonb_build_object(
    'group', v_group,
    'members', v_members,
    'my_net_minor', coalesce((
      select gn.net_minor from public.group_net(p_group_id) gn
      where gn.user_id = v_uid
    ), 0),
    'original_debts', v_original,
    'simplified_debts', v_simplified,
    'expenses', v_expenses,
    'activity', v_activity
  );
end;
$$;

create or replace function public.list_expenses(
  p_group_id uuid default null,
  p_friend_id uuid default null,
  p_before_date date default null,
  p_before_created_at timestamptz default null,
  p_limit integer default 30
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_limit integer := least(greatest(coalesce(p_limit, 30), 1), 50);
  v_count integer;
  v_items jsonb;
  v_next jsonb;
begin
  if p_group_id is not null and p_friend_id is not null then
    perform public.app_error('validation_failed', 'Choose a group or a friend, not both.');
  end if;

  if p_group_id is not null and not public.is_group_member(p_group_id, v_uid) then
    perform public.app_error('not_found', 'Group not found.');
  end if;

  if p_friend_id is not null and not public.is_friend_of(v_uid, p_friend_id) then
    perform public.app_error('not_found', 'Friend not found.');
  end if;

  select count(*)
  into v_count
  from (
    select e.id
    from public.expenses e
    where e.deleted_at is null
      and (p_group_id is null or e.group_id = p_group_id)
      and (
        p_friend_id is null
        or (
          e.group_id is null
          and exists (select 1 from public.expense_participants a where a.expense_id = e.id and a.user_id = v_uid)
          and exists (select 1 from public.expense_participants b where b.expense_id = e.id and b.user_id = p_friend_id)
        )
      )
      and (
        p_group_id is not null
        or p_friend_id is not null
        or public.can_read_expense(e.id, v_uid)
      )
      and (
        p_before_created_at is null
        or (e.expense_date, e.created_at) < (coalesce(p_before_date, '9999-12-31'::date), p_before_created_at)
      )
    order by e.expense_date desc, e.created_at desc
    limit v_limit
  ) counted;

  select coalesce(jsonb_agg(public.expense_summary_json(x.id, v_uid) order by x.expense_date desc, x.created_at desc), '[]'::jsonb)
  into v_items
  from (
    select e.id, e.expense_date, e.created_at
    from public.expenses e
    where e.deleted_at is null
      and (p_group_id is null or e.group_id = p_group_id)
      and (
        p_friend_id is null
        or (
          e.group_id is null
          and exists (select 1 from public.expense_participants a where a.expense_id = e.id and a.user_id = v_uid)
          and exists (select 1 from public.expense_participants b where b.expense_id = e.id and b.user_id = p_friend_id)
        )
      )
      and (
        p_group_id is not null
        or p_friend_id is not null
        or public.can_read_expense(e.id, v_uid)
      )
      and (
        p_before_created_at is null
        or (e.expense_date, e.created_at) < (coalesce(p_before_date, '9999-12-31'::date), p_before_created_at)
      )
    order by e.expense_date desc, e.created_at desc
    limit v_limit
  ) x;

  if v_count = v_limit then
    select jsonb_build_object(
      'before_date', x.expense_date,
      'before_created_at', x.created_at
    )
    into v_next
    from (
      select e.expense_date, e.created_at
      from public.expenses e
      where e.deleted_at is null
        and (p_group_id is null or e.group_id = p_group_id)
        and (
          p_friend_id is null
          or (
            e.group_id is null
            and exists (select 1 from public.expense_participants a where a.expense_id = e.id and a.user_id = v_uid)
            and exists (select 1 from public.expense_participants b where b.expense_id = e.id and b.user_id = p_friend_id)
          )
        )
        and (
          p_group_id is not null
          or p_friend_id is not null
          or public.can_read_expense(e.id, v_uid)
        )
        and (
          p_before_created_at is null
          or (e.expense_date, e.created_at) < (coalesce(p_before_date, '9999-12-31'::date), p_before_created_at)
        )
      order by e.expense_date desc, e.created_at desc
      limit 1
    ) x;
  end if;

  return jsonb_build_object('items', v_items, 'next_cursor', v_next);
end;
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

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id,
    'name', g.name,
    'my_net_minor', coalesce((
      select gn.net_minor from public.group_net(g.id) gn
      where gn.user_id = v_uid
    ), 0)
  ) order by g.name), '[]'::jsonb)
  into v_groups
  from public.groups g
  join public.group_members gm1
    on gm1.group_id = g.id and gm1.user_id = v_uid and gm1.left_at is null
  join public.group_members gm2
    on gm2.group_id = g.id and gm2.user_id = p_user_id and gm2.left_at is null
  where g.archived_at is null;

  select coalesce(jsonb_agg(public.expense_summary_json(x.id, v_uid) order by x.expense_date desc, x.created_at desc), '[]'::jsonb)
  into v_expenses
  from (
    select e.id, e.expense_date, e.created_at
    from public.expenses e
    where e.deleted_at is null
      and e.group_id is null
      and exists (select 1 from public.expense_participants a where a.expense_id = e.id and a.user_id = v_uid)
      and exists (select 1 from public.expense_participants b where b.expense_id = e.id and b.user_id = p_user_id)
    order by e.expense_date desc, e.created_at desc
    limit 20
  ) x;

  select coalesce(jsonb_agg(public.activity_json(x.id) order by x.created_at desc), '[]'::jsonb)
  into v_activity
  from (
    select ae.id, ae.created_at
    from public.activity_events ae
    where (
      ae.expense_id is not null
      and exists (
        select 1
        from public.expenses e
        where e.id = ae.expense_id
          and e.group_id is null
          and exists (select 1 from public.expense_participants a where a.expense_id = e.id and a.user_id = v_uid)
          and exists (select 1 from public.expense_participants b where b.expense_id = e.id and b.user_id = p_user_id)
      )
    )
    or (
      ae.settlement_id is not null
      and exists (
        select 1 from public.settlements s
        where s.id = ae.settlement_id
          and (
            (s.from_user_id = v_uid and s.to_user_id = p_user_id)
            or (s.from_user_id = p_user_id and s.to_user_id = v_uid)
          )
      )
    )
    or (
      ae.group_id is not null
      and public.is_group_member(ae.group_id, v_uid)
      and public.is_group_member(ae.group_id, p_user_id)
    )
    order by ae.created_at desc
    limit 10
  ) x;

  return jsonb_build_object(
    'friend', v_friend,
    'direct_net_minor', -public.non_group_pair_net(v_uid, p_user_id),
    'groups', v_groups,
    'expenses', v_expenses,
    'activity', v_activity
  );
end;
$$;

create or replace function public.get_expense(p_expense_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_expense jsonb;
  v_participants jsonb;
  v_repayments jsonb;
  v_comments jsonb;
  v_history jsonb;
begin
  if not public.can_read_expense(p_expense_id, v_uid) then
    perform public.app_error('not_found', 'Expense not found.');
  end if;

  select jsonb_build_object(
    'id', e.id,
    'group_id', e.group_id,
    'description', e.description,
    'details', e.details,
    'expense_date', e.expense_date,
    'cost_minor', e.cost_minor,
    'currency_code', e.currency_code,
    'split_method', e.split_method,
    'category', case
      when c.id is null then null
      else jsonb_build_object('id', c.id, 'name', c.name)
    end,
    'created_by', jsonb_build_object('id', creator.id, 'display_name', creator.display_name),
    'updated_by', jsonb_build_object('id', updater.id, 'display_name', updater.display_name),
    'version', e.version,
    'created_at', e.created_at,
    'updated_at', e.updated_at
  )
  into v_expense
  from public.expenses e
  join public.profiles creator on creator.id = e.created_by
  join public.profiles updater on updater.id = e.updated_by
  left join public.categories c on c.id = e.category_id
  where e.id = p_expense_id and e.deleted_at is null;

  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', ep.user_id,
    'display_name', p.display_name,
    'paid_share_minor', ep.paid_share_minor,
    'owed_share_minor', ep.owed_share_minor,
    'split_value', ep.split_value
  ) order by p.display_name), '[]'::jsonb)
  into v_participants
  from public.expense_participants ep
  join public.profiles p on p.id = ep.user_id
  where ep.expense_id = p_expense_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'from_user_id', r.from_user_id,
    'to_user_id', r.to_user_id,
    'amount_minor', r.amount_minor
  )), '[]'::jsonb)
  into v_repayments
  from public.expense_repayments(p_expense_id) r;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id,
    'author', jsonb_build_object('id', p.id, 'display_name', p.display_name),
    'body', c.body,
    'created_at', c.created_at
  ) order by c.created_at), '[]'::jsonb)
  into v_comments
  from public.comments c
  join public.profiles p on p.id = c.author_id
  where c.expense_id = p_expense_id and c.deleted_at is null;

  select coalesce(jsonb_agg(public.activity_json(x.id) order by x.created_at), '[]'::jsonb)
  into v_history
  from (
    select ae.id, ae.created_at
    from public.activity_events ae
    where ae.expense_id = p_expense_id
    order by ae.created_at
  ) x;

  return jsonb_build_object(
    'expense', v_expense,
    'participants', v_participants,
    'repayments', v_repayments,
    'comments', v_comments,
    'history', v_history
  );
end;
$$;

create or replace function public.list_activity(
  p_group_id uuid default null,
  p_before timestamptz default null,
  p_limit integer default 20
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
  v_items jsonb;
  v_next timestamptz;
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
      and (p_before is null or ae.created_at < p_before)
      and (
        (ae.group_id is not null and public.is_group_member(ae.group_id, v_uid))
        or (ae.expense_id is not null and public.can_read_expense(ae.expense_id, v_uid))
        or (ae.settlement_id is not null and public.can_read_settlement(ae.settlement_id, v_uid))
      )
    order by ae.created_at desc
    limit v_limit
  ) counted;

  select coalesce(jsonb_agg(public.activity_json(x.id) order by x.created_at desc), '[]'::jsonb)
  into v_items
  from (
    select ae.id, ae.created_at
    from public.activity_events ae
    where (p_group_id is null or ae.group_id = p_group_id)
      and (p_before is null or ae.created_at < p_before)
      and (
        (ae.group_id is not null and public.is_group_member(ae.group_id, v_uid))
        or (ae.expense_id is not null and public.can_read_expense(ae.expense_id, v_uid))
        or (ae.settlement_id is not null and public.can_read_settlement(ae.settlement_id, v_uid))
      )
    order by ae.created_at desc
    limit v_limit
  ) x;

  if v_count = v_limit then
    select min(x.created_at) into v_next
    from (
      select ae.created_at
      from public.activity_events ae
      where (p_group_id is null or ae.group_id = p_group_id)
        and (p_before is null or ae.created_at < p_before)
        and (
          (ae.group_id is not null and public.is_group_member(ae.group_id, v_uid))
          or (ae.expense_id is not null and public.can_read_expense(ae.expense_id, v_uid))
          or (ae.settlement_id is not null and public.can_read_settlement(ae.settlement_id, v_uid))
        )
      order by ae.created_at desc
      limit v_limit
    ) x;
  end if;

  return jsonb_build_object('items', v_items, 'next_before', v_next);
end;
$$;

create or replace function public.get_join_preview(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_hash text;
  v_invite record;
  v_already_member boolean := false;
begin
  if p_token is null or char_length(p_token) < 16 then
    perform public.app_error('invite_expired', 'This invite is no longer valid.');
  end if;

  v_hash := encode(extensions.digest(p_token, 'sha256'), 'hex');

  select
    i.id,
    i.group_id,
    i.email,
    i.expires_at,
    g.name as group_name,
    g.group_type,
    p.display_name as inviter_name
  into v_invite
  from public.group_invites i
  join public.groups g on g.id = i.group_id
  join public.profiles p on p.id = i.created_by
  where i.token_hash = v_hash
    and i.accepted_at is null
    and i.revoked_at is null
    and i.expires_at > now();

  if not found then
    perform public.app_error('invite_expired', 'This invite is no longer valid.');
  end if;

  if auth.uid() is not null then
    v_already_member := public.is_group_member(v_invite.group_id, auth.uid());
  end if;

  return jsonb_build_object(
    'group', jsonb_build_object(
      'id', v_invite.group_id,
      'name', v_invite.group_name,
      'group_type', v_invite.group_type,
      'member_count', (
        select count(*) from public.group_members gm
        where gm.group_id = v_invite.group_id and gm.left_at is null
      ),
      'inviter_name', v_invite.inviter_name,
      'expires_at', v_invite.expires_at
    ),
    'already_member', v_already_member
  );
end;
$$;

create or replace function public.compute_expense_shares(
  p_cost bigint,
  p_method public.split_method,
  p_participants jsonb
)
returns table (
  user_id uuid,
  paid_share_minor bigint,
  owed_share_minor bigint,
  split_value bigint
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer;
  v_ids uuid[];
  v_paid bigint[];
  v_split bigint[];
  v_exact bigint[];
  v_base bigint[];
  v_frac bigint[];
  v_sum_paid bigint;
  v_sum_split bigint;
  v_remaining bigint;
  v_i integer;
  v_j integer;
  v_value bigint;
begin
  if p_cost is null or p_cost <= 0 then
    perform public.app_error('validation_failed', 'Cost must be greater than zero.');
  end if;

  if jsonb_typeof(p_participants) <> 'array' then
    perform public.app_error('validation_failed', 'Participants must be an array.');
  end if;

  select
    count(*),
    array_agg((x ->> 'user_id')::uuid order by (x ->> 'user_id')::uuid),
    array_agg(coalesce((x ->> 'paid_share_minor')::bigint, 0) order by (x ->> 'user_id')::uuid),
    array_agg(
      case when p_method in ('percent', 'shares') then (x ->> 'split_value')::bigint else null end
      order by (x ->> 'user_id')::uuid
    ),
    array_agg(
      case when p_method = 'exact' then (x ->> 'owed_share_minor')::bigint else null end
      order by (x ->> 'user_id')::uuid
    )
  into v_count, v_ids, v_paid, v_split, v_exact
  from jsonb_array_elements(p_participants) x;

  if v_count < 2 or v_count > 20 then
    perform public.app_error('validation_failed', 'An expense must have between 2 and 20 participants.');
  end if;

  if (select count(distinct id) from unnest(v_ids) as t(id)) <> v_count then
    perform public.app_error('validation_failed', 'Participants must be unique.');
  end if;

  select coalesce(sum(value), 0) into v_sum_paid from unnest(v_paid) as t(value);
  if v_sum_paid <> p_cost then
    perform public.app_error('validation_failed', 'Paid shares must sum exactly to the expense cost.');
  end if;

  if p_method = 'exact' then
    select coalesce(sum(value), 0) into v_sum_paid from unnest(v_exact) as t(value);
    if v_sum_paid <> p_cost then
      perform public.app_error('validation_failed', 'Exact owed amounts must sum exactly to the expense cost.');
    end if;

    return query
    select v_ids[i], v_paid[i], v_exact[i], null::bigint
    from generate_subscripts(v_ids, 1) as i;
    return;
  end if;

  v_base := array_fill(0::bigint, array[v_count]);
  v_frac := array_fill(0::bigint, array[v_count]);

  if p_method = 'equal' then
    for v_i in 1..v_count loop
      v_base[v_i] := p_cost / v_count;
    end loop;
    v_remaining := p_cost - ((p_cost / v_count) * v_count);
  elsif p_method = 'percent' then
    select coalesce(sum(value), 0) into v_sum_split from unnest(v_split) as t(value);
    if v_sum_split <> 10000 then
      perform public.app_error('validation_failed', 'Percentages must sum exactly to 100 percent.');
    end if;

    for v_i in 1..v_count loop
      v_value := v_split[v_i];
      if v_value is null or v_value < 0 or v_value > 10000 then
        perform public.app_error('validation_failed', 'Each percentage must be between 0 and 100 percent.');
      end if;
      v_base[v_i] := (p_cost * v_value) / 10000;
      v_frac[v_i] := (p_cost * v_value) % 10000;
    end loop;

    select p_cost - coalesce(sum(value), 0) into v_remaining from unnest(v_base) as t(value);
  elsif p_method = 'shares' then
    select coalesce(sum(value), 0) into v_sum_split from unnest(v_split) as t(value);
    if v_sum_split is null or v_sum_split <= 0 then
      perform public.app_error('validation_failed', 'Share weights must be positive.');
    end if;

    for v_i in 1..v_count loop
      v_value := v_split[v_i];
      if v_value is null or v_value <= 0 then
        perform public.app_error('validation_failed', 'Share weights must be positive.');
      end if;
      v_base[v_i] := (p_cost * v_value) / v_sum_split;
      v_frac[v_i] := (p_cost * v_value) % v_sum_split;
    end loop;

    select p_cost - coalesce(sum(value), 0) into v_remaining from unnest(v_base) as t(value);
  else
    perform public.app_error('validation_failed', 'Unknown split method.');
  end if;

  for v_i in 1..v_remaining loop
    select i into v_j
    from generate_subscripts(v_ids, 1) as s(i)
    order by v_frac[i] desc, v_ids[i]
    offset (v_i - 1)
    limit 1;

    v_base[v_j] := v_base[v_j] + 1;
  end loop;

  return query
  select
    v_ids[i],
    v_paid[i],
    v_base[i],
    case when p_method in ('percent', 'shares') then v_split[i] else null end
  from generate_subscripts(v_ids, 1) as i;
end;
$$;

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
begin
  select * into v_current
  from public.expenses
  where id = p_expense_id and deleted_at is null;

  if not found then
    perform public.app_error('not_found', 'Expense not found.');
  end if;

  if v_current.group_id is not null then
    if not public.is_group_member(v_current.group_id, v_uid) then
      perform public.app_error('not_found', 'Expense not found.');
    end if;
  else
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
begin
  select * into v_current
  from public.expenses
  where id = p_expense_id and deleted_at is null;

  if not found then
    perform public.app_error('not_found', 'Expense not found.');
  end if;

  if v_current.group_id is not null then
    if not public.is_group_member(v_current.group_id, v_uid) then
      perform public.app_error('not_found', 'Expense not found.');
    end if;
  else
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

create or replace function public.update_profile(
  p_display_name text default null,
  p_locale text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_name text := nullif(trim(p_display_name), '');
  v_locale text := nullif(trim(p_locale), '');
begin
  if v_name is not null and char_length(v_name) not between 1 and 50 then
    perform public.app_error('validation_failed', 'Display name must be 1-50 characters.');
  end if;
  if v_locale is not null and char_length(v_locale) not between 2 and 20 then
    perform public.app_error('validation_failed', 'Locale must be 2-20 characters.');
  end if;

  update public.profiles
  set display_name = coalesce(v_name, display_name),
      locale = coalesce(v_locale, locale)
  where id = v_uid;

  return (
    select jsonb_build_object(
      'id', p.id,
      'display_name', p.display_name,
      'default_currency', p.default_currency,
      'locale', p.locale
    )
    from public.profiles p
    where p.id = v_uid
  );
end;
$$;

create or replace function public.add_friend(p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_email text := lower(trim(p_email));
  v_friend uuid;
  v_a uuid;
  v_b uuid;
begin
  if v_email is null or char_length(v_email) < 3 or position('@' in v_email) = 0 then
    perform public.app_error('validation_failed', 'Enter a valid email address.', jsonb_build_object('email', 'Enter a valid email address.'));
  end if;

  select u.id into v_friend
  from auth.users u
  join public.profiles p on p.id = u.id
  where lower(u.email) = v_email and p.deleted_at is null;

  if v_friend is null then
    perform public.app_error(
      'validation_failed',
      'No BayadPo account uses this email yet.',
      jsonb_build_object('email', 'No BayadPo account uses this email yet.')
    );
  end if;

  if v_friend = v_uid then
    perform public.app_error('validation_failed', 'You cannot add yourself.');
  end if;

  v_a := least(v_uid, v_friend);
  v_b := greatest(v_uid, v_friend);

  if exists (select 1 from public.friendships f where f.user_a = v_a and f.user_b = v_b) then
    perform public.app_error('conflict', 'You are already friends.');
  end if;

  insert into public.friendships (user_a, user_b) values (v_a, v_b);

  return (
    select jsonb_build_object(
      'user_id', p.id,
      'display_name', p.display_name,
      'net_minor', 0
    )
    from public.profiles p
    where p.id = v_friend
  );
end;
$$;

create or replace function public.remove_friend(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_a uuid := least(v_uid, p_user_id);
  v_b uuid := greatest(v_uid, p_user_id);
  v_net bigint;
begin
  if not exists (select 1 from public.friendships f where f.user_a = v_a and f.user_b = v_b) then
    perform public.app_error('not_found', 'Friend not found.');
  end if;

  v_net := public.friend_net(v_uid, p_user_id);
  if v_net <> 0 then
    perform public.app_error(
      'balance_nonzero',
      'Settle this balance before removing the friend.',
      jsonb_build_object('net_minor', v_net)
    );
  end if;

  delete from public.friendships f where f.user_a = v_a and f.user_b = v_b;
  return jsonb_build_object('success', true);
end;
$$;

create or replace function public.create_group(
  p_name text,
  p_group_type public.group_type default 'other',
  p_simplify boolean default true,
  p_member_emails text[] default '{}'
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_name text := trim(p_name);
  v_group_id uuid;
  v_email text;
  v_member uuid;
  v_member_name text;
begin
  if v_name is null or char_length(v_name) < 1 or char_length(v_name) > 80 then
    perform public.app_error('validation_failed', 'Group name must be 1-80 characters.');
  end if;

  insert into public.groups (name, group_type, simplify_by_default, created_by)
  values (v_name, coalesce(p_group_type, 'other'), coalesce(p_simplify, true), v_uid)
  returning id into v_group_id;

  insert into public.group_members (group_id, user_id, added_by)
  values (v_group_id, v_uid, v_uid);

  insert into public.activity_events (group_id, actor_id, type, metadata)
  values (
    v_group_id,
    v_uid,
    'group_created',
    jsonb_build_object('summary', 'Created the group “' || v_name || '”', 'group_name', v_name)
  );

  if p_member_emails is not null then
    foreach v_email in array p_member_emails loop
      v_email := lower(trim(v_email));
      continue when v_email is null or v_email = '';

      select u.id into v_member
      from auth.users u
      join public.profiles p on p.id = u.id
      where lower(u.email) = v_email and p.deleted_at is null;

      if v_member is null then
        perform public.app_error(
          'validation_failed',
          'No BayadPo account uses ' || v_email || '.',
          jsonb_build_object('member_emails', 'No BayadPo account uses ' || v_email || '.')
        );
      end if;

      if v_member = v_uid then
        continue;
      end if;

      if not exists (
        select 1 from public.group_members gm
        where gm.group_id = v_group_id and gm.user_id = v_member
      ) then
        insert into public.group_members (group_id, user_id, added_by)
        values (v_group_id, v_member, v_uid);

        select p.display_name into v_member_name from public.profiles p where p.id = v_member;

        insert into public.activity_events (group_id, actor_id, type, metadata)
        values (
          v_group_id,
          v_uid,
          'member_joined',
          jsonb_build_object('summary', v_member_name || ' joined “' || v_name || '”', 'user_id', v_member)
        );
      end if;
    end loop;
  end if;

  return public.get_group(v_group_id);
end;
$$;

create or replace function public.update_group(
  p_group_id uuid,
  p_name text default null,
  p_group_type public.group_type default null,
  p_simplify boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_name text := nullif(trim(p_name), '');
begin
  if not public.is_group_owner(p_group_id, v_uid) then
    perform public.app_error('forbidden', 'Only the group owner can change these settings.');
  end if;

  if v_name is not null and char_length(v_name) not between 1 and 80 then
    perform public.app_error('validation_failed', 'Group name must be 1-80 characters.');
  end if;

  update public.groups
  set name = coalesce(v_name, name),
      group_type = coalesce(p_group_type, group_type),
      simplify_by_default = coalesce(p_simplify, simplify_by_default)
  where id = p_group_id;

  insert into public.activity_events (group_id, actor_id, type, metadata)
  values (
    p_group_id,
    v_uid,
    'group_updated',
    jsonb_build_object('summary', 'Updated group settings')
  );

  return public.get_group(p_group_id);
end;
$$;

create or replace function public.archive_group(p_group_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
begin
  if not public.is_group_owner(p_group_id, v_uid) then
    perform public.app_error('forbidden', 'Only the group owner can archive this group.');
  end if;

  update public.groups set archived_at = now() where id = p_group_id;

  insert into public.activity_events (group_id, actor_id, type, metadata)
  values (p_group_id, v_uid, 'group_archived', jsonb_build_object('summary', 'Archived the group'));

  return jsonb_build_object('success', true);
end;
$$;

create or replace function public.add_group_member(p_group_id uuid, p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_email text := lower(trim(p_email));
  v_member uuid;
  v_name text;
begin
  if not public.is_group_member(p_group_id, v_uid) then
    perform public.app_error('not_found', 'Group not found.');
  end if;

  if exists (select 1 from public.groups g where g.id = p_group_id and g.archived_at is not null) then
    perform public.app_error('forbidden', 'Archived groups cannot receive new members.');
  end if;

  select u.id into v_member
  from auth.users u
  join public.profiles p on p.id = u.id
  where lower(u.email) = v_email and p.deleted_at is null;

  if v_member is null then
    perform public.app_error('validation_failed', 'No BayadPo account uses this email yet.');
  end if;

  if exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = v_member and gm.left_at is null
  ) then
    perform public.app_error('conflict', 'That person is already a member.');
  end if;

  if exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = v_member
  ) then
    update public.group_members
    set left_at = null, added_by = v_uid, joined_at = now()
    where group_id = p_group_id and user_id = v_member;
  else
    insert into public.group_members (group_id, user_id, added_by)
    values (p_group_id, v_member, v_uid);
  end if;

  select p.display_name into v_name from public.profiles p where p.id = v_member;

  insert into public.activity_events (group_id, actor_id, type, metadata)
  values (
    p_group_id,
    v_uid,
    'member_joined',
    jsonb_build_object('summary', v_name || ' joined the group', 'user_id', v_member)
  );

  return public.get_group(p_group_id);
end;
$$;

create or replace function public.remove_group_member(p_group_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_net bigint;
begin
  if not public.is_group_owner(p_group_id, v_uid) then
    perform public.app_error('forbidden', 'Only the group owner can remove members.');
  end if;

  if p_user_id = v_uid then
    perform public.app_error('forbidden', 'Archive the group instead of removing yourself.');
  end if;

  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = p_user_id and gm.left_at is null
  ) then
    perform public.app_error('not_found', 'Member not found.');
  end if;

  perform public.lock_group(p_group_id);

  select gn.net_minor into v_net
  from public.group_net(p_group_id) gn
  where gn.user_id = p_user_id;

  if coalesce(v_net, 0) <> 0 then
    perform public.app_error(
      'balance_nonzero',
      'Settle this member’s balance before removing them.',
      jsonb_build_object('net_minor', v_net)
    );
  end if;

  update public.group_members
  set left_at = now()
  where group_id = p_group_id and user_id = p_user_id;

  insert into public.activity_events (group_id, actor_id, type, metadata)
  values (
    p_group_id,
    v_uid,
    'member_left',
    jsonb_build_object('summary', 'Removed a member', 'user_id', p_user_id)
  );

  return jsonb_build_object('success', true);
end;
$$;

create or replace function public.create_group_invite(
  p_group_id uuid,
  p_email text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_token text;
  v_hash text;
  v_expires timestamptz := now() + interval '7 days';
  v_email text := nullif(lower(trim(p_email)), '');
begin
  if not public.is_group_member(p_group_id, v_uid) then
    perform public.app_error('not_found', 'Group not found.');
  end if;

  if v_email is not null and (char_length(v_email) < 3 or position('@' in v_email) = 0) then
    perform public.app_error('validation_failed', 'Enter a valid email address.');
  end if;

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_hash := encode(extensions.digest(v_token, 'sha256'), 'hex');

  update public.group_invites
  set revoked_at = now()
  where group_id = p_group_id
    and accepted_at is null
    and revoked_at is null;

  insert into public.group_invites (group_id, token_hash, email, created_by, expires_at)
  values (p_group_id, v_hash, v_email, v_uid, v_expires);

  insert into public.activity_events (group_id, actor_id, type, metadata)
  values (
    p_group_id,
    v_uid,
    'invite_created',
    jsonb_build_object('summary', 'Created an invite link')
  );

  return jsonb_build_object(
    'token', v_token,
    'url', 'https://app.bayadpo.example/join/' || v_token,
    'expires_at', v_expires
  );
end;
$$;

create or replace function public.accept_group_invite(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_hash text;
  v_invite record;
  v_email text;
  v_name text;
begin
  if p_token is null or char_length(p_token) < 16 then
    perform public.app_error('invite_expired', 'This invite is no longer valid.');
  end if;

  v_hash := encode(extensions.digest(p_token, 'sha256'), 'hex');

  select * into v_invite
  from public.group_invites i
  where i.token_hash = v_hash
    and i.accepted_at is null
    and i.revoked_at is null
    and i.expires_at > now();

  if not found then
    perform public.app_error('invite_expired', 'This invite is no longer valid.');
  end if;

  select lower(u.email) into v_email from auth.users u where u.id = v_uid;

  if v_invite.email is not null and lower(v_invite.email) <> v_email then
    perform public.app_error('forbidden', 'This invite belongs to a different email.');
  end if;

  if public.is_group_member(v_invite.group_id, v_uid) then
    perform public.app_error('conflict', 'You are already a member.');
  end if;

  if exists (
    select 1 from public.group_members gm
    where gm.group_id = v_invite.group_id and gm.user_id = v_uid
  ) then
    update public.group_members
    set left_at = null, added_by = v_invite.created_by, joined_at = now()
    where group_id = v_invite.group_id and user_id = v_uid;
  else
    insert into public.group_members (group_id, user_id, added_by)
    values (v_invite.group_id, v_uid, v_invite.created_by);
  end if;

  update public.group_invites
  set accepted_at = now(), accepted_by = v_uid
  where id = v_invite.id;

  select p.display_name into v_name from public.profiles p where p.id = v_uid;

  insert into public.activity_events (group_id, actor_id, type, metadata)
  values (
    v_invite.group_id,
    v_uid,
    'member_joined',
    jsonb_build_object('summary', v_name || ' joined the group', 'user_id', v_uid)
  );

  return public.get_group(v_invite.group_id);
end;
$$;

create or replace function public.set_group_simplify(p_group_id uuid, p_simplify boolean)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
begin
  if not public.is_group_owner(p_group_id, v_uid) then
    perform public.app_error('forbidden', 'Only the group owner can change this setting.');
  end if;

  update public.groups set simplify_by_default = p_simplify where id = p_group_id;

  insert into public.activity_events (group_id, actor_id, type, metadata)
  values (
    p_group_id,
    v_uid,
    'group_updated',
    jsonb_build_object('summary', 'Changed the simplify-debts default')
  );

  return public.get_group(p_group_id);
end;
$$;

-- Harden function execution. Helpers remain callable by authenticated users because RLS policies
-- reference them; anonymous callers only need the join preview.
revoke all on all functions in schema public from public;
grant execute on all functions in schema public to authenticated;
grant execute on function public.get_join_preview(text) to anon;
