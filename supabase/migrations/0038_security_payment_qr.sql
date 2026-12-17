-- Security remediation: the payment QR path must be inaccessible to closed
-- profiles, and the path column must not bypass the RPC/open-balance gate.

create or replace function public.has_open_balance_with(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    auth.uid() is not null
    and public.is_active_user(auth.uid())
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
  v_uid uuid := public.require_auth();
  v_path text;
begin
  if p_user is null then
    return null;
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

revoke execute on function public.has_open_balance_with(uuid) from public, anon;
revoke execute on function public.get_payment_qr(uuid) from public, anon;
revoke execute on function public.set_payment_qr(text) from public, anon;
revoke execute on function public.clear_payment_qr() from public, anon;
revoke execute on function public.clear_payment_qr_on_close() from public, anon;

revoke select on public.profiles from authenticated;
grant select (
  id,
  display_name,
  avatar_url,
  default_currency,
  locale,
  deleted_at,
  created_at,
  updated_at
) on public.profiles to authenticated;
