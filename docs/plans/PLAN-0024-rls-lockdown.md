# PLAN-0024: Supabase RLS and anon/authenticated lockdown (Audit H2)

Status: DONE             <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Security remediation (Audit H2 — before PLAN-A)
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: Gemini 4 Hydrogen
Branch: plan-0024 (created by the founder; AI models run no git)

## Goal
Enable Row Level Security on every `public` table and revoke all `anon` and `authenticated` privileges (including default privileges for future tables) via Flyway `V13`, guarded so local/CI Postgres without those roles still migrates cleanly.

## Out of scope
- `PLAN-A` (`H1, M1, M2, M3`), `PLAN-B` (`M5, L3, M6`), `PLAN-C` (`M4, L5`), `PLAN-D` (`M7`) — planned next
- Changes to application Java services, controllers, or frontend
- Changes to `AGENTS.md` or `.env.example`

## Inputs
- `docs/AUDIT-2026-12.md` (finding `H2`)
- `docs/plans/decisions/PLAN-0024-decisions.md` (append `D-123` verbatim to `README.md` §14.1)
- `backend/src/main/resources/db/migration/V12__app_reminders_opt_in.sql`
- `backend/src/test/java/com/followwise/AbstractIntegrationTest.java`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `backend/src/main/resources/db/migration/V13__enable_rls_lockdown.sql` | create | Enable RLS on all `public` tables; revoke `anon`/`authenticated` privileges and default privileges (role-guarded) |
| `backend/src/test/java/com/followwise/security/RlsLockdownTest.java` | create | Prove RLS is enabled on all 15 `public` tables and `anon`/`authenticated` cannot `SELECT` any table on a fresh container with those roles |
| `README.md` | change | Append `D-123` verbatim from `PLAN-0024-decisions.md` |
| `docs/STATUS.md` | change | Add `PLAN-0024` task log line, update `Docs baseline` to `D-01 to D-123` |

## Steps

### Slice 0 — Flyway V13 migration
1. Create `backend/src/main/resources/db/migration/V13__enable_rls_lockdown.sql`:
   ```sql
   DO $$
   DECLARE
     r RECORD;
   BEGIN
     FOR r IN
       SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'flyway_schema_history'
     LOOP
       EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
     END LOOP;

     IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
       EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon';
       EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon';
       EXECUTE 'REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon';
       EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon';
       EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon';
     END IF;

     IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
       EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated';
       EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated';
       EXECUTE 'REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM authenticated';
       EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM authenticated';
       EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM authenticated';
     END IF;
   END $$;
   ```
2. Run `cd backend && mvn test -Dtest=HealthControllerTest` (or any quick integration test) to verify `V13` applies cleanly on Postgres without `anon`/`authenticated`.

**Check**: Flyway applies `V1`–`V13` cleanly on the standard Testcontainer.

### Slice 1 — Integration tests & docs
3. Create `backend/src/test/java/com/followwise/security/RlsLockdownTest.java`:
   - `rlsEnabledOnAllPublicTables()` (extending `AbstractIntegrationTest`): queries `pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r'` and asserts `relrowsecurity == true` for every table (at least 15 tables).
   - `anonAndAuthenticatedCannotSelectAnyPublicTable()`: starts a fresh `PostgreSQLContainer("postgres:16")`, creates `anon` and `authenticated` `NOLOGIN` roles, grants `USAGE ON SCHEMA public` + `SELECT ON ALL TABLES`? (simulates Supabase default), runs `Flyway.configure()...load().migrate()`, and asserts that `SET ROLE anon` and `SET ROLE authenticated` fail with a SQL exception on `SELECT * FROM public.<table> LIMIT 1` for every table in `public`. Also verifies a newly created table after `V13` is not readable by `anon` or `authenticated`.
4. Append `D-123` verbatim to `README.md` §14.1 and update `docs/STATUS.md` (add task log line, update `Docs baseline` to `D-01 to D-123`, keep `Next task` pointing to `PLAN-0025: Audit PLAN-A (H1, M1, M2, M3)`).

