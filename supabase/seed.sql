-- Static reference data. This file runs after migrations on `supabase db reset`.
-- It contains no accounts, expenses, or personal data.

insert into public.currencies (code, name, symbol, minor_unit)
values
  ('PHP', 'Philippine peso', '₱', 2),
  ('USD', 'US dollar', '$', 2),
  ('EUR', 'Euro', '€', 2),
  ('JPY', 'Japanese yen', '¥', 0)
on conflict (code) do nothing;

insert into public.categories (name, icon, sort)
values
  ('General', 'receipt', 0),
  ('Food', 'utensils', 10),
  ('Groceries', 'basket', 20),
  ('Rent', 'home', 30),
  ('Utilities', 'bolt', 40),
  ('Transportation', 'bus', 50),
  ('Entertainment', 'ticket', 60),
  ('Travel', 'plane', 70),
  ('Health', 'heart', 80),
  ('Shopping', 'bag', 90),
  ('Other', 'dots', 100)
on conflict (name) do nothing;
