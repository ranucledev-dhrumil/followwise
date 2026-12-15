# PLAN-0028: Audit PLAN-D — Workspace export, deletion, and Privacy/Terms completion (M7)

Status: APPROVED        <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Privacy & compliance remediation (Audit PLAN-D: M7)
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: (model that executed)
Branch: plan-0028 (created by the founder; AI models run no git)

## Goal
Close Audit finding `M7` by adding owner-only workspace data export (`GET /api/workspaces/{id}/export`) and complete workspace deletion (`DELETE /api/workspaces/{id}`, removing every DB row and `DocumentStorage` object via `V15`), wiring Export & Delete controls into `/app/w/[workspaceId]`, and completing `/privacy` and `/terms` with sub-processors, retention, region, cookie, and deletion details.

## Out of scope
- Buying/verifying a custom Brevo sender domain (founder manual ops task before public launch)
- Formal legal counsel review (founder task before charging)
- `L1`, `L2`, `L4` (low-priority future polish)
- Changes to `AGENTS.md` or `.env.example`

## Inputs
- `docs/AUDIT-2026-12.md` (`M7`)
- `docs/plans/decisions/PLAN-0028-decisions.md` (append `D-126` verbatim to `README.md` §14.1)
- `backend/src/main/java/com/followwise/workspace/{WorkspaceController,WorkspaceService}.java`
- `backend/src/main/java/com/followwise/document/DocumentStorage.java`
- `backend/src/main/resources/db/migration/{V7__ledger,V9__documents,V10__reminders,V14__audit_events}.sql`
- `frontend/src/app/privacy/page.tsx`, `frontend/src/app/terms/page.tsx`
- `frontend/src/app/app/w/[workspaceId]/page.tsx`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `backend/src/main/resources/db/migration/V15__workspace_deletion_support.sql` | create | Allow `DELETE` in the 4 immutability trigger functions ONLY when `current_setting('app.workspace_deletion', true) = 'on'` |
| `backend/src/main/java/com/followwise/workspace/WorkspaceExportResponse.java` | create | JSON export DTO (workspace, apps, parties, records, ledgerEntries, documentRequests, documents metadata — no `storageKey`) |
| `backend/src/main/java/com/followwise/workspace/WorkspaceLifecycleService.java` | create | `exportWorkspace(wsId, userId)` and `deleteWorkspace(wsId, userId)` (transactional DB delete + post-commit `DocumentStorage.delete` for each collected `storage_key`) |
| `backend/src/main/java/com/followwise/workspace/WorkspaceController.java` | change | Add `GET /{id}/export` (`Cache-Control: private, no-store`, `Content-Disposition: attachment`) and `DELETE /{id}` (`204 No Content`) |
| `backend/src/test/java/com/followwise/workspace/WorkspaceExportAndDeleteTest.java` | create | Test OWNER export (no `storageKey`, no other workspace data), OWNER delete removes all rows across all tables + deletes `DocumentStorage` objects, STAFF 403, non-member 404, normal immutability triggers still block direct `DELETE` |
| `docs/api/openapi.json` & `frontend/src/lib/api/schema.ts` | regenerate | Export OpenAPI and regenerate TypeScript types |
| `frontend/src/lib/api/workspaces.ts` | create | Typed wrappers: `exportWorkspace(wsId)` (via `requestRaw` -> `Blob`) and `deleteWorkspace(wsId)` |
| `frontend/src/lib/api/index.ts` & `wrappers.test.ts` | change | Re-export `workspaces.ts` and test `exportWorkspace` / `deleteWorkspace` |
| `frontend/src/app/app/w/[workspaceId]/page.tsx` | change | Add OWNER-only "Export data" button and "Delete workspace" confirmation flow |
| `frontend/src/app/app/__tests__/AppList.test.tsx` | change | Test OWNER sees Export/Delete, STAFF does not, delete confirmation calls `deleteWorkspace` |
| `frontend/src/app/privacy/page.tsx` & `frontend/src/app/terms/page.tsx` | change | Add sub-processors (Supabase, Render, Vercel, Brevo), retention, US region, `HttpOnly` cookie note, support contact, and workspace export/deletion instructions |
| `frontend/src/app/app/__tests__/LandingLegal.test.tsx` | change | Assert sub-processors, retention, cookie note, and deletion info render on `/privacy` |
| `README.md` & `docs/STATUS.md` | change | Append `D-126` verbatim; add `PLAN-0028` task log line, update `Docs baseline` to `D-01 to D-126`, set `Next task: Phase 3: private beta readiness (domain sender, legal review, deploy v0.3.0+)` |

## Steps

