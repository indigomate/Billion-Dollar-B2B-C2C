-- Account delete: rewrite leftover profile FKs to ON DELETE CASCADE.
-- Older marketplace tables were created with ON DELETE NO ACTION, so
-- DELETE FROM profiles 500s when notifications, usage, jobs, etc. still point at the uid.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT
      con.conname,
      con.conrelid::regclass AS tbl,
      (
        SELECT string_agg(quote_ident(att.attname), ', ' ORDER BY u.ord)
        FROM unnest(con.conkey) WITH ORDINALITY AS u(attnum, ord)
        JOIN pg_attribute att
          ON att.attrelid = con.conrelid AND att.attnum = u.attnum
      ) AS cols
    FROM pg_constraint con
    WHERE con.contype = 'f'
      AND con.confrelid = 'public.profiles'::regclass
      AND pg_get_constraintdef(con.oid) NOT ILIKE '%ON DELETE CASCADE%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', r.tbl, r.conname);
    EXECUTE format(
      'ALTER TABLE %s ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES public.profiles(id) ON DELETE CASCADE',
      r.tbl, r.conname, r.cols
    );
  END LOOP;
END $$;
