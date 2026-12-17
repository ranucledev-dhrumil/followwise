# PLAN-0034: Phase 3 v1 hardening (retention, storage sweeper, CSP nonces)

Status: DONE 
Phase / step: Phase 3, step 3c (v1 hardening; closes Phase 3 / 0.4.0)
Author: Orchestrator   Executor: Gemini 4 Hydrogen
Branch: plan-0034 (created by the founder; AI models run no git)

## Goal
Close the remaining Phase 3 hardening items so `0.4.0` is complete: scheduled retention cleanup for immutable `reminder_events` and old `email_outbox` / token rows, a `storage_cleanup_queue` sweeper for orphan/failed document storage deletions, and Next.js 16 per-request CSP nonces (`src/proxy.ts`) replacing `'unsafe-inline'` in `script-src`.

## Out of scope
- Antivirus scanning (deferred from v1 per `D-100`).
- Changing ledger immutability (ledger entries are never retention-purged; only deleted on full workspace deletion).
- Third template (`Tutor / Class Manager`) or billing (`PLAN-0035`).

## Inputs
- `AGENTS.md`, `docs/STATUS.md`
- `backend/src/main/resources/db/migration/V15__workspace_deletion_support.sql`
- `backend/src/main/java/com/followwise/document/{DocumentService.java,DocumentStorage.java}`
- `backend/src/main/java/com/followwise/workspace/WorkspaceLifecycleService.java`
- `frontend/next.config.ts`, `frontend/src/app/layout.tsx`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `backend/src/main/resources/db/migration/V18__retention_and_storage_cleanup.sql` | create | Allow `DELETE` in `prevent_reminder_events_modification()` when `app.retention_purge = 'on'`; create `storage_cleanup_queue` with `ENABLE ROW LEVEL SECURITY` |
| `backend/src/main/resources/application.properties` & `.env.example` | update | Add `app.retention.days=${RETENTION_DAYS:180}` (`RETENTION_DAYS=` in `.env.example`) |
| `backend/src/main/java/com/followwise/reminder/{RetentionCleanupService.java,RetentionCleanupScheduler.java}` | create | Transactionally purge old `reminder_events`, unreferenced `SENT`/`FAILED` `email_outbox`, expired/used `auth_tokens`, `refresh_tokens`, and closed `portal_invites` |
| `backend/src/main/java/com/followwise/document/{StorageCleanupStore.java,DocumentStorageSweeper.java}` | create | Enqueue and retry-delete orphan/failed storage keys without logging keys/filenames |
| `backend/src/main/java/com/followwise/document/DocumentService.java` & `WorkspaceLifecycleService.java` | update | Enqueue storage key on post-put upload rollback or failed `storage.delete(...)` |
| `backend/src/test/java/com/followwise/TestDbHelper.java` | update | Clean `storage_cleanup_queue` in `cleanDatabase` |
| `backend/src/test/java/com/followwise/reminder/RetentionCleanupTest.java` | create | Verify retention purge and direct-delete immutability guard |
| `backend/src/test/java/com/followwise/document/DocumentStorageSweeperTest.java` | create | Verify orphan upload enqueue and retry sweep |
| `frontend/src/proxy.ts` | create | Next.js 16 `proxy()` generating per-request CSP nonce (`script-src 'self' 'nonce-...' 'strict-dynamic'`, no `'unsafe-inline'`, conditional Sentry `connect-src`) |
| `frontend/next.config.ts` & `frontend/src/app/layout.tsx` | update | Move CSP header to `proxy.ts`; add `export const dynamic = "force-dynamic"` + read `x-nonce` in `layout.tsx` |
| `frontend/src/app/app/__tests__/ProxyCsp.test.ts` | create | Verify `proxy()` generates distinct nonces and omits `'unsafe-inline'` in `script-src` |
| `.gitattributes` | create | `* text=auto eol=lf` (`*.bat text eol=crlf`, `*.cmd text eol=crlf`) |
| `docs/STATUS.md` | update | Mark Phase 3 `DONE` (`0.4.0`), add `PLAN-0034` log line, set `Next task: PLAN-0035: Tutor / Class Manager template` |

## Steps

### Slice 0: Retention cleanup (`V18`, `RetentionCleanupService` & `Scheduler`)
1. Create `V18__retention_and_storage_cleanup.sql`:
   - Update `prevent_reminder_events_modification()` so `DELETE` is allowed when `current_setting('app.workspace_deletion', true) = 'on'` OR `current_setting('app.retention_purge', true) = 'on'`.
   - Create `storage_cleanup_queue(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), storage_key text NOT NULL UNIQUE, attempts int NOT NULL DEFAULT 0, last_attempt_at timestamptz NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp())` and `ALTER TABLE public.storage_cleanup_queue ENABLE ROW LEVEL SECURITY;`.
