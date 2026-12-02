-- The MVP records PHP only. Remove the unused reference currencies seeded by
-- the original identity migration.

delete from public.currencies where code <> 'PHP';
