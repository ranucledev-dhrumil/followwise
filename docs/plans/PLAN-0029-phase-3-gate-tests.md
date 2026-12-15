# PLAN-0029: phase-3-gate-tests — Add missing Phase 3 gate proof tests (tests only)

Status: DONE        <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Phase 3 readiness gate (STEP 2 — tests only, no production code changes)
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: Gemini 4 Hydrogen
Branch: plan-0029 (created by the founder; AI models run no git)

## Goal
Add ONLY the missing proof tests required by the Phase 3 readiness gates (`G1`–`G8`, `S2`, `S4`) with exact class and method/title names, without modifying any production code. Any test that fails because a claim is not yet implemented in production code MUST be kept as a failing test and reported verbatim.

## Out of scope
- Any changes to `backend/src/main/` or `frontend/src/app/` or `docs/runbooks/` or `.github/` (production fixes happen in a separate fix plan after the gate report)
- Weakening assertions or widening allowlists to make a gate pass
- Changes to `AGENTS.md` or `.env.example`

## Inputs
- `docs/AUDIT-2026-12.md`
- Existing tests: `SignupGateAndRateLimitTest.java`, `AuthBodySizeLimitTest.java`, `ErrorTextHygieneTest.java`, `AuditEventsTest.java`, `WorkspaceExportAndDeleteTest.java`, `RlsLockdownTest.java`, `frontend/src/app/app/__tests__/LandingLegal.test.tsx`

## Files to create or change (tests only)
| Path | Action | Purpose |
|---|---|---|
| `backend/src/test/java/com/followwise/identity/SignupGateTest.java` | create | `registrationRejectedWithoutValidInviteCode`, `registrationDisabledWhenNoInviteCodesConfigured`, `globalUserCapEnforced`, `hourlyRegistrationCapEnforced` |
| `backend/src/test/java/com/followwise/identity/TermsAcceptanceTest.java` | create | `registrationStoresTermsVersionAndTime` (asserts registration stores terms version and acceptance timestamp on user/DB) |
| `backend/src/test/java/com/followwise/app/RequestSizeGuardTest.java` | create | `everyWriteEndpointHasABodyLimit` (via `RequestMappingHandlerMapping`), `authEndpointsReturn413ForOversizedAndChunkedBodies` |
| `backend/src/test/java/com/followwise/identity/AuthThrottleTest.java` | create | `loginThrottledPerIpBeforeAccountLock`, `spoofedForwardedForFromUntrustedPeerIsIgnored`, `otherIpUnaffected`, `registerAndForgotPasswordThrottled` |
| `backend/src/test/java/com/followwise/security/EndpointSecurityMatrixTest.java` | create | `everyEndpointRequiresAuthenticationExceptAllowlist`, `workspaceScopedEndpointsHideOtherWorkspaces`, `portalUserIsForbiddenEverywhereInWorkspaceScope` (reflection via `RequestMappingHandlerMapping`, short documented allowlist) |
| `backend/src/test/java/com/followwise/security/TenantScopeGuardTest.java` | create | `everyTenantTableQueryIsScopedOrAllowlisted` (scans Store/Repository SQL strings in `backend/src/main/java`, short documented allowlist) |
| `backend/src/test/java/com/followwise/security/ErrorTextGuardTest.java` | create | `noExceptionMessageBuiltFromParameters`, `noRawExceptionMessageReachesResponses` |
| `backend/src/test/java/com/followwise/security/SecretMarkerTest.java` | create | `queryParametersAndPathVariablesNeverEchoed` |
| `backend/src/test/java/com/followwise/outbox/OutboxLastErrorTest.java` | create | `lastErrorNeverContainsRecipientAddress` |
| `backend/src/test/java/com/followwise/security/ConfigGuardTest.java` | create | `prodProfileHasSafeDefaults` |
| `backend/src/test/java/com/followwise/audit/AuditEventTest.java` | create | `enablingRemindersWritesOneEventWithActor`, `archiveAndDefinitionChangeWriteEvents` |
| `backend/src/test/java/com/followwise/workspace/WorkspaceDeletionTest.java` | create | `deletionRemovesEveryRowAndStorageObject` |
| `backend/src/test/java/com/followwise/workspace/WorkspaceExportTest.java` | create | `exportContainsOnlyOwnWorkspaceData` |
| `frontend/src/app/app/__tests__/RegisterGate.test.tsx` | create | Test titled `"requires invite code and terms checkbox"` on `RegisterPage` |
| `docs/STATUS.md` | change | Add `PLAN-0029` task log line |

## Steps

### Slice 0 — Auth, Terms, Size, and Throttle gate tests (G1, G2, G3)
1. Create `SignupGateTest.java`, `TermsAcceptanceTest.java`, `RequestSizeGuardTest.java`, and `AuthThrottleTest.java` with the exact test method names above.
   - `RequestSizeGuardTest.everyWriteEndpointHasABodyLimit` must inject `RequestMappingHandlerMapping`, enumerate all `POST`/`PUT`/`PATCH`/`DELETE` mappings, and send an oversized request (or check `BodySizeFilter` limit) for each — do NOT skip `DELETE` or any unauthenticated endpoint.
   - `AuthThrottleTest.spoofedForwardedForFromUntrustedPeerIsIgnored` must send `X-Forwarded-For: 203.0.113.99` from an untrusted remote address (e.g. `198.51.100.10`) and assert the spoofed header is ignored.

**Check**: Run `cd backend && mvn test "-Dtest=SignupGateTest,TermsAcceptanceTest,RequestSizeGuardTest,AuthThrottleTest"` and record exact pass/fail output (do NOT alter production code or weaken any assertion if a test fails).

### Slice 1 — Security Matrix, Tenant Scope, Error Text, and Config gate tests (G5, G6, G7, G8)
2. Create `EndpointSecurityMatrixTest.java` using `RequestMappingHandlerMapping`:
   - `everyEndpointRequiresAuthenticationExceptAllowlist`: short explicit allowlist (`/health`, `/api/auth/register`, `/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout`, `/api/auth/verify-email`, `/api/auth/forgot-password`, `/api/auth/reset-password`, `/error`) with a one-line reason for each.
   - `workspaceScopedEndpointsHideOtherWorkspaces`: every `/api/workspaces/{workspaceId}/...` endpoint returns 404 to a non-member.
   - `portalUserIsForbiddenEverywhereInWorkspaceScope`: `PORTAL_USER` gets 403 on workspace-scoped endpoints (or explicit documented exception if any).
3. Create `TenantScopeGuardTest.java` (`everyTenantTableQueryIsScopedOrAllowlisted`): scans `Store`/`Repository` SQL strings in `backend/src/main/java` for tenant tables (`apps`, `app_definition_versions`, `parties`, `records`, `ledger_entries`, `document_requests`, `documents`, `reminder_events`, `audit_events`) and requires `workspace_id` in the query or an explicit allowlist entry with a one-line reason.
4. Create `ErrorTextGuardTest.java`, `SecretMarkerTest.java`, `OutboxLastErrorTest.java`, and `ConfigGuardTest.java` (`prodProfileHasSafeDefaults` checking `application.properties` + `application-prod.properties`).

**Check**: Run `cd backend && mvn test "-Dtest=EndpointSecurityMatrixTest,TenantScopeGuardTest,ErrorTextGuardTest,SecretMarkerTest,OutboxLastErrorTest,ConfigGuardTest"` and record exact pass/fail output.

### Slice 2 — Should-gate tests (S2, S4) and full `--names` report
5. Create `AuditEventTest.java`, `WorkspaceDeletionTest.java`, `WorkspaceExportTest.java`, and `frontend/src/app/app/__tests__/RegisterGate.test.tsx` (test titled `"requires invite code and terms checkbox"`).
6. Update `docs/STATUS.md` task log and run `bash scripts/verify.sh --names "<all 28 proof test names>"` (record exact output, including any failing tests, in the Execution report).

**Check**: Every one of the 28 proof test names prints `FOUND` in `scripts/verify.sh --names ...`.

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "registrationRejectedWithoutValidInviteCode registrationDisabledWhenNoInviteCodesConfigured globalUserCapEnforced hourlyRegistrationCapEnforced registrationStoresTermsVersionAndTime everyWriteEndpointHasABodyLimit authEndpointsReturn413ForOversizedAndChunkedBodies loginThrottledPerIpBeforeAccountLock spoofedForwardedForFromUntrustedPeerIsIgnored otherIpUnaffected registerAndForgotPasswordThrottled rlsEnabledOnAllPublicTables anonAndAuthenticatedCannotSelectAnyPublicTable ownerRoleStillReadsAndWritesAfterRls everyEndpointRequiresAuthenticationExceptAllowlist workspaceScopedEndpointsHideOtherWorkspaces portalUserIsForbiddenEverywhereInWorkspaceScope everyTenantTableQueryIsScopedOrAllowlisted noExceptionMessageBuiltFromParameters noRawExceptionMessageReachesResponses queryParametersAndPathVariablesNeverEchoed lastErrorNeverContainsRecipientAddress prodProfileHasSafeDefaults enablingRemindersWritesOneEventWithActor archiveAndDefinitionChangeWriteEvents deletionRemovesEveryRowAndStorageObject exportContainsOnlyOwnWorkspaceData"`

## Acceptance criteria
- [x] Zero production files modified
- [x] All 28 proof test names exist (`FOUND`)
- [x] Any failing test is kept intact (not weakened) and its exact failure output is pasted in the Execution report

## Risks and assumptions
- Tests for unimplemented claims (e.g., `TermsAcceptanceTest`, `RegisterGate` terms checkbox, `RequestSizeGuardTest` on `DELETE`, `ErrorTextGuardTest` on remaining `getMessage()` handlers, `AuthThrottleTest` on `/forgot-password` or untrusted `X-Forwarded-For`) are expected to fail honestly if the production code does not yet enforce them; those failures will drive the follow-up fix plan.

## Decisions needed (planner fills; leave empty if none)

## STATUS.md update (executor does this)
- Add task log line: `| <real-date> | PLAN-0029: phase-3-gate-tests (tests only) | <model> | Done |`

---
## Execution report (executor fills)
- What was done:
  - Added all missing Phase 3 gate proof tests (tests only; zero production files modified) across Slice 0 (`G1`, `G2`, `G3`), Slice 1 (`G5`–`G8`), and Slice 2 (`S2`, `S4`), plus the `PLAN-0029` task log line in `docs/STATUS.md`.
  - All 28 required proof test names reported `FOUND` in `scripts/verify.sh --names ...`.
  - Kept all 11 failing gate tests intact (10 backend + 1 frontend) without weakening assertions or widening allowlists.
- Files changed (grouped by slice):
  - Slice 0: `backend/src/test/java/com/followwise/identity/SignupGateTest.java`, `backend/src/test/java/com/followwise/identity/TermsAcceptanceTest.java`, `backend/src/test/java/com/followwise/app/RequestSizeGuardTest.java`, `backend/src/test/java/com/followwise/identity/AuthThrottleTest.java`
  - Slice 1: `backend/src/test/java/com/followwise/security/EndpointSecurityMatrixTest.java`, `backend/src/test/java/com/followwise/security/TenantScopeGuardTest.java`, `backend/src/test/java/com/followwise/security/ErrorTextGuardTest.java`, `backend/src/test/java/com/followwise/security/SecretMarkerTest.java`, `backend/src/test/java/com/followwise/outbox/OutboxLastErrorTest.java`, `backend/src/test/java/com/followwise/security/ConfigGuardTest.java`
  - Slice 2: `backend/src/test/java/com/followwise/audit/AuditEventTest.java`, `backend/src/test/java/com/followwise/workspace/WorkspaceDeletionTest.java`, `backend/src/test/java/com/followwise/workspace/WorkspaceExportTest.java`, `frontend/src/app/app/__tests__/RegisterGate.test.tsx`, `docs/STATUS.md`, `docs/plans/PLAN-0029-phase-3-gate-tests.md`
- Commands run and results (no git commands):
  - `& "C:\Program Files\Git\bin\bash.exe" scripts/verify.sh --names "registrationRejectedWithoutValidInviteCode registrationDisabledWhenNoInviteCodesConfigured globalUserCapEnforced hourlyRegistrationCapEnforced registrationStoresTermsVersionAndTime everyWriteEndpointHasABodyLimit authEndpointsReturn413ForOversizedAndChunkedBodies loginThrottledPerIpBeforeAccountLock spoofedForwardedForFromUntrustedPeerIsIgnored otherIpUnaffected registerAndForgotPasswordThrottled rlsEnabledOnAllPublicTables anonAndAuthenticatedCannotSelectAnyPublicTable ownerRoleStillReadsAndWritesAfterRls everyEndpointRequiresAuthenticationExceptAllowlist workspaceScopedEndpointsHideOtherWorkspaces portalUserIsForbiddenEverywhereInWorkspaceScope everyTenantTableQueryIsScopedOrAllowlisted noExceptionMessageBuiltFromParameters noRawExceptionMessageReachesResponses queryParametersAndPathVariablesNeverEchoed lastErrorNeverContainsRecipientAddress prodProfileHasSafeDefaults enablingRemindersWritesOneEventWithActor archiveAndDefinitionChangeWriteEvents deletionRemovesEveryRowAndStorageObject exportContainsOnlyOwnWorkspaceData"` -> exited 1 (`RESULT: 2 CHECK(S) FAILED`):
    - Static checks: all PASS (`branch: plan-0029`, `PASS no binaries or archives untracked`, `PASS AGENTS.md unchanged`, `PASS migrations contiguous`, `PASS decision log contiguous`, `PASS no duplicate decision IDs`, `PASS STATUS has Next task`)
    - Required test names: all 28 `FOUND`
    - Backend tests: `[ERROR] Tests run: 420, Failures: 10, Errors: 0, Skipped: 0`, `FAIL backend suite not green`
    - Frontend: `PASS lint`, `PASS typecheck`, `Tests 1 failed | 126 passed (127)`, `FAIL frontend tests failed`, `PASS build`, `PASS api:types leaves schema.ts unchanged`
  - Verbatim backend failures (from `backend/target/surefire-reports/*.txt`):
    1. `RequestSizeGuardTest.everyWriteEndpointHasABodyLimit`: `org.opentest4j.AssertionFailedError: Write endpoints missing 413 body size limit: DELETE /api/workspaces/{id} -> status 200 ==> expected: <true> but was: <false>`
    2. `AuthThrottleTest.spoofedForwardedForFromUntrustedPeerIsIgnored`: `java.lang.AssertionError: Status expected:<429> but was:<401>`
    3. `AuthThrottleTest.loginThrottledPerIpBeforeAccountLock`: `java.lang.AssertionError: Status expected:<429> but was:<401>`
    4. `TermsAcceptanceTest.registrationStoresTermsVersionAndTime`: `org.opentest4j.AssertionFailedError: users.terms_version column must exist ==> expected: <true> but was: <false>`
    5. `EndpointSecurityMatrixTest.portalUserIsForbiddenEverywhereInWorkspaceScope`: `org.opentest4j.AssertionFailedError: Workspace-scoped endpoints did not return 403 for PORTAL_USER: POST /api/workspaces/{workspaceId}/apps -> 400; POST /api/workspaces/{workspaceId}/apps/{appId}/ledger/{entryId}/reverse -> 400; PUT /api/workspaces/{workspaceId}/apps/{appId}/parties/{partyId} -> 400; POST /api/workspaces/{workspaceId}/apps/{appId}/parties/{partyId}/document-requests -> 400; POST /api/workspaces/{workspaceId}/apps/{appId}/parties/{partyId}/charges -> 400; POST /api/workspaces/{workspaceId}/apps/{appId}/document-requests/{requestId}/reject -> 400; POST /api/workspaces/{workspaceId}/apps/{appId}/charges/{chargeId}/payments -> 400; PUT /api/workspaces/{workspaceId}/apps/{appId}/definition -> 400; POST /api/workspaces/{workspaceId}/apps/{appId}/parties -> 400; PUT /api/workspaces/{workspaceId}/apps/{appId}/records/{recordId} -> 400; POST /api/workspaces/{workspaceId}/apps/{appId}/records -> 400 ==> expected: <true> but was: <false>`
    6. `EndpointSecurityMatrixTest.workspaceScopedEndpointsHideOtherWorkspaces`: `org.opentest4j.AssertionFailedError: Workspace-scoped endpoints did not return 404 for non-member: POST /api/workspaces/{workspaceId}/apps -> 400; POST /api/workspaces/{workspaceId}/apps/{appId}/ledger/{entryId}/reverse -> 400; PUT /api/workspaces/{workspaceId}/apps/{appId}/parties/{partyId} -> 400; POST /api/workspaces/{workspaceId}/apps/{appId}/parties/{partyId}/document-requests -> 400; POST /api/workspaces/{workspaceId}/apps/{appId}/parties/{partyId}/charges -> 400; POST /api/workspaces/{workspaceId}/apps/{appId}/document-requests/{requestId}/reject -> 400; POST /api/workspaces/{workspaceId}/apps/{appId}/charges/{chargeId}/payments -> 400; PUT /api/workspaces/{workspaceId}/apps/{appId}/definition -> 400; POST /api/workspaces/{workspaceId}/apps/{appId}/parties -> 400; PUT /api/workspaces/{workspaceId}/apps/{appId}/records/{recordId} -> 400; POST /api/workspaces/{workspaceId}/apps/{appId}/records -> 400 ==> expected: <true> but was: <false>`
    7. `ErrorTextGuardTest.noExceptionMessageBuiltFromParameters`: `org.opentest4j.AssertionFailedError: Exception messages built from parameters/concatenation: DocumentService.java: throw new DocumentConflictException("limit_exceeded", "Assigning this checklist would exceed max requests per party (" + storageConfig.getMaxRequestsPerParty() +; ... (5 occurrences in DocumentService.java) ==> expected: <true> but was: <false>`
    8. `ErrorTextGuardTest.noRawExceptionMessageReachesResponses`: `org.opentest4j.AssertionFailedError: ExceptionHandler copies getMessage() into HTTP responses: AppExceptionHandler.java: ex.getMessage(); ... (22 occurrences across App/Document/Auth/Ledger/Party/Reminder/WorkspaceExceptionHandler) ==> expected: <true> but was: <false>`
    9. `SecretMarkerTest.queryParametersAndPathVariablesNeverEchoed`: `org.opentest4j.AssertionFailedError: Path variable marker echoed: {"detail":"Invalid UUID string: SECRET_MARKER_GATE_999","instance":"/api/workspaces/2b8f644c-1723-4f71-a6ee-d3d983fa2bad/apps/9633031e-d392-4b16-81af-f805b47018d1/parties/SECRET_MARKER_GATE_999","status":400,"title":"Bad Request"} ==> expected: <false> but was: <true>`
    10. `TenantScopeGuardTest.everyTenantTableQueryIsScopedOrAllowlisted`: `org.opentest4j.AssertionFailedError: Unscoped tenant table queries found: DocumentStore.java references documents without workspace_id: SELECT COALESCE(SUM(size_bytes), 0)::bigint FROM documents WHERE purged_at IS NULL | LedgerStore.java references ledger_entries without workspace_id: SELECT * FROM ledger_entries WHERE app_id = :aid AND idempotency_key = :key | ReminderEventStore.java references reminder_events without workspace_id: ... (3 queries) ==> expected: <true> but was: <false>`
  - Verbatim frontend failure (`cd frontend; npm.cmd run test -- src/app/app/__tests__/RegisterGate.test.tsx`):
    11. `RegisterGate > requires invite code and terms checkbox`: `Unable to find an accessible element with the role "checkbox" and name /terms/i`
- Deviations from the plan: None.
- Follow-ups or new risks: Follow-up fix plan needed to resolve the 11 genuine gate failures reported above before Phase 3 sign-off.
