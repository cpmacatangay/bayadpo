-- Expenses, participants, and centavo-exact split invariants.

do $$
begin
  create type public.split_method as enum ('equal', 'exact', 'percent', 'shares');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references public.groups (id) on delete restrict,
  description text not null,
  details text,
  expense_date date not null default ((now() at time zone 'Asia/Manila')::date),
  cost_minor bigint not null,
  currency_code char(3) not null default 'PHP' references public.currencies (code),
  category_id integer references public.categories (id) on delete set null,
  split_method public.split_method not null,
  created_by uuid not null references public.profiles (id) on delete restrict,
  updated_by uuid not null references public.profiles (id) on delete restrict,
  version integer not null default 1,
  client_request_id uuid not null,
  deleted_at timestamptz,
  deleted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint expenses_description_len check (char_length(description) between 1 and 120),
  constraint expenses_details_len check (details is null or char_length(details) <= 1000),
  constraint expenses_cost_positive check (cost_minor > 0),
  constraint expenses_version_positive check (version > 0),
  constraint expenses_client_request_unique unique (created_by, client_request_id)
);

create index if not exists expenses_group_date_idx
  on public.expenses (group_id, expense_date desc, created_at desc)
  where deleted_at is null;
create index if not exists expenses_creator_idx on public.expenses (created_by);
create index if not exists expenses_category_idx
  on public.expenses (category_id)
  where category_id is not null;

drop trigger if exists expenses_set_updated_at on public.expenses;
create trigger expenses_set_updated_at
before update on public.expenses
for each row execute function public.set_updated_at();

create table if not exists public.expense_participants (
  expense_id uuid not null references public.expenses (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  paid_share_minor bigint not null default 0,
  owed_share_minor bigint not null default 0,
  split_value bigint,
  primary key (expense_id, user_id),
  constraint expense_participants_paid_nonnegative check (paid_share_minor >= 0),
  constraint expense_participants_owed_nonnegative check (owed_share_minor >= 0)
);

create index if not exists expense_participants_user_idx
  on public.expense_participants (user_id, expense_id);

create or replace function public.can_read_expense(p_expense uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p_expense is not null
    and p_user is not null
    and exists (
      select 1
      from public.expenses e
      where e.id = p_expense
        and e.deleted_at is null
        and (
          exists (
            select 1
            from public.expense_participants ep
            where ep.expense_id = e.id
              and ep.user_id = p_user
          )
          or (e.group_id is not null and public.is_group_member(e.group_id, p_user))
        )
    );
$$;

create or replace function public.shares_expense_with(p_a uuid, p_b uuid)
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
      from public.expense_participants a
      join public.expense_participants b on b.expense_id = a.expense_id
      join public.expenses e on e.id = a.expense_id
      where a.user_id = p_a
        and b.user_id = p_b
        and e.deleted_at is null
    );
$$;

create or replace function public.validate_expense_shares()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_expense_id uuid;
  v_cost bigint;
  v_method public.split_method;
  v_count integer;
  v_paid bigint;
  v_owed bigint;
  v_percent_sum bigint;
  v_bad_split integer;
begin
  if tg_table_name = 'expenses' then
    v_expense_id := new.id;
  else
    v_expense_id := coalesce(new.expense_id, old.expense_id);
  end if;

  select cost_minor, split_method
    into v_cost, v_method
  from public.expenses
  where id = v_expense_id;

  if not found then
    return null;
  end if;

  select
    count(*),
    coalesce(sum(paid_share_minor), 0),
    coalesce(sum(owed_share_minor), 0),
    coalesce(sum(case when v_method = 'percent' then split_value else 0 end), 0),
    count(*) filter (
      where (v_method = 'percent' and (split_value is null or split_value < 0 or split_value > 10000))
         or (v_method = 'shares' and (split_value is null or split_value <= 0))
         or (v_method in ('equal', 'exact') and split_value is not null)
    )
    into v_count, v_paid, v_owed, v_percent_sum, v_bad_split
  from public.expense_participants
  where expense_id = v_expense_id;

  if v_count < 2 or v_count > 20 then
    raise exception using
      errcode = 'P0001',
      message = 'validation_failed',
      detail = 'An expense must have between 2 and 20 participants.';
  end if;

  if v_paid <> v_cost then
    raise exception using
      errcode = 'P0001',
      message = 'validation_failed',
      detail = 'Paid shares must sum exactly to the expense cost.';
  end if;

  if v_owed <> v_cost then
    raise exception using
      errcode = 'P0001',
      message = 'validation_failed',
      detail = 'Owed shares must sum exactly to the expense cost.';
  end if;

  if v_method = 'percent' and v_percent_sum <> 10000 then
    raise exception using
      errcode = 'P0001',
      message = 'validation_failed',
      detail = 'Percentages must sum exactly to 100 percent.';
  end if;

  if v_bad_split > 0 then
    raise exception using
      errcode = 'P0001',
      message = 'validation_failed',
      detail = 'The split values do not match the selected split method.';
  end if;

  return null;
end;
$$;

drop trigger if exists expense_participants_validate on public.expense_participants;
create constraint trigger expense_participants_validate
after insert or update or delete on public.expense_participants
deferrable initially deferred
for each row execute function public.validate_expense_shares();

drop trigger if exists expenses_validate on public.expenses;
create constraint trigger expenses_validate
after insert or update of cost_minor, split_method on public.expenses
deferrable initially deferred
for each row execute function public.validate_expense_shares();