**Check**: `bash scripts/verify.sh --names "rlsEnabledOnAllPublicTables anonAndAuthenticatedCannotSelectAnyPublicTable"` exits 0 (`RESULT: ALL CHECKS PASSED`).

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "rlsEnabledOnAllPublicTables anonAndAuthenticatedCannotSelectAnyPublicTable"`
- `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

### Required test list
| Suite | Key cases |
|---|---|
| `RlsLockdownTest.java` | `rlsEnabledOnAllPublicTables`, `anonAndAuthenticatedCannotSelectAnyPublicTable` |

## Acceptance criteria
- [x] `V13__enable_rls_lockdown.sql` enables RLS on all `public` tables and revokes `anon`/`authenticated` privileges + default privileges
- [x] Migration succeeds both when `anon`/`authenticated` exist and when they do not
- [x] `RlsLockdownTest` proves `anon` and `authenticated` cannot read any `public` table
- [x] `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

## Risks and assumptions
- Backend connects as `postgres` (table owner / `BYPASSRLS` on Supabase); after deploying `V13`, verify `/health`, login, and dashboard on Render.

## Decisions needed (planner fills; leave empty if none)
- **DECISION NEEDED (Flyway deadlock on `flyway_schema_history`):** `V13__enable_rls_lockdown.sql` hangs indefinitely at `Migrating schema "public" to version "13 - enable rls lockdown"` because Flyway holds a lock on `public.flyway_schema_history` during migration execution, and `ALTER TABLE public.flyway_schema_history ENABLE ROW LEVEL SECURITY` requires an `ACCESS EXCLUSIVE` lock on `flyway_schema_history`.
  - **Recommended fix (one-line trade-off):** Exclude `flyway_schema_history` from the `ENABLE ROW LEVEL SECURITY` loop (`WHERE schemaname = 'public' AND tablename <> 'flyway_schema_history'`) in `V13` (and in `rlsEnabledOnAllPublicTables`, while keeping `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated` which already blocks `anon`/`authenticated` from reading `flyway_schema_history`), and update `D-123` accordingly; trade-off is that `flyway_schema_history` relies on `REVOKE ALL` rather than RLS (or RLS on `flyway_schema_history` is applied manually outside Flyway).

## STATUS.md update (executor does this)
- Update `Docs baseline` to `README v1.2 (decision log D-01 to D-123)`
- Set `Next task` to `PLAN-0025: Audit PLAN-A (H1, M1, M2, M3)`
- Add task log line: `| <real-date> | PLAN-0024: Supabase RLS and anon/authenticated lockdown (Audit H2) | <model> | Done |`

---
## Orchestrator Addendum 1 (unblocks PLAN-0024 — Flyway lock fix)
1. Exclude `flyway_schema_history` from the `ENABLE ROW LEVEL SECURITY` loop in `V13__enable_rls_lockdown.sql` (`WHERE schemaname = 'public' AND tablename <> 'flyway_schema_history'`) because Flyway holds a lock on `flyway_schema_history` during migration. Keep `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon` / `authenticated` so `flyway_schema_history` is still unreadable by `anon` and `authenticated`.
2. Update `rlsEnabledOnAllPublicTables()` in `RlsLockdownTest.java` to check `relrowsecurity == true` on every `public` table except `flyway_schema_history` (at least 14 tables), listing any missing table in the failure message.
3. Update `D-123` in `README.md` §14.1 verbatim from `docs/plans/decisions/PLAN-0024-decisions.md`.
4. Run `bash scripts/verify.sh --names "rlsEnabledOnAllPublicTables anonAndAuthenticatedCannotSelectAnyPublicTable ownerRoleStillReadsAndWritesAfterRls"`, update the Execution report, and set `Status: DONE`.

---
## Execution report (executor fills)
- What was done:
  - Created `backend/src/main/resources/db/migration/V13__enable_rls_lockdown.sql` (per Addendum 1: excludes `flyway_schema_history` from `ENABLE ROW LEVEL SECURITY` to avoid Flyway's schema-history lock deadlock, while revoking all privileges on all `public` tables/sequences/functions and default privileges from `anon` and `authenticated`).
  - Created `docs/runbooks/V13-rollback.sql` (Amendment D).
  - Created `backend/src/test/java/com/followwise/security/RlsLockdownTest.java` with all 3 tests (`rlsEnabledOnAllPublicTables` per Amendment C & Addendum 1, `anonAndAuthenticatedCannotSelectAnyPublicTable` per Amendment A, `ownerRoleStillReadsAndWritesAfterRls` per Amendment B).
  - Updated `D-123` verbatim in `README.md` §14.1 from `PLAN-0024-decisions.md` and updated `docs/STATUS.md`.
- Files changed (grouped by slice):
  - Slice 0: `backend/src/main/resources/db/migration/V13__enable_rls_lockdown.sql`, `docs/runbooks/V13-rollback.sql`
  - Slice 1: `backend/src/test/java/com/followwise/security/RlsLockdownTest.java`, `README.md`, `docs/STATUS.md`, `docs/plans/PLAN-0024-rls-lockdown.md`
- Commands run and results (no git commands):
  - `cd backend; mvn test "-Dtest=RlsLockdownTest"` -> exited 0 (`Tests run: 3, Failures: 0, Errors: 0, Skipped: 0`, Time elapsed: 46.30 s)
  - `& "C:\Program Files\Git\bin\bash.exe" scripts/verify.sh --names "rlsEnabledOnAllPublicTables anonAndAuthenticatedCannotSelectAnyPublicTable ownerRoleStillReadsAndWritesAfterRls"` -> exited 0:
    - `branch: plan-0024`
    - `FOUND   rlsEnabledOnAllPublicTables`, `FOUND   anonAndAuthenticatedCannotSelectAnyPublicTable`, `FOUND   ownerRoleStillReadsAndWritesAfterRls`
    - `Tests run: 381, Failures: 0, Errors: 0, Skipped: 0` (`PASS  backend suite green`)
    - `PASS  lint`, `PASS  typecheck`, `Tests  124 passed (124)` (`PASS  frontend tests`), `PASS  build`, `PASS  api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan:
  - Executed Orchestrator Addendum 1 to unblock the Flyway lock deadlock on `flyway_schema_history`.
