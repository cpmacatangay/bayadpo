-- Write the add-member summary when the event is created, so activity reads do
-- not rebuild names from current profiles. This replaces the read-time rewrite
-- added in 0019, which scanned profiles for every activity event (the text cast
-- on the primary key could not use the index) and let later renames change old
-- events. Invite joins keep the joiner's own summary.

create or replace function public.set_member_joined_summary()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_subject_id uuid;
  v_actor text;
  v_subject text;
  v_group text;
begin
  if new.type <> 'member_joined' or not (new.metadata ? 'user_id') then
    return new;
  end if;

  if (new.metadata ->> 'user_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return new;
  end if;

  v_subject_id := (new.metadata ->> 'user_id')::uuid;
  if v_subject_id = new.actor_id then
    return new;
  end if;

  select display_name into v_actor from public.profiles where id = new.actor_id;
  select display_name into v_subject from public.profiles where id = v_subject_id;
  select name into v_group from public.groups where id = new.group_id;

  new.metadata := jsonb_set(
    new.metadata,
    '{summary}',
    to_jsonb(
      coalesce(v_actor, 'Someone') || ' added ' ||
      coalesce(v_subject, 'a member') || ' to ' ||
      coalesce(v_group, 'the group')
    )
  );
  return new;
end;
$$;

drop trigger if exists activity_member_joined_summary on public.activity_events;
create trigger activity_member_joined_summary
  before insert on public.activity_events
  for each row execute function public.set_member_joined_summary();

-- One-time freeze for events written before this trigger existed.
update public.activity_events ae
set metadata = jsonb_set(
  ae.metadata,
  '{summary}',
  to_jsonb(
    coalesce((select p.display_name from public.profiles p where p.id = ae.actor_id), 'Someone') ||
    ' added ' ||
    coalesce((select p.display_name from public.profiles p where p.id = (ae.metadata ->> 'user_id')::uuid), 'a member') ||
    ' to ' ||
    coalesce((select g.name from public.groups g where g.id = ae.group_id), 'the group')
  )
)
where ae.type = 'member_joined'
  and ae.metadata ? 'user_id'
  and (ae.metadata ->> 'user_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  and (ae.metadata ->> 'user_id') <> ae.actor_id::text;

create or replace function public.activity_json(p_event_id bigint)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', ae.id,
    'type', ae.type,
    'actor', jsonb_build_object('id', p.id, 'display_name', p.display_name),
    'group_id', ae.group_id,
    'group_name', g.name,
    'expense_id', ae.expense_id,
    'settlement_id', ae.settlement_id,
    'summary', coalesce(ae.metadata ->> 'summary', ''),
    'created_at', ae.created_at
  )
  from public.activity_events ae
  join public.profiles p on p.id = ae.actor_id
  left join public.groups g on g.id = ae.group_id
  where ae.id = p_event_id;
$$;
