-- Groups, memberships, and invite links.

do $$
begin
  create type public.group_type as enum ('home', 'trip', 'couple', 'other');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  group_type public.group_type not null default 'other',
  default_currency char(3) not null default 'PHP' references public.currencies (code),
  simplify_by_default boolean not null default true,
  created_by uuid not null references public.profiles (id) on delete restrict,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint groups_name_len check (char_length(name) between 1 and 80)
);

create index if not exists groups_created_by_idx on public.groups (created_by);
create index if not exists groups_archived_at_idx on public.groups (archived_at);

drop trigger if exists groups_set_updated_at on public.groups;
create trigger groups_set_updated_at
before update on public.groups
for each row execute function public.set_updated_at();

create table if not exists public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  added_by uuid not null references public.profiles (id) on delete restrict,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (group_id, user_id),
  constraint group_members_left_after_join check (left_at is null or left_at >= joined_at)
);

create index if not exists group_members_active_user_idx
  on public.group_members (user_id)
  where left_at is null;
create index if not exists group_members_active_group_idx
  on public.group_members (group_id)
  where left_at is null;

create table if not exists public.group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  token_hash text not null unique,
  email text,
  created_by uuid not null references public.profiles (id) on delete restrict,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references public.profiles (id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint group_invites_token_hash_format check (token_hash ~ '^[0-9a-f]{64}$'),
  constraint group_invites_email_len check (
    email is null or char_length(email) between 3 and 254
  ),
  constraint group_invites_expiry_after_creation check (expires_at > created_at),
  constraint group_invites_accepted_pair check (
    accepted_at is null or accepted_by is not null
  ),
  constraint group_invites_revoked_or_accepted check (
    revoked_at is null or accepted_at is null
  )
);

create index if not exists group_invites_active_group_idx
  on public.group_invites (group_id)
  where accepted_at is null and revoked_at is null;
create index if not exists group_invites_email_idx
  on public.group_invites (email)
  where email is not null;

create or replace function public.enforce_group_member_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.left_at is null then
    if (
      select count(*)
      from public.group_members
      where group_id = new.group_id
        and left_at is null
        and user_id <> new.user_id
    ) >= 20 then
      raise exception using
        errcode = 'P0001',
        message = 'limit_reached',
        detail = 'A group has at most 20 active members.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists group_members_limit on public.group_members;
create trigger group_members_limit
before insert or update of left_at on public.group_members
for each row execute function public.enforce_group_member_limit();

create or replace function public.is_group_member(p_group uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p_group is not null
    and p_user is not null
    and exists (
      select 1
      from public.group_members gm
      where gm.group_id = p_group
        and gm.user_id = p_user
        and gm.left_at is null
    );
$$;

create or replace function public.shares_group_with(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p_a is not null
    and p_b is not null
    and p_a <> p_b
    and exists (
      select 1
      from public.group_members a
      join public.group_members b on b.group_id = a.group_id
      where a.user_id = p_a
        and b.user_id = p_b
        and a.left_at is null
        and b.left_at is null
    );
$$;

create or replace function public.is_group_owner(p_group uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p_group is not null
    and p_user is not null
    and exists (
      select 1
      from public.groups g
      where g.id = p_group
        and g.created_by = p_user
    );
$$;