- Follow-ups or new risks:
  - Founder production rollout procedure in Amendment F (`pg_dump`, scratch Supabase check, deploy, audit SQL verification, Data API toggle).

---
## Decision references
- D-123: Supabase RLS lockdown (`V13`)
---
## Amendments (binding, override anything above that conflicts)
A. anonAndAuthenticatedCannotSelectAnyPublicTable: create the roles anon and authenticated AND run ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated (and the same for sequences) BEFORE Flyway runs, so tables created by V1 to V12 receive Supabase-style grants. Migrate to V12 first and assert anon CAN select from users; then migrate to V13 and assert both roles can no longer select from any public table, including a table created after V13.
B. Add ownerRoleStillReadsAndWritesAfterRls: create a non-superuser LOGIN role app_owner, give it CREATE on the public schema, run Flyway as app_owner (all of V1 to V13), then connected as app_owner insert and read rows in users and workspaces through plain SQL with RLS enabled; they must succeed (table-owner bypass). Anon and authenticated still fail. This proves the production assumption; the default Testcontainers user is a superuser and cannot.
C. rlsEnabledOnAllPublicTables lists every table without RLS in its failure message, so a future migration that adds a table must also ENABLE RLS.
D. Add docs/runbooks/V13-rollback.sql (not a Flyway migration): a DO block that disables row level security on every public table. Revoked grants stay revoked.
E. Replace the Slice 0 check command with `cd backend && mvn test -Dtest=RlsLockdownTest`.
F. Founder procedure, in the plan, not for the executor: (1) pg_dump of production before deploying; (2) run the backend locally against the scratch Supabase project so V13 applies there, then check login, dashboard and a document upload; (3) deploy; check /health, login, create app, dashboard; (4) rerun the audit SQL: every row anon_can_read = false; (5) in Supabase settings, turn the Data API off if the dashboard allows it (the backend does not use it); (6) record the results in STATUS.