-- Recorded payments. A settlement is an informal record; no money moves.

create table if not exists public.settlements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references public.groups (id) on delete restrict,
  from_user_id uuid not null references public.profiles (id) on delete restrict,
  to_user_id uuid not null references public.profiles (id) on delete restrict,
  amount_minor bigint not null,
  currency_code char(3) not null default 'PHP' references public.currencies (code),
  settlement_date date not null default ((now() at time zone 'Asia/Manila')::date),
  note text,
  created_by uuid not null references public.profiles (id) on delete restrict,
  deleted_at timestamptz,
  deleted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint settlements_distinct_parties check (from_user_id <> to_user_id),
  constraint settlements_amount_positive check (amount_minor > 0),
  constraint settlements_note_len check (note is null or char_length(note) <= 300)
);

create index if not exists settlements_group_date_idx
  on public.settlements (group_id, settlement_date desc)
  where deleted_at is null;
create index if not exists settlements_from_idx
  on public.settlements (from_user_id)
  where deleted_at is null;
create index if not exists settlements_to_idx
  on public.settlements (to_user_id)
  where deleted_at is null;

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
        and s.deleted_at is null
        and (
          s.from_user_id = p_user
          or s.to_user_id = p_user
          or (s.group_id is not null and public.is_group_member(s.group_id, p_user))
        )
    );
$$;

-- Transaction-scoped locks used by settlement and member-removal writes.
create or replace function public.lock_user_pair(p_a uuid, p_b uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(
    hashtextextended(least(p_a, p_b)::text || ':' || greatest(p_a, p_b)::text, 0)
  );
end;
$$;

create or replace function public.lock_group(p_group uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_group::text, 0));
end;
$$;
