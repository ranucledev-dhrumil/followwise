# PLAN-0032: Tenant / Client Portal backend (V17)

Status: DONE
Phase / step: Phase 3, step 3a (Tenant / Client Portal backend)
Author: Orchestrator   Executor: Gemini 4 Hydrogen
Branch: plan-0032 (created by the founder; AI models run no git)

## Goal
Implement the backend database schema, owner-issued portal invite/revoke endpoints, invite acceptance flow, and strictly `portal_user_id`-scoped `/api/portal/**` endpoints (view own charges/balance, view own document requests, upload and download own documents) per `D-128`, with full OpenAPI regeneration.

## Out of scope
- Frontend `/portal` pages and Owner portal-invite UI (deferred to `PLAN-0033`).
- Magic-link passwordless login or allowing `STAFF` to invite portal users.
- Allowing portal users to edit party fields, record payments, or access `/api/workspaces/**` admin routes (`403`).

## Inputs
- `AGENTS.md`, `docs/STATUS.md`, `docs/plans/decisions/PLAN-0032-decisions.md` (`D-128`)
- `backend/src/main/java/com/followwise/workspace/{AccessService.java,Permission.java,WorkspaceLifecycleService.java}`
- `backend/src/main/java/com/followwise/party/{PartyStore.java,PartyRecord.java}`
- `backend/src/main/java/com/followwise/document/{DocumentService.java,DocumentStore.java}`
- `backend/src/main/java/com/followwise/ledger/LedgerStore.java`
- `backend/src/main/java/com/followwise/identity/{AuthController.java,AuthService.java,SecurityConfig.java}`
- `backend/src/test/java/com/followwise/security/{EndpointSecurityMatrixTest.java,TenantScopeGuardTest.java,RlsLockdownTest.java}`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `backend/src/main/resources/db/migration/V17__portal_access.sql` | create | Add `portal_user_id` to `parties`; create `portal_invites` with `ENABLE ROW LEVEL SECURITY` |
| `backend/src/main/java/com/followwise/workspace/WorkspaceLifecycleService.java` | update | Delete `portal_invites` before `parties` in `deleteWorkspace` |
| `backend/src/test/java/com/followwise/TestDbHelper.java` | update | Delete `portal_invites` in `cleanDatabase` |
| `backend/src/main/java/com/followwise/party/{PartyRecord.java,PartyStore.java}` | update | Read/update `portal_user_id`; add `findPortalPartiesByUserId` / `findPortalPartyByIdAndUserId` |
| `backend/src/main/java/com/followwise/portal/*` | create | `PortalInviteStore`, `PortalService`, `PortalInviteController` (owner invite/revoke/status + `/api/auth/portal-invite` & `/api/auth/portal-accept`), `PortalController` (`/api/portal/**`), DTOs, `PortalExceptionHandler` |
| `backend/src/main/java/com/followwise/identity/SecurityConfig.java` | update | Permit `GET /api/auth/portal-invite` and `POST /api/auth/portal-accept` |
| `backend/src/test/java/com/followwise/security/{EndpointSecurityMatrixTest.java,TenantScopeGuardTest.java}` | update | Allowlist `/api/auth/portal-invite` & `/api/auth/portal-accept` (public token redemption) and `PortalInviteStore.java#portal_invites` (if token lookup is unauthenticated) |
| `backend/src/test/java/com/followwise/portal/{PortalInviteApiTest.java,PortalApiTest.java}` | create | Integration tests for invite/accept/revoke, cross-party isolation, and document upload/download |
| `docs/api/openapi.json`, `frontend/src/lib/api/schema.ts`, `README.md`, `docs/STATUS.md` | update | Regenerate OpenAPI + TS types, append `D-128`, update `STATUS.md` |

## Steps

### Slice 0: Flyway V17 migration + party linking & cleanup
1. Create `V17__portal_access.sql`:
   - `ALTER TABLE parties ADD COLUMN portal_user_id uuid NULL REFERENCES users(id) ON DELETE SET NULL;`
   - `CREATE INDEX idx_parties_portal_user ON parties (portal_user_id) WHERE portal_user_id IS NOT NULL;`
   - `CREATE TABLE portal_invites (...)` with `workspace_id`, `app_id`, `party_id`, `email`, `token_hash` (UNIQUE), `invited_by`, `expires_at`, `accepted_at`, `revoked_at`, `created_at`.
   - `ALTER TABLE public.portal_invites ENABLE ROW LEVEL SECURITY;` (mandatory per `D-123`).
2. Update `WorkspaceLifecycleService.deleteWorkspace` to `DELETE FROM portal_invites WHERE workspace_id = :wid` before deleting `parties`, and add `DELETE FROM portal_invites` to `TestDbHelper.cleanDatabase`.
3. Update `PartyRecord` and `PartyStore` to expose `portalUserId` and scoped lookup helpers (`findPortalPartiesByUserId`, `findPortalPartyByIdAndUserId`, `setPortalUserId`).
4. Run `cd backend; mvn test "-Dtest=RlsLockdownTest,WorkspaceExportAndDeleteTest"`.
`SLICE 0 DONE — feat(portal): add V17 portal_access migration, RLS, and Party portal_user_id`

### Slice 1: Owner portal invite/revoke + `/api/auth/portal-invite` & `/api/auth/portal-accept`
1. Create `PortalInviteStore`, `PortalInviteService` (or inside `PortalService`), and `PortalInviteController`:
   - `POST /api/workspaces/{wid}/apps/{aid}/parties/{pid}/portal-invite` (`MANAGE_APPS` / `OWNER` only; `403` `STAFF`/`PORTAL_USER`; `404` non-member/missing party; `409 app_archived` or `party_archived`): revokes any prior unused invite for that party, generates 32-byte random token, stores SHA-256 `token_hash` with 7-day expiry, queues email via `email_outbox` (`APP_BASE_URL + "/portal/accept?token=..."`), records `PORTAL_INVITED` in `audit_events`.
   - `GET /api/workspaces/{wid}/apps/{aid}/parties/{pid}/portal-status` (`VIEW_DATA` / `OWNER`/`STAFF`): returns `{linked: boolean, pendingInvite: boolean, invitedEmailMasked?: string}`.
   - `DELETE /api/workspaces/{wid}/apps/{aid}/parties/{pid}/portal-access` (`MANAGE_APPS` / `OWNER` only): clears `parties.portal_user_id`, revokes unused invites, records `PORTAL_REVOKED` in `audit_events`.
   - `GET /api/auth/portal-invite?token=...` (`permitAll`): validates unused, unexpired, unrevoked token and returns `{partyDisplayName, appName, emailMasked, existingAccount}`.
   - `POST /api/auth/portal-accept` (`permitAll`, covered by `BodySizeFilter` 4 KB `/api/auth/*` limit & `AuthRateLimiter`): validates token, terms acceptance (if creating new user), password policy (if creating new user), creates or links `User` (setting `email_verified_at` since email token redeemed), upserts `Membership` (`PORTAL_USER` if not already a member), sets `parties.portal_user_id`, marks `accepted_at`.
2. Update `SecurityConfig.java`, `EndpointSecurityMatrixTest.java` (`UNAUTHENTICATED_ALLOWLIST`), and `TenantScopeGuardTest.java` (only if token lookup needs allowlisting, with explicit reason).
3. Create `PortalInviteApiTest.java` with tests: `ownerCanInviteAndUserCanAcceptPortalInvite`, `staffCannotInviteOrRevokePortalAccess`, `expiredOrRevokedPortalInviteRejected`, `ownerCanRevokePortalAccess`.
4. Run `cd backend; mvn test "-Dtest=PortalInviteApiTest,EndpointSecurityMatrixTest,TenantScopeGuardTest"`.
`SLICE 1 DONE — feat(portal): add owner portal invite/revoke and token acceptance flow`

### Slice 2: Authenticated `/api/portal/**` endpoints + OpenAPI + docs
1. Create `PortalController` (`/api/portal/...`) and `PortalExceptionHandler` (fixed-text error responses, zero `getMessage()`):
   - `GET /api/portal/parties`: returns non-archived parties linked to `currentUser.id` (`partyId, workspaceId, appId, appName, partyType, displayName, currency`).
   - `GET /api/portal/parties/{partyId}/summary`: verifies `parties.portal_user_id == currentUser.id` (`404` otherwise), returns party's charges (`chargeId, label, amountCents, outstandingCents, dueDate, status`), ledger summary (`totalChargedCents, totalPaidCents, balanceCents`), and non-cancelled document requests (`requestId, label, status, dueDate, expiresOn, required, versions`).
   - `POST /api/portal/parties/{partyId}/documents/{requestId}/upload`: verifies `portal_user_id == currentUser.id` (`404` otherwise), checks app not archived (`409 app_archived`) and request status is `PENDING` or `REJECTED` (`409`), delegates raw-body upload (`X-Filename`, `Content-Type`, size/extension checks) to `DocumentService`.
   - `GET /api/portal/parties/{partyId}/documents/{requestId}/versions/{versionId}/download`: verifies `portal_user_id == currentUser.id` (`404` otherwise), streams non-purged document bytes.
