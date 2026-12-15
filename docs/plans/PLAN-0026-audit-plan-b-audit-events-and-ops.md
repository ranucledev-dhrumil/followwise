# PLAN-0026: Audit PLAN-B — Audit events, Brevo mail defaults, and backup runbook (M5, L3, M6)

Status: DONE        <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Security & ops remediation (Audit PLAN-B: M5, L3, M6; H2 already done in PLAN-0024)
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: Gemini 4 Hydrogen
Branch: plan-0026 (created by the founder; AI models run no git)

## Goal
Close Audit findings `M5` (append-only `audit_events` table via Flyway `V14` with RLS enabled and transactional recording on sensitive mutations), `L3` (Brevo defaults in `application.properties` and `OutboxService`), and `M6` (documented `pg_dump` backup and scratch-DB restore runbook).

## Out of scope
- `PLAN-C` (`M4` GitHub Actions CI & Dependabot PRs, `L5` STATUS cleanup) and `PLAN-D` (`M7` privacy/export/deletion)
- UI screen for browsing `audit_events`
- Changes to `AGENTS.md` or `.env.example`

## Inputs
- `docs/AUDIT-2026-12.md` (`M5`, `L3`, `M6`)
- `docs/plans/decisions/PLAN-0026-decisions.md` (append `D-125` verbatim to `README.md` §14.1)
- `backend/src/main/java/com/followwise/reminder/{ReminderController,ReminderService}.java`
- `backend/src/main/java/com/followwise/app/AppService.java`
- `backend/src/main/java/com/followwise/party/PartyService.java`
- `backend/src/main/java/com/followwise/outbox/OutboxService.java`
- `backend/src/main/resources/application.properties`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `backend/src/main/resources/db/migration/V14__audit_events.sql` | create | Create append-only `audit_events` table, immutability trigger, index, and `ENABLE ROW LEVEL SECURITY` |
| `backend/src/main/java/com/followwise/audit/AuditEventStore.java` | create | `JdbcClient` store with `record(workspaceId, appId, actorUserId, action, subjectId)` and query helper for tests |
| `backend/src/main/java/com/followwise/reminder/ReminderService.java` | change | Add `@Transactional setRemindersEnabled(workspaceId, appId, userId, enabled)` recording `REMINDERS_ENABLED`/`REMINDERS_DISABLED` |
| `backend/src/main/java/com/followwise/reminder/ReminderController.java` | change | Delegate `enableReminders`/`disableReminders` to `ReminderService.setRemindersEnabled` |
| `backend/src/main/java/com/followwise/app/AppService.java` | change | Record `DEFINITION_UPDATED` in `putDefinition` and `APP_ARCHIVED` in `archiveApp` |
| `backend/src/main/java/com/followwise/party/PartyService.java` | change | Record `PARTY_ARCHIVED` in `archiveParty` and `PARTY_RESTORED` in `restoreParty` |
| `backend/src/main/resources/application.properties` | change | Set `mail.host=${MAIL_HOST:smtp-relay.brevo.com}`, `mail.port=${MAIL_PORT:2525}`, `mail.daily-cap=${MAIL_DAILY_CAP:250}` |
| `backend/src/main/java/com/followwise/outbox/OutboxService.java` | change | Update `@Value("${mail.daily-cap:250}")` default |
| `backend/src/test/java/com/followwise/audit/AuditEventsTest.java` | create | Test enabling/disabling reminders writes 1 `audit_events` row with actor; archiving app/party & definition edit write rows; UPDATE/DELETE blocked by trigger |
| `docs/runbooks/backup-and-restore.md` | create | Monthly `pg_dump` and scratch Docker Postgres restore + verification procedure (`M6`) |
| `README.md` & `docs/STATUS.md` | change | Append `D-125` verbatim; add `PLAN-0026` task log line, `Next task: PLAN-0027: Audit PLAN-C (M4, L5)` |

## Steps

### Slice 0 — V14 migration and `AuditEventStore` (`M5`)
1. Create `backend/src/main/resources/db/migration/V14__audit_events.sql`:
   - Table `audit_events(id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT, app_id uuid NULL, actor_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT, action text NOT NULL, subject_id uuid NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp())`.
   - Index `idx_audit_events_ws_app_time` on `audit_events(workspace_id, app_id, created_at DESC)`.
   - Immutability trigger blocking `UPDATE`, `DELETE`, `TRUNCATE` on `audit_events`.
   - `ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;` (required so `RlsLockdownTest` passes).
