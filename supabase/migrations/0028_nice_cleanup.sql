-- Nice cleanup: archived groups revoke and reject invites, membership writes
-- take the group lock, account lookups use a generic message, the unused
-- simplify RPC is removed, and the invite response no longer carries a URL the
-- client never reads.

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

  perform public.lock_group(p_group_id);

  update public.groups set archived_at = now() where id = p_group_id;

  update public.group_invites
  set revoked_at = now()
  where group_id = p_group_id
    and accepted_at is null
    and revoked_at is null;

  insert into public.activity_events (group_id, actor_id, type, metadata)
  values (p_group_id, v_uid, 'group_archived', jsonb_build_object('summary', 'Archived the group'));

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

  if exists (
    select 1 from public.groups g
    where g.id = v_invite.group_id and g.archived_at is not null
  ) then
    perform public.app_error('forbidden', 'This group is archived.');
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
      'We couldn''t find that account.',
      jsonb_build_object('email', 'We couldn''t find that account.')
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
          'We couldn''t find that account.',
          jsonb_build_object('member_emails', 'We couldn''t find that account.')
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

drop function if exists public.set_group_simplify(uuid, boolean);
