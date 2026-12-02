\ir helpers.sql

begin;

select plan(8);

create temp table ctx (
  ada uuid,
  ben uuid,
  cy uuid,
  group_id uuid,
  expense_id uuid,
  comment_id uuid
);

insert into ctx
select
  tests.create_user('ada@us5.test', 'Ada', '00000000-0000-0000-0000-000000000141'),
  tests.create_user('ben@us5.test', 'Ben', '00000000-0000-0000-0000-000000000142'),
  tests.create_user('cy@us5.test', 'Cy', '00000000-0000-0000-0000-000000000143'),
  null::uuid,
  null::uuid,
  null::uuid;

update ctx
set group_id = tests.create_group(
  (select ada from ctx),
  'Activity group',
  array[(select ben from ctx)]
);

update ctx
set expense_id = tests.create_expense(
  (select group_id from ctx),
  (select ada from ctx),
  'Dinner',
  1000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 1000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0)
  )
);

grant select, update on ctx to authenticated;
select tests.authenticate_as((select ben from ctx));

create temp table comment_payload as
select public.add_comment((select expense_id from ctx), 'I will pay on Friday.') as payload;

select is(
  (select payload #>> '{comments,0,body}' from comment_payload),
  'I will pay on Friday.',
  'a group member can comment on the expense'
);

update ctx
set comment_id = (
  select (payload #>> '{comments,0,id}')::uuid from comment_payload
);

select is(
  (
    select (payload #>> '{comments,0,author,display_name}')
    from comment_payload
  ),
  'Ben',
  'the comment carries its author'
);

select is(
  (
    select count(*)
    from public.activity_events
    where expense_id = (select expense_id from ctx)
      and type = 'comment_created'
  ),
  1::bigint,
  'commenting writes one activity event'
);

select tests.reset_auth();
select tests.authenticate_as((select ada from ctx));

select throws_ok(
  format('select public.delete_comment(%L)', (select comment_id from ctx)),
  'P0001',
  'forbidden',
  'only the author can delete a comment'
);

select tests.authenticate_as((select ben from ctx));

select is(
  (
    select jsonb_array_length(public.delete_comment((select comment_id from ctx)) -> 'comments')
  ),
  0,
  'the author can delete their comment'
);

select is(
  (
    select count(*)
    from public.activity_events
    where expense_id = (select expense_id from ctx)
      and type = 'comment_deleted'
  ),
  1::bigint,
  'deleting writes one activity event'
);

select tests.authenticate_as((select cy from ctx));

select throws_ok(
  format('select public.add_comment(%L, %L)', (select expense_id from ctx), 'Hello'),
  'P0001',
  'not_found',
  'a non-member cannot comment on the expense'
);

select tests.authenticate_as((select ada from ctx));
select public.add_group_member((select group_id from ctx), 'cy@us5.test');
select tests.reset_auth();

update public.profiles set display_name = 'Cy Renamed' where id = (select cy from ctx);

select is(
  (
    select public.activity_json(id) ->> 'summary'
    from public.activity_events
    where type = 'member_joined'
    order by id desc
    limit 1
  ),
  'Ada added Cy to Activity group',
  'the summary keeps the name from when the member joined'
);

select * from finish();
rollback;
