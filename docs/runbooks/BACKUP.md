# Backup and Restore Runbook (M6 / S3)

This runbook documents the monthly and pre-migration `pg_dump` backup procedure and the scratch-database `pg_restore` verification procedure for FollowWise.

> **Never store database dumps or `.env` files inside the repository.** Store backups in an encrypted folder outside the repo (or private encrypted cloud storage).

## 1. Schedule
- **Monthly:** Run `pg_dump` on the 1st of every month.
- **Pre-migration / Pre-release:** Run `pg_dump` before applying any new Flyway migration or major release to production.
- **Paid upgrade trigger:** Upgrade Supabase to the Pro plan (daily automatic backups + PITR) before onboarding the first paying customer.

## 2. Create a backup (`pg_dump`)
Use a `postgres:16` (or `postgres:17`, matching the Supabase major version) client image:

```bash
mkdir -p ~/followwise-backups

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

Verify the archive is readable:

```bash
docker run --rm \
  -v ~/followwise-backups:/backups \
  postgres:16 \
  pg_restore --list /backups/followwise-<timestamp>.dump | head -n 30
```

## 3. Scratch-database restore test (`pg_restore`)
```bash
docker run -d --name fw-restore-test \
  -e POSTGRES_PASSWORD=scratchpass \
  -e POSTGRES_DB=followwise_restore \
  postgres:16

docker exec fw-restore-test pg_isready -U postgres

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
```bash
docker exec -i fw-restore-test psql -U postgres -d followwise_restore <<'SQL'
SELECT installed_rank, version, description, success
FROM public.flyway_schema_history
ORDER BY installed_rank DESC
LIMIT 5;

SELECT 'users' AS tbl, count(*) FROM public.users
UNION ALL SELECT 'workspaces', count(*) FROM public.workspaces
UNION ALL SELECT 'apps', count(*) FROM public.apps
UNION ALL SELECT 'parties', count(*) FROM public.parties
UNION ALL SELECT 'ledger_entries', count(*) FROM public.ledger_entries
UNION ALL SELECT 'documents', count(*) FROM public.documents
UNION ALL SELECT 'audit_events', count(*) FROM public.audit_events;

SELECT c.relname, c.relrowsecurity AS rls_on
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relname <> 'flyway_schema_history'
ORDER BY c.relname;
SQL
```

Cleanup: `docker rm -f fw-restore-test`

## 5. Restore-Test Log
| Date (UTC) | Backup File | Postgres Image | Flyway Version | Row Counts & RLS Verified | Notes |
|---|---|---|---|---|---|
| 2026-12-15 | `followwise-20261215-140525.dump` (82 KB) | `postgres:17` | `V11` (pre-`V12`–`V16` deploy) | `flyway_schema_history` verified (`success = t`) | 1 expected `schema "public" already exists` warning ignored |
