-- Accepting an invite also makes the inviter a friend, so the pair can split directly.
-- The membership still waits for the explicit Join action on the join preview.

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

  if v_invite.created_by <> v_uid
    and exists (
      select 1 from public.profiles p
      where p.id = v_invite.created_by and p.deleted_at is null
    )
  then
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
