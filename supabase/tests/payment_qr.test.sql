\ir helpers.sql

begin;

select plan(11);

create temp table ctx (
  ada uuid,
  ben uuid,
  cy uuid,
  dana uuid,
  group_id uuid,
  qr_path text
);

insert into ctx
select
  tests.create_user('ada@payment-qr.test', 'Ada', '00000000-0000-0000-0000-000000000301'),
  tests.create_user('ben@payment-qr.test', 'Ben', '00000000-0000-0000-0000-000000000302'),
  tests.create_user('cy@payment-qr.test', 'Cy', '00000000-0000-0000-0000-000000000303'),
  tests.create_user('dana@payment-qr.test', 'Dana', '00000000-0000-0000-0000-000000000304'),
  null::uuid,
  null::text;

update ctx
set group_id = tests.create_group(
  (select ada from ctx),
  'QR group',
  array[(select ben from ctx), (select cy from ctx)]
);

select tests.create_expense(
  (select group_id from ctx),
  (select ada from ctx),
  'QR dinner',
  3000,
  'equal',
  jsonb_build_array(
    jsonb_build_object('user_id', (select ada from ctx), 'paid_share_minor', 3000),
    jsonb_build_object('user_id', (select ben from ctx), 'paid_share_minor', 0),
    jsonb_build_object('user_id', (select cy from ctx), 'paid_share_minor', 0)
  )
);

grant select on ctx to authenticated;

select tests.authenticate_as((select ada from ctx));

select is(
  public.set_payment_qr((select ada from ctx)::text || '/qr.png'),
  null::text,
  'the owner can set their own payment QR'
);

select is(
  public.get_payment_qr((select ada from ctx)),
  (select ada from ctx)::text || '/qr.png',
  'the owner can read their own payment QR'
);

select tests.authenticate_as((select ben from ctx));

select is(
  public.has_open_balance_with((select ada from ctx)),
  true,
  'a person who owes the owner has an open balance'
);

select is(
  public.get_payment_qr((select ada from ctx)),
  (select ada from ctx)::text || '/qr.png',
  'a current payer can read the owner payment QR'
);

select tests.authenticate_as((select dana from ctx));

select is(
  public.get_payment_qr((select ada from ctx)),
  null::text,
  'an unrelated account gets no payment QR'
);

select is(
  public.has_open_balance_with((select ada from ctx)),
  false,
  'an unrelated account has no open balance'
);

select tests.authenticate_as((select ben from ctx));

select throws_ok(
  format('select public.set_payment_qr(%L)', (select ada from ctx)::text || '/other.png'),
  'P0001',
  'validation_failed',
  'a user cannot set a path in another account folder'
);

select public.create_settlement(
  (select ben from ctx),
  (select ada from ctx),
  1000,
  (select group_id from ctx),
  '2026-11-30',
  null
);

select is(
  public.get_payment_qr((select ada from ctx)),
  null::text,
  'settling the pair removes the payer access'
);

select tests.authenticate_as((select ada from ctx));

select is(
  public.clear_payment_qr(),
  (select ada from ctx)::text || '/qr.png',
  'the owner can clear the payment QR and get the old path'
);

select is(
  public.get_payment_qr((select ada from ctx)),
  null::text,
  'a cleared payment QR has no path'
);

select public.set_payment_qr((select ada from ctx)::text || '/qr.png');
select tests.reset_auth();
update public.profiles
set deleted_at = now()
where id = (select ada from ctx);

select is(
  (select payment_qr_path from public.profiles where id = (select ada from ctx)),
  null::text,
  'closing the account clears the payment QR path'
);

select * from finish();
rollback;
