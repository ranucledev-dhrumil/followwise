-- Emergency rollback for Flyway V13__enable_rls_lockdown.sql (run manually; NOT a Flyway migration).
-- Disables ROW LEVEL SECURITY on every table in public. Revoked anon/authenticated grants stay revoked.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', r.tablename);
  END LOOP;
END $$;
