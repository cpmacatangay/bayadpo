-- Security remediation: serialize friend removal with direct pair writes,
-- enforce pairwise balances and durable owner removal for group members, and
-- bind targeted invites safely for accounts without an email.

alter table public.group_members
  add column if not exists removed_by uuid references public.profiles (id) on delete set null;

create or replace function public.remove_friend(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_a uuid;
  v_b uuid;
  v_net bigint;
begin
  if p_user_id is null then
    perform public.app_error('not_found', 'Friend not found.');
  end if;

  v_a := least(v_uid, p_user_id);
  v_b := greatest(v_uid, p_user_id);

  perform public.lock_user_pair(v_a, v_b);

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

create or replace function public.remove_group_member(p_group_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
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

  if exists (
    select 1
    from public.group_original_debts(p_group_id) d
    where (d.from_user_id = p_user_id or d.to_user_id = p_user_id)
      and d.amount_minor <> 0
  ) then
    perform public.app_error(
      'balance_nonzero',
      'Settle this member’s pairwise balances before removing them.'
    );
  end if;

  update public.group_members
  set left_at = now(), removed_by = v_uid
  where group_id = p_group_id and user_id = p_user_id;

  update public.group_invites
  set revoked_at = now()
  where group_id = p_group_id
    and created_by = p_user_id
    and accepted_at is null
    and revoked_at is null;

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
  v_existing_left_at timestamptz;
  v_existing_removed_by uuid;
begin
  if not public.is_group_member(p_group_id, v_uid) then
    perform public.app_error('not_found', 'Group not found.');
  end if;

  perform public.lock_group(p_group_id);

  if exists (select 1 from public.groups g where g.id = p_group_id and g.archived_at is not null) then
    perform public.app_error('forbidden', 'Archived groups cannot receive new members.');
  end if;

  select u.id into v_member
  from auth.users u
  join public.profiles p on p.id = u.id
  where lower(u.email) = v_email and p.deleted_at is null;

  if v_member is null then
    perform public.app_error('validation_failed', 'We couldn''t find that account.');
  end if;

  select gm.left_at, gm.removed_by
  into v_existing_left_at, v_existing_removed_by
  from public.group_members gm
  where gm.group_id = p_group_id and gm.user_id = v_member
  for update;

  if found then
    if v_existing_left_at is null then
      perform public.app_error('conflict', 'That person is already a member.');
    end if;

    if v_existing_removed_by is not null and not public.is_group_owner(p_group_id, v_uid) then
      perform public.app_error('forbidden', 'Only the group owner can re-add a removed member.');
    end if;

    update public.group_members
    set left_at = null, removed_by = null, added_by = v_uid, joined_at = now()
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

  perform public.lock_group(p_group_id);

  if exists (select 1 from public.groups g where g.id = p_group_id and g.archived_at is not null) then
    perform public.app_error('forbidden', 'Archived groups cannot create invites.');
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

  return jsonb_build_object('token', v_token, 'expires_at', v_expires);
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
  v_existing_left_at timestamptz;
  v_existing_removed_by uuid;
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

  perform public.lock_group(v_invite.group_id);

  select * into v_invite
  from public.group_invites i
  where i.id = v_invite.id
    and i.accepted_at is null
    and i.revoked_at is null
    and i.expires_at > now()
  for update;

  if not found then
    perform public.app_error('invite_expired', 'This invite is no longer valid.');
  end if;

  if exists (
    select 1 from public.groups g
    where g.id = v_invite.group_id and g.archived_at is not null
  ) then
    perform public.app_error('forbidden', 'This group is archived.');
  end if;

  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = v_invite.group_id
      and gm.user_id = v_invite.created_by
      and gm.left_at is null
  ) then
    perform public.app_error('invite_expired', 'This invite is no longer valid.');
  end if;

  select lower(u.email) into v_email from auth.users u where u.id = v_uid;

  if v_invite.email is not null and (v_email is null or lower(v_invite.email) <> v_email) then
    perform public.app_error('forbidden', 'This invite belongs to a different email.');
  end if;

  if public.is_group_member(v_invite.group_id, v_uid) then
    perform public.app_error('conflict', 'You are already a member.');
  end if;

  select gm.left_at, gm.removed_by
  into v_existing_left_at, v_existing_removed_by
  from public.group_members gm
  where gm.group_id = v_invite.group_id and gm.user_id = v_uid
  for update;

  if found then
    if v_existing_removed_by is not null then
      perform public.app_error('forbidden', 'This member was removed by the group owner.');
    end if;

    update public.group_members
    set left_at = null, removed_by = null, added_by = v_invite.created_by, joined_at = now()
    where group_id = v_invite.group_id and user_id = v_uid;
  else
    insert into public.group_members (group_id, user_id, added_by)
    values (v_invite.group_id, v_uid, v_invite.created_by);
  end if;

  if v_invite.created_by <> v_uid and exists (
    select 1 from public.profiles p
    where p.id = v_invite.created_by and p.deleted_at is null
  ) then
    insert into public.friendships (user_a, user_b)
    values (least(v_invite.created_by, v_uid), greatest(v_invite.created_by, v_uid))
    on conflict (user_a, user_b) do nothing;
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
