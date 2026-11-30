\ir helpers.sql

begin;

select plan(7);

create temp table ctx as
select
  tests.create_user_with_metadata(
    'google@oauth.test',
    '{"full_name":"Ada Lovelace","avatar_url":"https://example.com/ada.png"}'::jsonb,
    '00000000-0000-0000-0000-000000000201'
  ) as google_id,
  tests.create_user_with_metadata(
    'nameonly@oauth.test',
    '{"name":"Ben Santos"}'::jsonb,
    '00000000-0000-0000-0000-000000000202'
  ) as name_id,
  tests.create_user_with_metadata(
    'empty@oauth.test',
    '{}'::jsonb,
    '00000000-0000-0000-0000-000000000203'
  ) as empty_id,
  tests.create_user_with_metadata(
    'picture@oauth.test',
    '{"full_name":"Cy Reyes","picture":"https://example.com/cy.png"}'::jsonb,
    '00000000-0000-0000-0000-000000000204'
  ) as picture_id,
  tests.create_user_with_metadata(
    'long@oauth.test',
    jsonb_build_object('full_name', repeat('A', 60)),
    '00000000-0000-0000-0000-000000000205'
  ) as long_id,
  tests.create_user_with_metadata(
    'insecure@oauth.test',
    '{"full_name":"Dee Cruz","avatar_url":"http://example.com/dee.png"}'::jsonb,
    '00000000-0000-0000-0000-000000000206'
  ) as insecure_id;

select is(
  (select display_name from public.profiles where id = (select google_id from ctx)),
  'Ada Lovelace',
  'a Google full_name becomes the display name'
);

select is(
  (select avatar_url from public.profiles where id = (select google_id from ctx)),
  'https://example.com/ada.png',
  'a Google avatar_url is stored'
);

select is(
  (select display_name from public.profiles where id = (select name_id from ctx)),
  'Ben Santos',
  'a provider that sends name still gets a display name'
);

select is(
  (select display_name from public.profiles where id = (select empty_id from ctx)),
  'empty',
  'an empty metadata payload falls back to the email prefix'
);

select is(
  (select avatar_url from public.profiles where id = (select picture_id from ctx)),
  'https://example.com/cy.png',
  'the Google picture key is accepted'
);

select is(
  (select char_length(display_name) from public.profiles where id = (select long_id from ctx)),
  50,
  'provider names are capped at 50 characters'
);

select is(
  (select avatar_url from public.profiles where id = (select insecure_id from ctx)),
  null::text,
  'a non-HTTPS avatar is discarded'
);

select * from finish();
rollback;
