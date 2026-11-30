-- Append-only activity and expense comments.

do $$
begin
  create type public.activity_type as enum (
    'group_created',
    'group_updated',
    'group_archived',
    'member_joined',
    'member_left',
    'invite_created',
    'expense_created',
    'expense_updated',
    'expense_deleted',
    'settlement_created',
    'settlement_deleted',
    'comment_created',
    'comment_deleted'
  );
exception
  when duplicate_object then null;
end $$;

create table if not exists public.activity_events (
  id bigint generated always as identity primary key,
  group_id uuid references public.groups (id) on delete set null,
  expense_id uuid references public.expenses (id) on delete set null,
  settlement_id uuid references public.settlements (id) on delete set null,
  actor_id uuid not null references public.profiles (id) on delete restrict,
  type public.activity_type not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint activity_events_metadata_size check (pg_column_size(metadata) <= 8192)
);

create index if not exists activity_group_idx
  on public.activity_events (group_id, created_at desc);
create index if not exists activity_actor_idx
  on public.activity_events (actor_id, created_at desc);
create index if not exists activity_expense_idx
  on public.activity_events (expense_id, created_at desc)
  where expense_id is not null;

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete restrict,
  body text not null,
  deleted_at timestamptz,
  deleted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint comments_body_len check (char_length(body) between 1 and 1000)
);

create index if not exists comments_expense_idx
  on public.comments (expense_id, created_at)
  where deleted_at is null;
