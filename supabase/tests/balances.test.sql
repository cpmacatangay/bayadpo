\ir helpers.sql

begin;

select plan(4);

select has_index(
  'public',
  'expenses',
  'expenses_group_date_idx',
  'group expenses are indexed by group and date'
);

select has_index(
  'public',
  'expense_participants',
  'expense_participants_user_idx',
  'participant lookups are indexed by person'
);

select has_index(
  'public',
  'settlements',
  'settlements_group_date_idx',
  'group settlements are indexed by group and date'
);

select has_index(
  'public',
  'activity_events',
  'activity_group_idx',
  'group activity is indexed by group and time'
);

select * from finish();
rollback;
