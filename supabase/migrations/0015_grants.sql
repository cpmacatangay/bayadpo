-- Keep RPC execution explicit and make the security posture checkable.
-- Every public RPC is executable by signed-in members; only the invite preview
-- is also executable anonymously. No table writes are granted.

do $$
declare
  v_function record;
  v_missing text;
begin
  for v_function in
    select p.oid::regprocedure as signature
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
  loop
    execute format('grant execute on function %s to authenticated', v_function.signature);
  end loop;

  execute 'grant execute on function public.get_join_preview(text) to anon';

  select string_agg(p.oid::regprocedure::text, ', ' order by p.oid::regprocedure::text)
  into v_missing
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prosecdef
    and not exists (
      select 1
      from unnest(coalesce(p.proconfig, '{}'::text[])) setting
      where setting like 'search_path=%'
    );

  if v_missing is not null then
    raise exception 'security-definer functions missing search_path: %', v_missing;
  end if;
end $$;