2. Add `app.retention.days=${RETENTION_DAYS:180}` in `application.properties` and `RETENTION_DAYS=` in `.env.example`.
3. Create `RetentionCleanupService` (using `TransactionTemplate` with `SET LOCAL app.retention_purge = 'on'`, deleting `reminder_events`, unreferenced `SENT`/`FAILED` `email_outbox`, expired/used `auth_tokens`, `refresh_tokens`, and closed `portal_invites` older than `retentionDays`) and `RetentionCleanupScheduler` (`@Scheduled(cron = "0 30 3 * * *", zone = "UTC")`).
4. Update `TestDbHelper.cleanDatabase` to delete `storage_cleanup_queue`.
5. Create `RetentionCleanupTest.java` with `retentionCleanupPurgesOldReminderEventsAndOutboxWhileKeepingRecentRows` and `reminderEventsStillRejectDirectDeleteWithoutRetentionFlag`.
6. Run `cd backend; mvn test "-Dtest=RetentionCleanupTest,RlsLockdownTest"`.
`SLICE 0 DONE — feat(retention): add V18 retention_purge support and scheduled cleanup`

### Slice 1: Orphan document storage sweeper
1. Create `StorageCleanupStore` (`JdbcClient` over `storage_cleanup_queue`) and `DocumentStorageSweeper` (`enqueue` + `@Scheduled(fixedDelay = 900_000L)` `sweepPendingDeletions`, claiming up to 50 rows, calling `documentStorage.delete(key)` idempotently, deleting row on success or incrementing `attempts` on failure, never logging keys/filenames).
2. Wire `StorageCleanupStore.enqueue` into `DocumentService` (on `storage.put` followed by DB exception, or `StorageException` during `purgeDocumentVersion`) and `WorkspaceLifecycleService` (on `StorageException` during post-commit `deleteWorkspace` file cleanup).
3. Create `DocumentStorageSweeperTest.java` with `failedUploadEnqueuesOrphanKeyAndSweeperDeletesIt` and `purgedVersionStorageFailureIsRetriedBySweeper`.
4. Run `cd backend; mvn test "-Dtest=DocumentStorageSweeperTest,DocumentApiTest,WorkspaceExportAndDeleteTest"`.
`SLICE 1 DONE — feat(storage): add storage_cleanup_queue and DocumentStorageSweeper`

### Slice 2: Next.js 16 CSP nonces (`src/proxy.ts`), `.gitattributes`, and `STATUS.md` (`0.4.0`)
1. Create `frontend/src/proxy.ts` exporting `proxy(request: NextRequest)` and `config.matcher` (excluding `/api`, `_next/static`, `_next/image`, `favicon.ico`):
   - Generate per-request base64 nonce (`Buffer.from(crypto.randomUUID()).toString("base64")`).
   - Build CSP with `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'` (plus `'unsafe-eval'` only when `NODE_ENV === "development"`), keeping conditional Sentry `connect-src` when `NEXT_PUBLIC_SENTRY_DSN` is set.
   - Set `x-nonce` and `Content-Security-Policy` on forwarded request headers and response headers.
