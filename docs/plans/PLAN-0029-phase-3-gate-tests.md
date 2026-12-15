# PLAN-0029: phase-3-gate-tests — Add missing Phase 3 gate proof tests (tests only)

Status: APPROVED        <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Phase 3 readiness gate (STEP 2 — tests only, no production code changes)
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: (model that executed)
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
- [ ] Zero production files modified
- [ ] All 28 proof test names exist (`FOUND`)
- [ ] Any failing test is kept intact (not weakened) and its exact failure output is pasted in the Execution report

## Risks and assumptions
- Tests for unimplemented claims (e.g., `TermsAcceptanceTest`, `RegisterGate` terms checkbox, `RequestSizeGuardTest` on `DELETE`, `ErrorTextGuardTest` on remaining `getMessage()` handlers, `AuthThrottleTest` on `/forgot-password` or untrusted `X-Forwarded-For`) are expected to fail honestly if the production code does not yet enforce them; those failures will drive the follow-up fix plan.

## Decisions needed (planner fills; leave empty if none)

## STATUS.md update (executor does this)
- Add task log line: `| <real-date> | PLAN-0029: phase-3-gate-tests (tests only) | <model> | Done |`

---
## Execution report (executor fills)
- What was done:
- Files changed (grouped by slice):
- Commands run and results (no git commands, include any failing test output verbatim):
- Deviations from the plan:
- Follow-ups or new risks:
