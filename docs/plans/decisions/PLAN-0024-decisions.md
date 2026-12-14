# Decisions for PLAN-0024 (authored by the orchestrator; the planner must not copy or change this text)
Executor step: append the row below to README section 14.1 verbatim after D-122.

| D-123 | Supabase RLS lockdown (Flyway V13): enable `ROW LEVEL SECURITY` on every table in `public` (`flyway_schema_history` and all application tables), revoke all privileges on `public` tables/sequences/functions from `anon` and `authenticated` (guarded when those roles do not exist locally), and set `ALTER DEFAULT PRIVILEGES IN SCHEMA public` so future tables remain closed to `anon` and `authenticated`. Backend connects as `postgres` (table owner / `BYPASSRLS`). | Blocks direct Supabase Data API access while keeping backend queries unchanged. |