2. Remove `Content-Security-Policy` from `frontend/next.config.ts` `baseHeaders` (keep `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
3. Update `frontend/src/app/layout.tsx` (`export const dynamic = "force-dynamic"`, await `headers()` to read `x-nonce` so Next.js treats the root layout as dynamic and applies nonces cleanly).
4. Create `frontend/src/app/app/__tests__/ProxyCsp.test.ts` with `proxyGeneratesUniqueCspNonceWithoutUnsafeInlineScriptSrc`.
5. Create `.gitattributes` (`* text=auto eol=lf`), update `docs/STATUS.md` (Phase 3 `DONE`, `Product version: 0.4.0`, `Current phase: Phase 4: Third template + billing`, `Next task: PLAN-0035: Tutor / Class Manager template`), and fill the Execution report below.
6. Run `bash scripts/verify.sh --names "retentionCleanupPurgesOldReminderEventsAndOutboxWhileKeepingRecentRows reminderEventsStillRejectDirectDeleteWithoutRetentionFlag failedUploadEnqueuesOrphanKeyAndSweeperDeletesIt purgedVersionStorageFailureIsRetriedBySweeper proxyGeneratesUniqueCspNonceWithoutUnsafeInlineScriptSrc"`.
`SLICE 2 DONE — feat(security,docs): add Next.js 16 CSP nonces, .gitattributes, and close Phase 3 (0.4.0)`

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "retentionCleanupPurgesOldReminderEventsAndOutboxWhileKeepingRecentRows reminderEventsStillRejectDirectDeleteWithoutRetentionFlag failedUploadEnqueuesOrphanKeyAndSweeperDeletesIt purgedVersionStorageFailureIsRetriedBySweeper proxyGeneratesUniqueCspNonceWithoutUnsafeInlineScriptSrc"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), all 5 test names `FOUND`, `next build` and `api:types` pass.

## Acceptance criteria
- [x] `V18` enables RLS on `storage_cleanup_queue` and preserves `reminder_events` immutability outside `app.retention_purge` / `app.workspace_deletion`.
- [x] `DocumentStorageSweeper` retries failed/orphan deletions without logging storage keys or filenames.
- [x] `proxy.ts` emits per-request nonces and `script-src` contains no `'unsafe-inline'`.
- [x] `STATUS.md` marks Phase 3 `DONE` (`0.4.0`).

## Risks and assumptions
- `export const dynamic = "force-dynamic"` in `app/layout.tsx` disables static prerendering for app routes so every response gets a fresh nonce; verify all routes build cleanly with `npm.cmd run build`.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Mark Phase 3 `DONE`, update `Product version` to `0.4.0`, add `PLAN-0034` log line, set `Next task: PLAN-0035: Tutor / Class Manager template`.

---
## Execution report (executor fills)
- What was done:
  - **Slice 0:** Created `V18__retention_and_storage_cleanup.sql` updating `prevent_reminder_events_modification()` to permit `DELETE` when `app.workspace_deletion = 'on'` or `app.retention_purge = 'on'` and creating `storage_cleanup_queue` with `ENABLE ROW LEVEL SECURITY`. Added `app.retention.days=${RETENTION_DAYS:180}` to `application.properties` and `RETENTION_DAYS=` to `.env.example`. Implemented `RetentionCleanupService` and `RetentionCleanupScheduler` (`0 30 3 * * *` UTC), updated `TestDbHelper.cleanDatabase`, and added `RetentionCleanupTest`.
  - **Slice 1:** Implemented `StorageCleanupStore` and `DocumentStorageSweeper` (never logging `storage_key` or filenames), wired `DocumentStorageSweeper.enqueue` into `DocumentService` (post-put rollback, identical-bytes delete failure, `purgeDocument` storage failure) and `WorkspaceLifecycleService` (`deleteWorkspace` post-commit storage failure), and added `DocumentStorageSweeperTest`.
  - **Slice 2:** Created `frontend/src/proxy.ts` emitting per-request CSP nonces (`script-src 'self' 'nonce-...' 'strict-dynamic'`, no `'unsafe-inline'`, conditional Sentry `connect-src`), removed static CSP from `frontend/next.config.ts`, updated `frontend/src/app/layout.tsx` (`export const dynamic = "force-dynamic"`, reads `x-nonce` via `headers()`), added `ProxyCsp.test.ts`, created `.gitattributes`, and updated `docs/STATUS.md` to `0.4.0` (Phase 3 `DONE`, `Next task: PLAN-0035: Tutor / Class Manager template`).
- Files changed (grouped by slice):
  - **Slice 0:**
    - `backend/src/main/resources/db/migration/V18__retention_and_storage_cleanup.sql`
    - `backend/src/main/resources/application.properties`
    - `.env.example`
    - `backend/src/main/java/com/followwise/reminder/RetentionCleanupService.java`
    - `backend/src/main/java/com/followwise/reminder/RetentionCleanupScheduler.java`
    - `backend/src/test/java/com/followwise/TestDbHelper.java`
    - `backend/src/test/java/com/followwise/reminder/RetentionCleanupTest.java`
  - **Slice 1:**
    - `backend/src/main/java/com/followwise/document/StorageCleanupStore.java`
    - `backend/src/main/java/com/followwise/document/DocumentStorageSweeper.java`
    - `backend/src/main/java/com/followwise/document/DocumentService.java`
    - `backend/src/main/java/com/followwise/workspace/WorkspaceLifecycleService.java`
    - `backend/src/test/java/com/followwise/document/DocumentStorageSweeperTest.java`
  - **Slice 2:**
    - `frontend/src/proxy.ts`
    - `frontend/next.config.ts`
    - `frontend/src/app/layout.tsx`
    - `frontend/src/app/app/__tests__/ProxyCsp.test.ts`
    - `.gitattributes`
    - `docs/STATUS.md`
    - `docs/plans/PLAN-0034-v1-hardening.md`
- Commands run and results (no git commands):
  - `cd backend; mvn test "-Dtest=RetentionCleanupTest,RlsLockdownTest"` -> exited 0 (`Tests run: 5, Failures: 0, Errors: 0, Skipped: 0`).
  - `cd backend; mvn test "-Dtest=DocumentStorageSweeperTest,DocumentApiTest,WorkspaceExportAndDeleteTest"` -> exited 0 (`Tests run: 44, Failures: 0, Errors: 0, Skipped: 0`).
  - `bash scripts/verify.sh --names "retentionCleanupPurgesOldReminderEventsAndOutboxWhileKeepingRecentRows reminderEventsStillRejectDirectDeleteWithoutRetentionFlag failedUploadEnqueuesOrphanKeyAndSweeperDeletesIt purgedVersionStorageFailureIsRetriedBySweeper proxyGeneratesUniqueCspNonceWithoutUnsafeInlineScriptSrc"` -> exited 0:
    - `== static checks ==`: all `PASS` (`branch: plan-0034`)
    - `== required test names ==`: all 5 `FOUND`
    - `== backend tests ==`: `[INFO] Tests run: 434, Failures: 0, Errors: 0, Skipped: 0`, `PASS backend suite green`
    - `== frontend ==`: `PASS lint`, `PASS typecheck`, `Tests 136 passed (136)`, `PASS frontend tests`, `PASS build`, `PASS api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan: None.
- Follow-ups or new risks: None.
