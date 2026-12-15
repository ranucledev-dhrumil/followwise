# Backup and Restore Runbook (M6)

This runbook documents the monthly and pre-migration `pg_dump` backup procedure and the scratch-database `pg_restore` verification procedure for FollowWise.

> **Never store database dumps or `.env` files inside the repository.** Store backups in an encrypted folder outside the repo (or private encrypted cloud storage).

## 1. Prerequisites
- Docker Desktop (or `postgresql-client` 16/17) installed locally.
- Production Supabase **Session pooler** or **Direct** connection string (`DATABASE_URL` / `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE`).
- Use a `postgres:16` (or `postgres:17`, matching the Supabase major version) client image so `pg_dump` / `pg_restore` versions match the server.

## 2. Create a backup (`pg_dump`)
Run monthly and before every schema migration or major release:

```bash
# Create an output directory outside the repository
mkdir -p ~/followwise-backups

# Custom-format compressed dump (-F c) of the public schema
docker run --rm \
  -e PGPASSWORD="$SUPABASE_DB_PASSWORD" \
  -v ~/followwise-backups:/backups \
  postgres:16 \
  pg_dump \
    -h "$SUPABASE_DB_HOST" \
    -p 5432 \
    -U postgres \
    -d postgres \
    -n public \
    -F c \
    -f "/backups/followwise-$(date -u +%Y%m%d-%H%M%S).dump"
```

Verify the dump file is non-empty and readable by `pg_restore --list`:

```bash
docker run --rm \
  -v ~/followwise-backups:/backups \
  postgres:16 \
  pg_restore --list /backups/followwise-<timestamp>.dump | head -n 30
```

## 3. Scratch-database restore test (`pg_restore`)
Test the dump in a throwaway local Docker Postgres container (never against production):

```bash
# 1. Start a scratch Postgres 16 container
docker run -d --name fw-restore-test \
  -e POSTGRES_PASSWORD=scratchpass \
  -e POSTGRES_DB=followwise_restore \
  postgres:16

# Wait until Postgres is ready
docker exec fw-restore-test pg_isready -U postgres

# 2. Restore the dump into the scratch database
docker run --rm --network container:fw-restore-test \
  -e PGPASSWORD=scratchpass \
  -v ~/followwise-backups:/backups \
  postgres:16 \
  pg_restore \
    -h localhost \
    -U postgres \
    -d followwise_restore \
    --no-owner \
    --no-privileges \
    /backups/followwise-<timestamp>.dump
```

## 4. Verification queries
Run these checks inside the scratch container after restore:

```bash
docker exec -i fw-restore-test psql -U postgres -d followwise_restore <<'SQL'
-- 1. Confirm latest Flyway migration is recorded and successful
SELECT installed_rank, version, description, success
FROM public.flyway_schema_history
ORDER BY installed_rank DESC
LIMIT 5;

-- 2. Confirm core table row counts
SELECT 'users' AS tbl, count(*) FROM public.users
UNION ALL SELECT 'workspaces', count(*) FROM public.workspaces
UNION ALL SELECT 'apps', count(*) FROM public.apps
UNION ALL SELECT 'parties', count(*) FROM public.parties
UNION ALL SELECT 'ledger_entries', count(*) FROM public.ledger_entries
UNION ALL SELECT 'documents', count(*) FROM public.documents
UNION ALL SELECT 'audit_events', count(*) FROM public.audit_events;

-- 3. Confirm RLS is enabled on all application tables (excluding flyway_schema_history)
SELECT c.relname, c.relrowsecurity AS rls_on
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relname <> 'flyway_schema_history'
ORDER BY c.relname;
SQL
```

If `anon` / `authenticated` roles exist in the target cluster, also verify `has_table_privilege('anon', c.oid, 'select') = false` for every table in `public`.

## 5. Cleanup
Remove the throwaway container when finished:

```bash
docker rm -f fw-restore-test
```

Record the date of the restore test and whether all checks passed in `docs/STATUS.md` or the ops log.
