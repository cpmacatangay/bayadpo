-- One private payment QR per account. The path is stored on the profile; the
-- image lives in a private bucket and is readable only by the owner or a person
-- who currently has an open settleable balance with the owner.

alter table public.profiles add column if not exists payment_qr_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-qr',
  'payment-qr',
  false,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.has_open_balance_with(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    auth.uid() is not null
    and p_user is not null
    and p_user <> auth.uid()
    and (
      coalesce(public.non_group_pair_net(auth.uid(), p_user), 0) <> 0
      or exists (
        select 1
        from public.groups g
        join public.group_members me
          on me.group_id = g.id
         and me.user_id = auth.uid()
         and me.left_at is null
        join public.group_members them
          on them.group_id = g.id
         and them.user_id = p_user
         and them.left_at is null
        cross join lateral public.group_original_debts(g.id) d
        where g.archived_at is null
          and d.amount_minor > 0
          and (
            (d.from_user_id = auth.uid() and d.to_user_id = p_user)
            or (d.from_user_id = p_user and d.to_user_id = auth.uid())
          )
      )
    );
$$;

create or replace function public.get_payment_qr(p_user uuid)
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_path text;
begin
  if v_uid is null then
    perform public.app_error('not_authenticated', 'Please sign in.');
  end if;

  if p_user <> v_uid and not public.has_open_balance_with(p_user) then
    return null;
  end if;

  select p.payment_qr_path
  into v_path
  from public.profiles p
  where p.id = p_user
    and p.deleted_at is null;

  return v_path;
end;
$$;

create or replace function public.set_payment_qr(p_path text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_old text;
begin
  if p_path is null
     or p_path !~ ('^' || v_uid::text || '/[A-Za-z0-9-]+\.(png|jpg|jpeg|webp)$')
  then
    perform public.app_error('validation_failed', 'Invalid payment QR path.');
  end if;

  select p.payment_qr_path into v_old
  from public.profiles p
  where p.id = v_uid
  for update;

  update public.profiles
  set payment_qr_path = p_path
  where id = v_uid;

  return v_old;
end;
$$;

create or replace function public.clear_payment_qr()
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.require_auth();
  v_old text;
begin
  select p.payment_qr_path into v_old
  from public.profiles p
  where p.id = v_uid
  for update;

  update public.profiles
  set payment_qr_path = null
  where id = v_uid;

  return v_old;
end;
$$;

create or replace function public.clear_payment_qr_on_close()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.deleted_at is not null then
    new.payment_qr_path := null;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_clear_payment_qr_on_close on public.profiles;
create trigger profiles_clear_payment_qr_on_close
before update of deleted_at on public.profiles
for each row execute function public.clear_payment_qr_on_close();

drop policy if exists payment_qr_read on storage.objects;
create policy payment_qr_read on storage.objects
for select to authenticated
using (
  bucket_id = 'payment-qr'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.has_open_balance_with(((storage.foldername(name))[1])::uuid)
  )
);

drop policy if exists payment_qr_insert on storage.objects;
create policy payment_qr_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'payment-qr'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists payment_qr_update on storage.objects;
create policy payment_qr_update on storage.objects
for update to authenticated
using (
  bucket_id = 'payment-qr'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'payment-qr'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists payment_qr_delete on storage.objects;
create policy payment_qr_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'payment-qr'
  and (storage.foldername(name))[1] = auth.uid()::text
);

grant execute on function public.has_open_balance_with(uuid) to authenticated;
grant execute on function public.get_payment_qr(uuid) to authenticated;
grant execute on function public.set_payment_qr(text) to authenticated;
grant execute on function public.clear_payment_qr() to authenticated;
