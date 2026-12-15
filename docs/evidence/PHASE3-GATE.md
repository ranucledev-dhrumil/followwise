# Phase 3 Readiness Gate Evidence Pack (`plan-0029` / `v0.3.0+`)

## Part 1 — Reviewer Summary (<= 80 lines)

| Gate | Status | Proof (test names, file:line) |
|---|---|---|
| G1 Closed sign-up | NOT MET | `SignupGateTest` (4/4 pass); `TermsAcceptanceTest.registrationStoresTermsVersionAndTime` FAILED (`users.terms_version` missing). `AuthService.java:98-104,227-243` |
| G2 Request size | NOT MET | `authEndpointsReturn413ForOversizedAndChunkedBodies` PASS; `everyWriteEndpointHasABodyLimit` FAILED (`DELETE /api/workspaces/{id} -> 200`). `BodySizeFilter.java:29-30,75-100` |
| G3 Throttling | NOT MET | `otherIpUnaffected`, `registerAndForgotPasswordThrottled` PASS; `loginThrottledPerIpBeforeAccountLock` & `spoofedForwardedForFromUntrustedPeerIsIgnored` FAILED (`401` vs `429`). `application.properties:2`, `AuthRateLimiter.java:97-103` |
| G4 Database exposure | MET | `RlsLockdownTest.{rlsEnabledOnAllPublicTables,anonAndAuthenticatedCannotSelectAnyPublicTable,ownerRoleStillReadsAndWritesAfterRls}` PASS (`V13__enable_rls_lockdown.sql:1-26`) |
| G5 AuthZ matrix | NOT MET | `everyEndpointRequiresAuthenticationExceptAllowlist` PASS; `workspaceScopedEndpointsHideOtherWorkspaces` & `portalUserIsForbiddenEverywhereInWorkspaceScope` FAILED (11 endpoints return `400` before `AccessService`) |
| G6 Tenant scoping | NOT MET | `TenantScopeGuardTest.everyTenantTableQueryIsScopedOrAllowlisted` FAILED (`DocumentStore`, `LedgerStore`, `ReminderEventStore` missing `workspace_id` or allowlist) |
| G7 Error text | NOT MET | `OutboxLastErrorTest` PASS; `ErrorTextGuardTest` (5 concat in `DocumentService`, 22 `ex.getMessage()` in handlers) & `SecretMarkerTest` (UUID `400` echoes path) FAILED |
| G8 Prod config | MET | `ConfigGuardTest.prodProfileHasSafeDefaults` PASS (`application-prod.properties:1-5`, `application.properties:39-55`) |
| G9 Kill switches | NOT MET | `docs/runbooks/INCIDENT.md` MISSING |
| G10 Verification | NOT MET | `scripts/verify.sh --names ...` exited 1 (backend 420 run / 10 fail; frontend 127 run / 1 fail; 28/28 `FOUND`) |
| S1 CI | NOT MET | `.github/workflows/ci.yml:1-51` exists; `.github/dependabot.yml` MISSING |
| S2 Audit events | MET | `AuditEventTest.{enablingRemindersWritesOneEventWithActor,archiveAndDefinitionChangeWriteEvents}` PASS (`AuditEventStore.java:37-51`) |
| S3 Backups | NOT MET | Exists as `docs/runbooks/backup-and-restore.md` (not `BACKUP.md`); no restore test date/result recorded |
| S4 Export & delete | NOT MET | `WorkspaceDeletionTest` & `WorkspaceExportTest` PASS; `LandingLegal.test.tsx` PASS; `RegisterGate > requires invite code and terms checkbox` FAILED (no terms checkbox) |
| S5 Sender domain | NOT VERIFIED | Founder check in Brevo dashboard (SPF/DKIM/DMARC); not verifiable from repo |
| S6 Error monitoring | NOT MET | None configured yet (future Phase 3 plan) |
| S7 STATUS.md | MET | `docs/STATUS.md` is 145 lines, cleaned in `PLAN-0027`, `Next task` current |

