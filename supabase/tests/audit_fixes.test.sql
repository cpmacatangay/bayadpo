\ir helpers.sql

begin;

select plan(10);

create temp table ctx (
  ada uuid,
  ben uuid,
  cy uuid,
  group_id uuid,
  archived_group_id uuid,
  archived_expense_id uuid
);

insert into ctx
select
  tests.create_user('ada@auditfix.test', 'Ada', '00000000-0000-0000-0000-000000000501'),
  tests.create_user('ben@auditfix.test', 'Ben', '00000000-0000-0000-0000-000000000502'),
  tests.create_user('cy@auditfix.test', 'Cy', '00000000-0000-0000-0000-000000000503'),
  null::uuid,
  null::uuid,
  null::uuid;

select tests.create_friendship((select ada from ctx), (select ben from ctx));

update ctx
set group_id = tests.create_group(
  (select ada from ctx),
  'Audit fix group',
  array[(select ben from ctx), (select cy from ctx)]
);

update ctx
set archived_group_id = tests.create_group(
  (select ada from ctx),
  'Archived audit fix group',
  array[(select ben from ctx)]
);

update ctx
set archived_expense_id = tests.create_expense(
  (select archived_group_id from ctx),
  (select ada from ctx),
  'Archived dinner',
  1000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0)
  )
);

update public.groups
set archived_at = now()
where id = (select archived_group_id from ctx);

create temp table payloads as
select
  jsonb_build_object(
    'group_id', (select group_id from ctx),
    'description', 'Duplicate save',
    'expense_date', '2026-11-30',
    'cost_minor', 1000,
    'currency_code', 'PHP',
    'split_method', 'equal',
    'client_request_id', '00000000-0000-4000-8000-0000000005a1',
    'participants', jsonb_build_array(
      jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000),
      jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0)
    )
  ) as dup_expense,
  jsonb_build_object(
    'group_id', (select archived_group_id from ctx),
    'description', 'Changed archived expense',
    'expense_date', '2026-11-30',
    'cost_minor', 1000,
    'currency_code', 'PHP',
    'split_method', 'equal',
    'participants', jsonb_build_array(
      jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000),
      jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0)
    )
  ) as archived_update;

-- Every insert in this transaction shares created_at, so all 26 events tie.
insert into public.activity_events (group_id, actor_id, type, metadata)
select
  (select group_id from ctx),
  (select ada from ctx),
  'expense_updated',
  jsonb_build_object('summary', 'Tie event ' || g)
from generate_series(1, 25) g;

grant select on ctx, payloads to authenticated;

select tests.authenticate_as((select ada from ctx));

create temp table dup1 as
select public.create_expense((select dup_expense from payloads)) as payload;

create temp table dup2 as
select public.create_expense((select dup_expense from payloads)) as payload;

select is(
  (select payload -> 'expense' ->> 'id' from dup2),
  (select payload -> 'expense' ->> 'id' from dup1),
  'a repeated client_request_id returns the original expense'
);

select is(
  (
    select count(*)
    from public.expenses
    where client_request_id = '00000000-0000-4000-8000-0000000005a1'
  ),
  1::bigint,
  'a repeated client_request_id stores one expense'
);

select throws_ok(
  format(
    'select public.update_expense(%L, 1, %L::jsonb)',
    (select archived_expense_id from ctx),
    (select archived_update::text from payloads)
  ),
  'P0001',
  'forbidden',
  'an archived group rejects expense edits'
);

select throws_ok(
  format(
    'select public.add_comment(%L, %L)',
    (select archived_expense_id from ctx),
    'Still here?'
  ),
  'P0001',
  'forbidden',
  'an archived group rejects new comments'
);

select ok(
  exists (
    select 1
    from jsonb_array_elements(public.get_settle_options((select ben from ctx)) -> 'contexts') c
    where (c ->> 'group_id') = (select archived_group_id from ctx)::text
  ),
  'settle options include an archived group balance'
);

select ok(
  (
    select prosrc like '%lock_user_pair%' and prosrc like '%lock_group%'
    from pg_proc
    where proname = 'delete_settlement' and pronamespace = 'public'::regnamespace
  ),
  'delete_settlement takes the group and pair locks'
);

select lives_ok(
  format('select public.get_group(%L)', (select archived_group_id from ctx)),
  'an archived group stays readable'
);

create temp table page1 as
select public.list_activity((select group_id from ctx), null, 20, null) as payload;

select is(
  (select jsonb_array_length(payload -> 'items') from page1),
  20,
  'the first activity page returns the page limit'
);

create temp table page2 as
select public.list_activity(
  (select group_id from ctx),
  (select (payload ->> 'next_before')::timestamptz from page1),
  20,
  (select (payload ->> 'next_before_id')::bigint from page1)
) as payload;

select ok(
  (select jsonb_array_length(payload -> 'items') from page2) > 0,
  'the next activity page returns events that shared the boundary timestamp'
);

select is(
  (
    select count(distinct id)
    from (
      select (item ->> 'id')::bigint as id
      from jsonb_array_elements((select payload -> 'items' from page1)) item
      union all
      select (item ->> 'id')::bigint as id
      from jsonb_array_elements((select payload -> 'items' from page2)) item
    ) both_pages
  ),
  (
    select count(*)
    from public.activity_events
    where group_id = (select group_id from ctx)
  ),
  'two activity pages cover every event without gaps or duplicates'
);

select * from finish();
rollback;