2. Create `PortalApiTest.java` with tests: `portalUserSeesOnlyOwnPartiesChargesAndDocuments`, `portalUserCannotAccessOtherPartysSummaryOrDocuments`, `portalUserCanUploadAndDownloadOwnDocument`, `revokedPortalUserLosesPortalAccess`.
3. Regenerate `docs/api/openapi.json` (`mvn test -Dtest=OpenApiExportTest -Dopenapi.export=true`) and `frontend/src/lib/api/schema.ts` (`npm.cmd run api:types`).
4. Append `D-128` from `docs/plans/decisions/PLAN-0032-decisions.md` to `README.md` §14.1 verbatim, update `docs/STATUS.md` (`PLAN-0032` log line, `Next task: PLAN-0033: Tenant/Client Portal frontend`), and fill the Execution report below.
5. Run `bash scripts/verify.sh --names "ownerCanInviteAndUserCanAcceptPortalInvite staffCannotInviteOrRevokePortalAccess expiredOrRevokedPortalInviteRejected ownerCanRevokePortalAccess portalUserSeesOnlyOwnPartiesChargesAndDocuments portalUserCannotAccessOtherPartysSummaryOrDocuments portalUserCanUploadAndDownloadOwnDocument revokedPortalUserLosesPortalAccess"`.
`SLICE 2 DONE — feat(portal,docs): add scoped /api/portal endpoints, OpenAPI types, and D-128`

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "ownerCanInviteAndUserCanAcceptPortalInvite staffCannotInviteOrRevokePortalAccess expiredOrRevokedPortalInviteRejected ownerCanRevokePortalAccess portalUserSeesOnlyOwnPartiesChargesAndDocuments portalUserCannotAccessOtherPartysSummaryOrDocuments portalUserCanUploadAndDownloadOwnDocument revokedPortalUserLosesPortalAccess"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), all 8 test names `FOUND`, `OpenApiDriftTest` and `api:types` pass.

## Acceptance criteria
- [x] `V17__portal_access.sql` enables RLS on `portal_invites` and `RlsLockdownTest` passes.
- [x] Only `OWNER` can invite/revoke portal access; `PORTAL_USER` still receives `403` on all `/api/workspaces/**` endpoints.
- [x] Every `/api/portal/**` endpoint scopes strictly by `portal_user_id = currentUser.id` and returns `404` for any unlinked party.
- [x] `openapi.json` and `schema.ts` are in sync.

## Risks and assumptions
- If an existing user (e.g., an `OWNER` of another workspace) accepts a portal invite for a different workspace, their `Membership` in the target workspace is `PORTAL_USER` while their original workspace remains untouched.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Add `PLAN-0032` task log line, keep Phase 3 `IN PROGRESS`, set `Next task: PLAN-0033: Tenant/Client Portal frontend`.

---
## Execution report (executor fills)
- What was done:
  - **Slice 0 (`V17` & party linking)**: Created `V17__portal_access.sql` adding `parties.portal_user_id` (`ON DELETE SET NULL`), `idx_parties_portal_user`, and `portal_invites` with `ALTER TABLE public.portal_invites ENABLE ROW LEVEL SECURITY;`. Updated `WorkspaceLifecycleService.deleteWorkspaceRowsInTx` to delete `portal_invites` before `parties`, and updated `TestDbHelper.cleanDatabase`. Updated `PartyRecord` and `PartyStore` to read/set `portal_user_id`.
  - **Slice 1 (Portal invite/revoke & token acceptance)**: Created `PortalInviteStore`, `PortalService` (invite/status/revoke, `PORTAL_INVITED`/`PORTAL_REVOKED` audit events, SHA-256 token hashing, `email_outbox` queuing, `/api/auth/portal-invite`, `/api/auth/portal-accept` with `saveAndFlush` before JDBC party linking), `PortalInviteController`, `PortalDtos`, and `PortalExceptionHandler` (fixed-text, zero `getMessage()`). Updated `SecurityConfig.java` (`permitAll` on `GET /api/auth/portal-invite` and `POST /api/auth/portal-accept`), `EndpointSecurityMatrixTest.java`, and `TenantScopeGuardTest.java`. Created `PortalInviteApiTest.java`.
  - **Slice 2 (`/api/portal/**` & OpenAPI & docs)**: Added `uploadDocumentForPortal` and `getDocumentDownloadForPortal` in `DocumentService.java`, `PortalStore.java` (scoped strictly by `portal_user_id = :uid`), `PortalController.java` (`/api/portal/parties`, `/api/portal/parties/{partyId}/summary`, `/api/portal/parties/{partyId}/documents/{requestId}/upload`, `/api/portal/parties/{partyId}/documents/{requestId}/versions/{versionId}/download`), and `PortalApiTest.java`. Regenerated `docs/api/openapi.json` and `frontend/src/lib/api/schema.ts`, appended `D-128` verbatim to `README.md` §14.1, and updated `docs/STATUS.md`.