**NOT MET / NOT VERIFIED details:**
- **G1:** `TermsAcceptanceTest.registrationStoresTermsVersionAndTime`: `users.terms_version column must exist ==> expected: <true> but was: <false>`.
- **G2:** `RequestSizeGuardTest.everyWriteEndpointHasABodyLimit`: `Write endpoints missing 413 body size limit: DELETE /api/workspaces/{id} -> status 200`.
- **G3:** `AuthThrottleTest.{loginThrottledPerIpBeforeAccountLock,spoofedForwardedForFromUntrustedPeerIsIgnored}`: `Status expected:<429> but was:<401>` (`AuthService.login` throws `401` when throttled).
- **G5:** `EndpointSecurityMatrixTest.{workspaceScopedEndpointsHideOtherWorkspaces,portalUserIsForbiddenEverywhereInWorkspaceScope}`: 11 `POST`/`PUT` endpoints parse JSON before calling `AccessService`, returning `400` instead of `404`/`403`.
- **G6:** `TenantScopeGuardTest`: `DocumentStore` global sum, `LedgerStore` idempotency lookup, and 3 `ReminderEventStore` queries lack `workspace_id` or allowlist entry.
- **G7:** `ErrorTextGuardTest` (5 `DocumentService` `+` concats, 22 handler `ex.getMessage()`) + `SecretMarkerTest` (`Invalid UUID string: SECRET_MARKER_GATE_999`).
- **G9 / S1 / S3 / S4 / S6:** Missing `INCIDENT.md`, `.github/dependabot.yml`, `BACKUP.md` + restore test, terms checkbox on `/register`, and error monitoring.

**Allowlists (printed in full):**
- **G5 (`EndpointSecurityMatrixTest.UNAUTHENTICATED_ALLOWLIST`):** `/health` (Public lightweight health check without DB access); `/api/auth/register` (Public account registration endpoint); `/api/auth/login` (Public login endpoint); `/api/auth/refresh` (Public refresh-token cookie exchange); `/api/auth/logout` (Public logout endpoint clearing session cookie); `/api/auth/verify-email` (Public email verification token redemption); `/api/auth/forgot-password` (Public password reset request); `/api/auth/reset-password` (Public password reset completion); `/error` (Spring Boot default error dispatch endpoint).
- **G6 (`TenantScopeGuardTest.ALLOWLIST`):** `AppStore.java#app_definition_versions` (app_definition_versions has no workspace_id column; all callers verify app ownership via apps(id, workspace_id) first); `AppStore.java#countVersions` (app_definition_versions has no workspace_id column; scoped by verified app_id); `ReminderEngineService.java#apps` (Scheduled reminder batch iterates all active apps with reminders_enabled=true across workspaces).

**ALSO REPORT:**
- **Plans since PLAN-0023:** `PLAN-0024` (RLS lockdown, DONE, exec: Gemini 4 Hydrogen, rev: Gemini 4 Hydrogen); `PLAN-0025` (Audit PLAN-A, DONE, exec: Gemini 4 Hydrogen, rev: Gemini 4 Hydrogen); `PLAN-0026` (Audit PLAN-B, DONE, exec: Gemini 4 Hydrogen, rev: Gemini 4 Hydrogen); `PLAN-0027` (Audit PLAN-C, DONE, exec: Gemini 4 Hydrogen, rev: Gemini 4 Hydrogen); `PLAN-0028` (Audit PLAN-D, DONE, exec: Gemini 4 Hydrogen, rev: Gemini 4 Hydrogen); `PLAN-0029` (`phase-3-gate-tests`, DONE, exec: Gemini 4 Hydrogen, rev: Orchestrator).
- **Deviations / multi-addendum:** `PLAN-0024` used Addendum 1 to exclude `flyway_schema_history` from `ENABLE ROW LEVEL SECURITY` (deadlock); no plan exceeded 1 addendum.
- **Open decisions:** Beta invite codes to set in Render (`SIGNUP_INVITE_CODES`); custom sender domain purchase for Brevo; error monitoring provider; pricing/plan limits.
- **Test counts:** Backend `420` (410 pass, 10 gate tests fail on `plan-0029`); Frontend `127` (126 pass, 1 gate test fails on `plan-0029`).

LIVE PROBES: FOUNDER TO RUN

---

## Part 2 — Excerpts, Env Vars, and Logs (in repo only)

### G1 Excerpt — `AuthService.java:93-105` & `227-243`
```java
93:     @Transactional
94:     public AuthResult register(RegisterRequest request, String clientIp) {
95:         authRateLimiter.checkAuthBurst(clientIp);
96:         authRateLimiter.checkRegistrationIpHourly(clientIp);
97: 
98:         if (signupInviteRequired && !isValidInviteCode(request.inviteCode())) {
99:             throw new SignupForbiddenException();
100:         }
101: 
102:         if (userRepository.countByIdNot(SystemUser.ID) >= maxUsers) {
103:             throw new SignupForbiddenException();
104:         }
```
```java
227:     private boolean isValidInviteCode(String provided) {
228:         if (provided == null || provided.isBlank() || signupInviteCodes == null || signupInviteCodes.isBlank()) {
229:             return false;
230:         }
231:         byte[] candidateBytes = provided.trim().getBytes(StandardCharsets.UTF_8);
232:         boolean matched = false;
233:         for (String code : signupInviteCodes.split(",")) {
234:             String trimmed = code.trim();
235:             if (!trimmed.isEmpty()) {
236:                 byte[] expectedBytes = trimmed.getBytes(StandardCharsets.UTF_8);
237:                 if (MessageDigest.isEqual(candidateBytes, expectedBytes)) {
238:                     matched = true;
239:                 }
240:             }
241:         }
242:         return matched;
243:     }
```

### G2 Excerpt — `BodySizeFilter.java:25-30` & `75-85`
```java
25:     public static final int MAX_SIZE = 81920;
26:     public static final int DATA_MAX_SIZE = 32768;
27:     public static final int LEDGER_MAX_SIZE = 8192;
28:     public static final int DOCUMENT_JSON_MAX_SIZE = 8192;
29:     public static final int AUTH_MAX_SIZE = 4096;
30:     public static final int GLOBAL_FALLBACK_MAX_SIZE = 1048576;
```
```java
75:         boolean isMutating = method.equalsIgnoreCase("POST")
76:                 || method.equalsIgnoreCase("PUT")
77:                 || method.equalsIgnoreCase("PATCH");
78: 
79:         boolean isAuthTarget = isMutating && uri.matches("^/api/auth/.*");
80: 
81:         if (isAuthTarget) {
82:             limit = AUTH_MAX_SIZE;
83:         } else if (isDocumentUploadTarget) {
84:             limit = maxDocumentBytes;
```

### G3 Excerpt — `application.properties:2` & `AuthRateLimiter.java:97-103`
```properties
2: server.forward-headers-strategy=native
```
```java
97:     public boolean isLoginThrottled(String ip, String normalizedEmail) {
98:         Instant now = clock.instant();
99:         String normIp = normalizeIp(ip);
100:         String pairKey = normIp + "|" + (normalizedEmail != null ? normalizedEmail : "");
101:         return getCount(loginIpCounters, normIp, now, LOGIN_WINDOW) >= loginIpMaxFailures
102:                 || getCount(loginIpEmailCounters, pairKey, now, LOGIN_WINDOW) >= loginIpEmailMaxFailures;
103:     }
```

### G4 Excerpt — `V13__enable_rls_lockdown.sql:1-15`
```sql
1: DO $$
2: DECLARE
3:   r RECORD;
4: BEGIN
5:   FOR r IN
6:     SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'flyway_schema_history'
7:   LOOP
8:     EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
9:   END LOOP;
10: 
11:   IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
12:     EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon';
13:     EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon';
14:     EXECUTE 'REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon';
15:     EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon';
```