### Slice 0 — Backend: V15 trigger support, export, and deletion (`M7`)
1. Create `backend/src/main/resources/db/migration/V15__workspace_deletion_support.sql` updating `prevent_ledger_modification()`, `prevent_documents_delete()`, `prevent_reminder_events_modification()`, and `prevent_audit_events_modification()` so `DELETE` is allowed ONLY when `current_setting('app.workspace_deletion', true) = 'on'` (all `UPDATE`, `TRUNCATE`, and normal `DELETE` remain blocked).
2. Create `WorkspaceExportResponse.java` and `WorkspaceLifecycleService.java`:
   - `exportWorkspace(wsId, userId)`: requires `Permission.MANAGE_APPS` (OWNER only; STAFF/PORTAL_USER 403, non-member 404); queries `workspaces`, `apps`, `parties`, `records`, `ledger_entries`, `document_requests`, and `documents` (explicitly omitting `storage_key`) scoped by `workspace_id = :wid`.
   - `deleteWorkspace(wsId, userId)`: requires `Permission.MANAGE_APPS` (OWNER only); collects non-null `storage_key` values from `documents WHERE workspace_id = :wid`; inside a `@Transactional` helper deletes `audit_events`, `reminder_events`, `documents`, `document_requests`, `ledger_entries`, `parties`, `records`, `app_definition_versions`, `apps`, `memberships`, `workspaces` after `SET LOCAL app.workspace_deletion = 'on'`; then **after** commit calls `documentStorage.delete(key)` for each collected key (best-effort, logging only counts).
3. Add `GET /api/workspaces/{id}/export` and `DELETE /api/workspaces/{id}` in `WorkspaceController.java` (no `@Transactional` in controller!).
4. Write `WorkspaceExportAndDeleteTest.java` covering all required cases below.
5. Regenerate `docs/api/openapi.json` and `frontend/src/lib/api/schema.ts`.

**Check**: `cd backend && mvn test "-Dtest=WorkspaceExportAndDeleteTest,LedgerCoreTest,AuditEventsTest,OpenApiDriftTest"` passes.

### Slice 1 — Frontend: Export/Delete UI and Privacy/Terms completion (`M7`)
6. Create `frontend/src/lib/api/workspaces.ts` (`exportWorkspace` using `requestRaw` -> `Blob`, `deleteWorkspace` using `requestRaw` for 204), re-export in `index.ts`, and add tests in `wrappers.test.ts`.
7. Update `frontend/src/app/app/w/[workspaceId]/page.tsx`: for `OWNER`, add "Export workspace data" button (downloads `workspace-export.json`) and "Delete workspace" section requiring the user to type the workspace name to confirm (disables while pending, redirects to `/app` on success). Update `AppList.test.tsx`.
8. Update `frontend/src/app/privacy/page.tsx` and `frontend/src/app/terms/page.tsx` with sub-processors (Supabase, Render, Vercel, Brevo), retention, US region, `HttpOnly` refresh cookie note, and export/deletion instructions. Update `LandingLegal.test.tsx`.
9. Append `D-126` verbatim to `README.md` §14.1 and update `docs/STATUS.md`.

**Check**: `bash scripts/verify.sh --names "ownerDeletesWorkspaceRemovesAllRowsAndStorageObjects ownerExportsWorkspaceWithoutStorageKeysOrOtherWorkspaces normalImmutabilityStillBlocksDirectDelete exportWorkspace deleteWorkspace"` exits 0 (`RESULT: ALL CHECKS PASSED`).

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "ownerDeletesWorkspaceRemovesAllRowsAndStorageObjects ownerExportsWorkspaceWithoutStorageKeysOrOtherWorkspaces normalImmutabilityStillBlocksDirectDelete exportWorkspace deleteWorkspace"`
- `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

### Required test list
| Suite | Key cases |
|---|---|
| `WorkspaceExportAndDeleteTest.java` | `ownerDeletesWorkspaceRemovesAllRowsAndStorageObjects`, `ownerExportsWorkspaceWithoutStorageKeysOrOtherWorkspaces`, `normalImmutabilityStillBlocksDirectDelete`, STAFF 403 & non-member 404 on export/delete |
| `wrappers.test.ts` | `exportWorkspace`, `deleteWorkspace` |
| `AppList.test.tsx` | OWNER sees Export & Delete controls; STAFF does not; delete confirmation calls `deleteWorkspace` |
| `LandingLegal.test.tsx` | `/privacy` lists Supabase, Render, Vercel, Brevo, retention, US region, cookie note, and deletion path |

## Acceptance criteria
- [ ] `GET /api/workspaces/{id}/export` returns complete workspace JSON (no `storage_key`, hashes, or other workspaces)
- [ ] `DELETE /api/workspaces/{id}` removes every DB row and `DocumentStorage` object for that workspace
- [ ] Direct `DELETE` without `app.workspace_deletion = 'on'` is still blocked by immutability triggers
- [ ] `/privacy` and `/terms` cover all `M7` disclosures
- [ ] `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

## Risks and assumptions
- `WorkspaceLifecycleService.deleteWorkspace` calls DB deletion in a `@Transactional` helper (or `TransactionTemplate`) and deletes `DocumentStorage` objects only after the DB transaction commits, so a failed DB transaction never orphans DB rows pointing to deleted files.

## Decisions needed (planner fills; leave empty if none)

## STATUS.md update (executor does this)
- Update `Docs baseline` to `README v1.2 (decision log D-01 to D-126)`
- Set `Next task` to `Phase 3: private beta readiness (domain sender, legal review, deploy)`
- Add task log line: `| <real-date> | PLAN-0028: Audit PLAN-D workspace export/deletion and Privacy/Terms (M7) | <model> | Done |`

---
## Execution report (executor fills)
- What was done:
- Files changed (grouped by slice):
- Commands run and results (no git commands):
- Deviations from the plan:
- Follow-ups or new risks:

---
## Decision references
- D-126: Workspace data export and deletion (`V15`)
