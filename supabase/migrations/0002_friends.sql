-- Direct friendships between existing accounts.

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint friendships_not_self check (user_a <> user_b),
  constraint friendships_canonical_order check (user_a < user_b),
  constraint friendships_unique_pair unique (user_a, user_b)
);

create index if not exists friendships_user_b_idx on public.friendships (user_b);

create or replace function public.is_friend_of(p_a uuid, p_b uuid)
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
      from public.friendships f
      where f.user_a = least(p_a, p_b)
        and f.user_b = greatest(p_a, p_b)
    );
$$;