### G7 — `getMessage()` uses in `backend/src/main/java`
- `AppExceptionHandler.java:24,35,42`, `DocumentExceptionHandler.java:23,34,41`, `AuthExceptionHandler.java:16,21,26,36,44`, `LedgerExceptionHandler.java:23,31,38`, `PartyExceptionHandler.java:23,34,41`, `ReminderExceptionHandler.java:15,22,29`, `WorkspaceExceptionHandler.java:13,18`: copy internal exception `getMessage()` to `ProblemDetail` (`NOT MET` per `ErrorTextGuardTest`).
- `AppPayloadParser.java:58`, `AppDefinitionValidator.java:98`, `DocumentPayloadParser.java:34`, `LedgerPayloadParser.java:50`, `PartyPayloadParser.java:33`, `ReminderController.java:178`: parser/validator internal `getMessage()` mapped against fixed allow-lists (safe).

### G8 — Production env var names (`application*.properties`) & `application-prod.properties:1-5`
`APP_BASE_URL`, `APP_DEFAULT_TIMEZONE`, `AUTH_COOKIE_SECURE`, `AUTH_RATE_LIMIT_PER_MINUTE`, `CHARGE_CATCHUP_DAYS`, `CHARGE_GENERATION_INTERVAL_MINUTES`, `CHARGE_LEAD_DAYS`, `DASHBOARD_STATEMENT_TIMEOUT_MS`, `DATABASE_PASSWORD`, `DATABASE_URL`, `DATABASE_USER`, `JWT_ACCESS_TTL_MINUTES`, `JWT_REFRESH_TTL_DAYS`, `JWT_SECRET`, `MAIL_DAILY_CAP`, `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME`, `MAIL_HOST`, `MAIL_PASSWORD`, `MAIL_PORT`, `MAIL_REPLY_TO`, `MAIL_TRANSPORT`, `MAIL_USERNAME`, `MAX_APPS_PER_WORKSPACE`, `MAX_CONCURRENT_UPLOADS`, `MAX_DEFINITION_VERSIONS_PER_APP`, `MAX_DOCUMENT_BYTES`, `MAX_DOCUMENTS_PER_APP`, `MAX_GENERATED_PER_APP_RUN`, `MAX_LEDGER_ENTRIES_PER_APP`, `MAX_OUTBOX_BACKLOG`, `MAX_PARTIES_PER_APP`, `MAX_RECORDS_PER_APP`, `MAX_REGISTRATIONS_PER_IP_PER_HOUR`, `MAX_REMINDERS_PER_APP_RUN`, `MAX_REMINDERS_PER_OWNER_PER_DAY`, `MAX_REMINDERS_PER_PARTY_PER_DAY`, `MAX_REQUESTS_PER_PARTY`, `MAX_STORAGE_BYTES_PER_APP`, `MAX_STORAGE_BYTES_TOTAL`, `MAX_USERS`, `MAX_VERSIONS_PER_REQUEST`, `PORT`, `REMINDER_CATCHUP_DAYS`, `REMINDER_INTERVAL_MINUTES`, `REMINDER_SEND_HOUR`, `REMINDERS_ENABLED`, `SCHEDULER_ENABLED`, `SIGNUP_INVITE_CODES`, `SIGNUP_INVITE_REQUIRED`, `STORAGE_BUCKET`, `STORAGE_LOCAL_DIR`, `STORAGE_PROVIDER`, `SUPABASE_SERVICE_KEY`, `SUPABASE_URL`.
```properties
1: springdoc.swagger-ui.enabled=false
2: springdoc.api-docs.enabled=false
3: 
4: spring.datasource.hikari.maximum-pool-size=5
5: spring.datasource.hikari.minimum-idle=1
```

### S1 Excerpt — `.github/workflows/ci.yml:1-15`
```yaml
1: name: CI
2: 
3: on:
4:   push:
5:     branches: [main]
6:   pull_request:
7:     branches: [main]
8: 
9: jobs:
10:   verify:
11:     runs-on: ubuntu-latest
```

### S2 Excerpt — `AuditEventStore.java:37-51`
```java
37:     public UUID record(UUID workspaceId, UUID appId, UUID actorUserId, String action, UUID subjectId) {
38:         UUID id = UUID.randomUUID();
39:         jdbcClient.sql("""
40:                         INSERT INTO audit_events (id, workspace_id, app_id, actor_user_id, action, subject_id)
41:                         VALUES (:id, :workspaceId, :appId, :actorUserId, :action, :subjectId)
42:                         """)
```
