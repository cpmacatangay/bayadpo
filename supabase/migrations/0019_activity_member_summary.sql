-- Join events name the member who joined, but the avatar uses the event actor.
-- When an existing member adds someone, the actor is the adder, so the summary
-- now names them: "Ada added Cy to Baguio Trip". Invite joins keep the joiner's
-- own summary and avatar.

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
    'summary', case
      when ae.type = 'member_joined'
        and ae.metadata ? 'user_id'
        and (ae.metadata ->> 'user_id') <> ae.actor_id::text
      then p.display_name || ' added ' ||
        coalesce((
          select sp.display_name
          from public.profiles sp
          where sp.id::text = ae.metadata ->> 'user_id'
        ), 'a member') ||
        ' to ' || coalesce(g.name, 'the group')
      else coalesce(ae.metadata ->> 'summary', '')
    end,
    'created_at', ae.created_at
  )
  from public.activity_events ae
  join public.profiles p on p.id = ae.actor_id
  left join public.groups g on g.id = ae.group_id
  where ae.id = p_event_id;
$$;
