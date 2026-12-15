# PLAN-0030: Fix all Phase 3 gate gaps (G1, G2, G3, G5, G6, G7, G9, S1, S3, S4)

Status: APPROVED        <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Phase 3 readiness — close all NOT MET gates from PHASE3-GATE.md
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: (model that executed)
Branch: plan-0030 (created by the founder from main after merging plan-0029)

## Goal
Fix every `NOT MET` gate identified by `PLAN-0029` so `bash scripts/verify.sh --names "<all 28 proof tests>"` exits 0 (`RESULT: ALL CHECKS PASSED`) with zero weakened assertions.

## Out of scope
- Live production probes & Brevo custom domain (`S5`) — founder runs after deploy
- Error monitoring (`S6`) — separate Phase 3 ops task
- Changes to `AGENTS.md` or `.env.example`

## Inputs
- `docs/evidence/PHASE3-GATE.md`
- `docs/plans/PLAN-0029-phase-3-gate-tests.md` (Execution report failure list)
- `backend/src/main/java/com/followwise/identity/{User,RegisterRequest,AuthService,AuthExceptionHandler}.java`
- `backend/src/main/java/com/followwise/app/{BodySizeFilter,AppController,AppExceptionHandler}.java`
- `backend/src/main/java/com/followwise/party/{PartyController,RecordController,PartyExceptionHandler}.java`
- `backend/src/main/java/com/followwise/ledger/{LedgerController,LedgerStore,LedgerService,LedgerExceptionHandler}.java`
- `backend/src/main/java/com/followwise/document/{DocumentController,DocumentService,DocumentStore,DocumentExceptionHandler}.java`
- `backend/src/main/java/com/followwise/reminder/{ReminderEventStore,ReminderExceptionHandler}.java`
- `backend/src/main/java/com/followwise/workspace/WorkspaceExceptionHandler.java`
- `frontend/src/app/(auth)/register/page.tsx`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `backend/src/main/resources/db/migration/V16__terms_acceptance.sql` | create | Add `terms_version text NULL, terms_accepted_at timestamptz NULL` to `users` |
| `backend/src/main/java/com/followwise/identity/{User,RegisterRequest,AuthService}.java` | change | Store `termsVersion` & `termsAcceptedAt` on register; throw `AuthRateLimitException` (429) on login throttle (`G1`, `G3`) |
| `backend/src/main/java/com/followwise/app/BodySizeFilter.java` | change | Include `DELETE` in `isMutating` (`G2`) |
| `backend/src/main/java/com/followwise/{app/AppController,party/PartyController,party/RecordController,ledger/LedgerController,document/DocumentController}.java` | change | Check `accessService.requirePermission(workspaceId, userId, ...)` BEFORE parsing raw JSON body (`G5`) |
| `backend/src/main/java/com/followwise/{ledger/LedgerStore,ledger/LedgerService,reminder/ReminderEventStore,reminder/ReminderEngineService}.java` | change | Scope `LedgerStore` idempotency lookup and `ReminderEventStore` queries by `workspace_id` (`G6`) |
| `backend/src/test/java/com/followwise/security/TenantScopeGuardTest.java` | change | Add explicit allowlist entry for `DocumentStore.java#documents` (`D-99` global storage cap across all apps) |
| `backend/src/main/java/com/followwise/document/DocumentService.java` | change | Replace the 5 `+` concatenated exception messages with fixed text (`G7`) |
| `backend/src/main/java/com/followwise/security/GlobalParameterExceptionHandler.java` | create | `@RestControllerAdvice` catching `MethodArgumentTypeMismatchException` / UUID parse errors with fixed text `"Invalid request parameter"` (`G7`) |
| `backend/src/main/java/com/followwise/{app/AppExceptionHandler,document/DocumentExceptionHandler,identity/AuthExceptionHandler,ledger/LedgerExceptionHandler,party/PartyExceptionHandler,reminder/ReminderExceptionHandler,workspace/WorkspaceExceptionHandler}.java` | change | Return fixed-text messages per exception type instead of calling `ex.getMessage()` (`G7`) |
| `frontend/src/app/(auth)/register/page.tsx` | change | Add required Terms & Privacy checkbox (`"I agree to the Terms of Service and Privacy Policy"`) and send `termsAccepted: true, termsVersion: "2026-12"` (`G1`, `S4`) |
| `docs/runbooks/INCIDENT.md` | create | Incident kill-switch & secret-rotation runbook (`G9`) |
| `.github/dependabot.yml` | create | Weekly Dependabot config for `maven`, `npm`, `github-actions` (`S1`) |
| `docs/runbooks/BACKUP.md` | create | Canonical backup & restore runbook (copy/consolidate from `backup-and-restore.md` with restore-test log section, `S3`) |
| `docs/api/openapi.json` & `frontend/src/lib/api/schema.ts` | regenerate | Update for `RegisterRequest` fields |
| `docs/STATUS.md` | change | Update task log & `Next task: Phase 3 live probes and deploy` |

## Steps