2. Create `backend/src/main/java/com/followwise/audit/AuditEventStore.java` using `JdbcClient` (no personal data, just UUIDs and action constants).

**Check**: `cd backend && mvn test "-Dtest=RlsLockdownTest"` passes (confirms `V14` applies cleanly and `audit_events` has RLS enabled).

### Slice 1 — Wire sensitive mutations and Brevo mail defaults (`M5`, `L3`)
3. Add `@Transactional setRemindersEnabled(workspaceId, appId, userId, enabled)` in `ReminderService.java` (permission check `MANAGE_APPS`, app existence & `!isArchived()`, `appStore.setRemindersEnabled(...)`, `auditEventStore.record(..., enabled ? "REMINDERS_ENABLED" : "REMINDERS_DISABLED", appId)`). Update `ReminderController.java` to call it (no `@Transactional` in controller).
4. Wire `auditEventStore.record(...)` inside the existing transactions of `AppService.putDefinition` (`DEFINITION_UPDATED`, `subjectId = appId`), `AppService.archiveApp` (`APP_ARCHIVED`, `subjectId = appId`), `PartyService.archiveParty` (`PARTY_ARCHIVED`, `subjectId = partyId`), and `PartyService.restoreParty` (`PARTY_RESTORED`, `subjectId = partyId`).
5. Update `application.properties` (`smtp-relay.brevo.com`, `2525`, `250`) and `OutboxService.java` (`250`).
6. Create `backend/src/test/java/com/followwise/audit/AuditEventsTest.java` covering all required cases below.

**Check**: `cd backend && mvn test "-Dtest=AuditEventsTest,ReminderOptInTest"` passes.

### Slice 2 — Backup/restore runbook (`M6`) and docs
7. Create `docs/runbooks/backup-and-restore.md` documenting:
   - Monthly & pre-migration `pg_dump` (`postgres:16` / `postgres:17`, `-F c`, stored outside repo).
   - Scratch restore test into a throwaway local Docker Postgres container (`pg_restore`) + verification queries (`flyway_schema_history`, table row counts, `anon_can_read = false`).
8. Append `D-125` verbatim to `README.md` §14.1 and update `docs/STATUS.md`.

**Check**: `bash scripts/verify.sh --names "enablingAndDisablingRemindersWritesAuditEventWithActor archivingAndDefinitionEditsWriteAuditEvents auditEventsAreImmutable"` exits 0 (`RESULT: ALL CHECKS PASSED`).

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "enablingAndDisablingRemindersWritesAuditEventWithActor archivingAndDefinitionEditsWriteAuditEvents auditEventsAreImmutable"`
- `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

### Required test list
| Suite | Key cases |
|---|---|
| `AuditEventsTest.java` | `enablingAndDisablingRemindersWritesAuditEventWithActor`, `archivingAndDefinitionEditsWriteAuditEvents`, `auditEventsAreImmutable` |
| `RlsLockdownTest.java` | `rlsEnabledOnAllPublicTables` (passes with `audit_events` included) |

## Acceptance criteria
- [x] `V14__audit_events.sql` creates append-only `audit_events` with RLS enabled
- [x] Enabling/disabling reminders, archiving apps/parties, and updating definitions record one `audit_events` row with actor & timestamp in the same transaction
- [x] Mail defaults in `application.properties` and `OutboxService.java` point to `smtp-relay.brevo.com:2525` and cap `250`
- [x] `docs/runbooks/backup-and-restore.md` documents `pg_dump` + scratch `pg_restore` verification
- [x] `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

## Risks and assumptions
- Any new Flyway table added after `V13` must include `ENABLE ROW LEVEL SECURITY` in its own migration; `V14` does so.

## Decisions needed (planner fills; leave empty if none)

## STATUS.md update (executor does this)
- Update `Docs baseline` to `README v1.2 (decision log D-01 to D-125)`
- Set `Next task` to `PLAN-0027: Audit PLAN-C (M4, L5)`
- Add task log line: `| <real-date> | PLAN-0026: Audit PLAN-B audit events, Brevo defaults, backup runbook (M5, L3, M6) | <model> | Done |`

---
## Execution report (executor fills)
- What was done:
  - **Slice 0 (`M5`)**: Added Flyway `V14__audit_events.sql` creating append-only `audit_events` with `idx_audit_events_ws_app_time`, immutability triggers (`BEFORE UPDATE`, `BEFORE DELETE`, `BEFORE TRUNCATE`), and `ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;`. Added `AuditEventStore.java` (`JdbcClient`, UUIDs and action constants only) and cleared `audit_events` in `TestDbHelper.cleanDatabase` under `session_replication_role = replica`.
  - **Slice 1 (`M5`, `L3`)**: Moved reminder opt-in/out into `@Transactional ReminderService.setRemindersEnabled` (recording `REMINDERS_ENABLED` / `REMINDERS_DISABLED`), keeping `ReminderController` free of `@Transactional`. Wired `AuditEventStore.record(...)` into `AppService.putDefinition` (`DEFINITION_UPDATED`), `AppService.archiveApp` (`APP_ARCHIVED`), `PartyService.archiveParty` (`PARTY_ARCHIVED`), and `PartyService.restoreParty` (`PARTY_RESTORED`). Updated mail defaults to `smtp-relay.brevo.com`, port `2525`, daily cap `250` in `application.properties` and `OutboxService.java`. Added `AuditEventsTest.java`.
  - **Slice 2 (`M6`, docs)**: Created `docs/runbooks/backup-and-restore.md`, appended `D-125` verbatim to `README.md` §14.1, and updated `docs/STATUS.md`.
- Files changed (grouped by slice):
  - Slice 0: `backend/src/main/resources/db/migration/V14__audit_events.sql`, `backend/src/main/java/com/followwise/audit/AuditEventStore.java`, `backend/src/test/java/com/followwise/TestDbHelper.java`
  - Slice 1: `backend/src/main/java/com/followwise/reminder/ReminderService.java`, `backend/src/main/java/com/followwise/reminder/ReminderController.java`, `backend/src/main/java/com/followwise/app/AppService.java`, `backend/src/main/java/com/followwise/party/PartyService.java`, `backend/src/main/resources/application.properties`, `backend/src/main/java/com/followwise/outbox/OutboxService.java`, `backend/src/test/java/com/followwise/audit/AuditEventsTest.java`
  - Slice 2: `docs/runbooks/backup-and-restore.md`, `README.md`, `docs/STATUS.md`, `docs/plans/PLAN-0026-audit-plan-b-audit-events-and-ops.md`
- Commands run and results (no git commands):
  - `cd backend; mvn test "-Dtest=RlsLockdownTest,AuditEventsTest,ReminderOptInTest"` -> exited 0 (`Tests run: 8, Failures: 0, Errors: 0, Skipped: 0`, `BUILD SUCCESS`)
  - `& "C:\Program Files\Git\bin\bash.exe" scripts/verify.sh --names "enablingAndDisablingRemindersWritesAuditEventWithActor archivingAndDefinitionEditsWriteAuditEvents auditEventsAreImmutable"` -> exited 0:
    - Static checks: all PASS (`branch: plan-0026`, `PASS no @Transactional in controllers`, `PASS migrations contiguous`, `PASS decision log contiguous`, `PASS no duplicate decision IDs`, `PASS STATUS has Next task`)
    - Required test names: `FOUND enablingAndDisablingRemindersWritesAuditEventWithActor`, `FOUND archivingAndDefinitionEditsWriteAuditEvents`, `FOUND auditEventsAreImmutable`
    - Backend tests: `Tests run: 393, Failures: 0, Errors: 0, Skipped: 0`, `PASS backend suite green`
    - Frontend: `PASS lint`, `PASS typecheck`, `Tests 124 passed (124)`, `PASS frontend tests`, `PASS build`, `PASS api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan: Also added `DELETE FROM audit_events` inside `TestDbHelper.cleanDatabase` (under `session_replication_role = replica`) so test rows do not leak across test classes or block workspace/user cleanup.
- Follow-ups or new risks: None; founder should perform the first live `pg_dump` + scratch `pg_restore` per `docs/runbooks/backup-and-restore.md`.

---
## Decision references
- D-125: Append-only `audit_events` (`V14`) and Brevo mail defaults