- Files changed (grouped by slice):
  - Slice 0: `backend/src/main/resources/db/migration/V17__portal_access.sql`, `backend/src/main/java/com/followwise/workspace/WorkspaceLifecycleService.java`, `backend/src/test/java/com/followwise/TestDbHelper.java`, `backend/src/main/java/com/followwise/party/{PartyRecord,PartyStore}.java`
  - Slice 1: `backend/src/main/java/com/followwise/portal/{PortalBadRequestException,PortalConflictException,PortalNotFoundException,PortalExceptionHandler,PortalDtos,PortalInviteStore,PortalService,PortalInviteController}.java`, `backend/src/main/java/com/followwise/security/SecurityConfig.java`, `backend/src/test/java/com/followwise/security/{EndpointSecurityMatrixTest,TenantScopeGuardTest}.java`, `backend/src/test/java/com/followwise/portal/PortalInviteApiTest.java`
  - Slice 2: `backend/src/main/java/com/followwise/document/DocumentService.java`, `backend/src/main/java/com/followwise/portal/{PortalStore,PortalController}.java`, `backend/src/test/java/com/followwise/portal/PortalApiTest.java`, `docs/api/openapi.json`, `frontend/src/lib/api/schema.ts`, `README.md`, `docs/STATUS.md`, `docs/plans/PLAN-0032-portal-backend.md`
- Commands run and results (no git commands):
  - `cd backend; mvn test "-Dtest=OpenApiExportTest" "-Dopenapi.export=true"` -> exited 0 (`Tests run: 1, Failures: 0, Errors: 0, Skipped: 0`, `BUILD SUCCESS`)
  - `cd backend; mvn test "-Dtest=PortalInviteApiTest,PortalApiTest"` -> exited 0 (`Tests run: 8, Failures: 0, Errors: 0, Skipped: 0`, `BUILD SUCCESS`)
  - `cd frontend; npm.cmd run api:types` -> exited 0 (`../docs/api/openapi.json -> src/lib/api/schema.ts [285.9ms]`)
  - `& "C:\Program Files\Git\bin\bash.exe" scripts/verify.sh --names "ownerCanInviteAndUserCanAcceptPortalInvite staffCannotInviteOrRevokePortalAccess expiredOrRevokedPortalInviteRejected ownerCanRevokePortalAccess portalUserSeesOnlyOwnPartiesChargesAndDocuments portalUserCannotAccessOtherPartysSummaryOrDocuments portalUserCanUploadAndDownloadOwnDocument revokedPortalUserLosesPortalAccess"` -> exited 0:
    - Static checks: all PASS (`branch: plan-0032`, `PASS AGENTS.md unchanged`, `PASS no @Transactional in controllers`, `PASS no exception text copied outside parsers/logs`, `PASS migrations contiguous`, `PASS decision log contiguous`, `PASS no duplicate decision IDs`, `PASS STATUS has Next task`)
    - Required test names: all 8 `FOUND`
    - Backend tests: `Tests run: 430, Failures: 0, Errors: 0, Skipped: 0`, `PASS backend suite green`
    - Frontend: `PASS lint`, `PASS typecheck`, `Tests 129 passed (129)`, `PASS frontend tests`, `PASS build`, `WARN schema.ts differs from generated (commit it or regenerate)` (uncommitted `schema.ts` change on branch)
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan: Placed `portal_user_id`-scoped `parties` lookup in `PortalStore.java` (instead of `PartyStore.java`) so `PartyStore.java` stays 100% `workspace_id`-scoped in `TenantScopeGuardTest`, and allowlisted `PortalStore.java#parties`, `PortalStore.java#apps`, and `PortalInviteStore.java#portal_invites` with one-line reasons.
- Follow-ups or new risks: `PLAN-0033` will build the frontend `/portal` pages and Owner portal-invite UI against these endpoints.