### Slice 0 — Backend G1, G2, G3, G5, G6 fixes
1. Create `V16__terms_acceptance.sql` (`ALTER TABLE users ADD COLUMN terms_version text NULL, ADD COLUMN terms_accepted_at timestamptz NULL;`). Update `User.java`, `RegisterRequest.java` (add optional `Boolean termsAccepted, String termsVersion` keeping 3-arg and 4-arg constructors), and `AuthService.java` (set `termsVersion` default `"2026-12"` and `termsAcceptedAt = now`, reject if `Boolean.FALSE.equals(termsAccepted)`; throw `AuthRateLimitException` 429 when `isLoginThrottled`).
2. In `BodySizeFilter.java` line 75, add `|| method.equalsIgnoreCase("DELETE")` to `isMutating`.
3. In `AppController`, `PartyController`, `RecordController`, `LedgerController`, and `DocumentController`, call `accessService.requirePermission(workspaceId, userId, <appropriate Permission>)` BEFORE `*PayloadParser.parse*(rawBody)` on the 11 endpoints flagged by `EndpointSecurityMatrixTest`.
4. Add `AND workspace_id = :wid` to `LedgerStore` idempotency query and the 3 `ReminderEventStore` queries; add `"DocumentStore.java#documents"` (`"Global storage cap across all apps per D-99"`) to `TenantScopeGuardTest.ALLOWLIST`.

**Check**: `cd backend && mvn test "-Dtest=SignupGateTest,TermsAcceptanceTest,RequestSizeGuardTest,AuthThrottleTest,EndpointSecurityMatrixTest,TenantScopeGuardTest"` passes 100%.

### Slice 1 — Backend G7 fixed-text error hygiene
5. In `DocumentService.java`, replace the 5 `+`-concatenated exception messages with fixed-text messages.
6. Create `GlobalParameterExceptionHandler.java` (`@RestControllerAdvice`, `@Order(Ordered.HIGHEST_PRECEDENCE)`) returning `400 Bad Request` with fixed detail `"Invalid request parameter"` on `MethodArgumentTypeMismatchException`.
7. In all 7 `*ExceptionHandler` classes, replace `ex.getMessage()` with fixed-text messages (or a static `switch`/`Map` keyed by exception class / `type` — zero `ex.getMessage()` calls!).

**Check**: `cd backend && mvn test "-Dtest=ErrorTextGuardTest,SecretMarkerTest,OutboxLastErrorTest"` passes 100%.

### Slice 2 — Frontend S4, Runbooks (G9, S3), Dependabot (S1), OpenAPI, and Verify
8. In `frontend/src/app/(auth)/register/page.tsx`, add a required Terms checkbox (`aria-label` / `<label>` containing `"Terms"` and linking to `/terms` & `/privacy`) and include `termsAccepted: true, termsVersion: "2026-12"` in `POST /api/auth/register`.
9. Create `docs/runbooks/INCIDENT.md` (close sign-ups, disable reminders globally/per-app, Render rollback, rotate `JWT_SECRET`/`SUPABASE_SERVICE_KEY`/`MAIL_PASSWORD`, restore `pg_dump`, support contact), `docs/runbooks/BACKUP.md` (`pg_dump`, `pg_restore`, schedule, restore-test log), and `.github/dependabot.yml` (`maven`, `npm`, `github-actions`).
10. Regenerate `docs/api/openapi.json` and `frontend/src/lib/api/schema.ts`, update `docs/STATUS.md`, and run `bash scripts/verify.sh --names "<all 28 proof tests>"`.

**Check**: `bash scripts/verify.sh --names "<all 28 proof tests>"` exits 0 (`RESULT: ALL CHECKS PASSED`).

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "registrationRejectedWithoutValidInviteCode registrationDisabledWhenNoInviteCodesConfigured globalUserCapEnforced hourlyRegistrationCapEnforced registrationStoresTermsVersionAndTime everyWriteEndpointHasABodyLimit authEndpointsReturn413ForOversizedAndChunkedBodies loginThrottledPerIpBeforeAccountLock spoofedForwardedForFromUntrustedPeerIsIgnored otherIpUnaffected registerAndForgotPasswordThrottled rlsEnabledOnAllPublicTables anonAndAuthenticatedCannotSelectAnyPublicTable ownerRoleStillReadsAndWritesAfterRls everyEndpointRequiresAuthenticationExceptAllowlist workspaceScopedEndpointsHideOtherWorkspaces portalUserIsForbiddenEverywhereInWorkspaceScope everyTenantTableQueryIsScopedOrAllowlisted noExceptionMessageBuiltFromParameters noRawExceptionMessageReachesResponses queryParametersAndPathVariablesNeverEchoed lastErrorNeverContainsRecipientAddress prodProfileHasSafeDefaults enablingRemindersWritesOneEventWithActor archiveAndDefinitionChangeWriteEvents deletionRemovesEveryRowAndStorageObject exportContainsOnlyOwnWorkspaceData"` exits 0 (`RESULT: ALL CHECKS PASSED`)

## Acceptance criteria
- [ ] All 28 proof tests exist (`FOUND`) and pass
- [ ] `WARN ... getMessage() uses to review` is 0 or parser-only
- [ ] `INCIDENT.md`, `BACKUP.md`, and `.github/dependabot.yml` exist
- [ ] `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

## Risks and assumptions
- Existing tests that assert specific `400` or `409` detail text may need alignment if they checked dynamic strings; keep assertions strict and fixed-text.

## Decisions needed (planner fills; leave empty if none)

## STATUS.md update (executor does this)
- Set `Next task` to `Phase 3: live probes, restore test, and deploy`
- Add task log line: `| <real-date> | PLAN-0030: fix all Phase 3 gate gaps (G1-G3, G5-G7, G9, S1, S3, S4) | <model> | Done |`

---
## Execution report (executor fills)
- What was done:
- Files changed (grouped by slice):
- Commands run and results (no git commands):
- Deviations from the plan:
- Follow-ups or new risks:
