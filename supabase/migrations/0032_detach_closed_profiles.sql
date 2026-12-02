-- Closed profiles keep their ledger key after the auth user is deleted. The
-- closure function deletes the auth user (and its Google identity), while the
-- anonymized profile row stays so counterpart balances and expense history keep
-- a stable reference.

alter table public.profiles drop constraint if exists profiles_id_fkey;
