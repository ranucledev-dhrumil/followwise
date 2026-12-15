# Phase 3 Readiness Gate Evidence Pack (`plan-0030` / `v0.3.0+`)

## Part 1 — Reviewer Summary (<= 80 lines)

| Gate | Status | Proof (test names, file:line) |
|---|---|---|
| G1 Closed sign-up | MET | `SignupGateTest` (4/4) & `TermsAcceptanceTest.registrationStoresTermsVersionAndTime` PASS (`V16__terms_acceptance.sql:1-3`, `AuthService.java:98-104,227-243`) |
| G2 Request size | MET | `RequestSizeGuardTest.{everyWriteEndpointHasABodyLimit,authEndpointsReturn413ForOversizedAndChunkedBodies}` PASS (`BodySizeFilter.java:29-30,75-85`) |
| G3 Throttling | MET | `AuthThrottleTest.{loginThrottledPerIpBeforeAccountLock,spoofedForwardedForFromUntrustedPeerIsIgnored,otherIpUnaffected,registerAndForgotPasswordThrottled}` PASS (`application.properties:2`, `AuthRateLimiter.java:97-103`) |
| G4 Database exposure | MET | `RlsLockdownTest.{rlsEnabledOnAllPublicTables,anonAndAuthenticatedCannotSelectAnyPublicTable,ownerRoleStillReadsAndWritesAfterRls}` PASS (`V13__enable_rls_lockdown.sql:1-26`) |
| G5 AuthZ matrix | MET | `EndpointSecurityMatrixTest.{everyEndpointRequiresAuthenticationExceptAllowlist,workspaceScopedEndpointsHideOtherWorkspaces,portalUserIsForbiddenEverywhereInWorkspaceScope}` PASS |
| G6 Tenant scoping | MET | `TenantScopeGuardTest.everyTenantTableQueryIsScopedOrAllowlisted` PASS (`LedgerStore` & `ReminderEventStore` scoped by `workspace_id`; 4-entry allowlist below) |
| G7 Error text | MET | `ErrorTextGuardTest.{noExceptionMessageBuiltFromParameters,noRawExceptionMessageReachesResponses}`, `SecretMarkerTest.queryParametersAndPathVariablesNeverEchoed`, `OutboxLastErrorTest.lastErrorNeverContainsRecipientAddress` PASS (`GlobalParameterExceptionHandler.java`, 0 handler `getMessage()`) |
| G8 Prod config | MET | `ConfigGuardTest.prodProfileHasSafeDefaults` PASS (`application-prod.properties:1-5`, `application.properties:39-55`) |
| G9 Kill switches | MET | `docs/runbooks/INCIDENT.md:1-37` (sign-up close, global & per-app reminder off, Render/Vercel rollback, secret rotation, pg_dump restore, support contact) |
| G10 Verification | MET | `scripts/verify.sh --names "<28 proof tests>"` exited 0 (`RESULT: ALL CHECKS PASSED`; 28/28 `FOUND`; backend 420/420; frontend 127/127, lint, typecheck, build) |
| S1 CI | MET | `.github/workflows/ci.yml:1-51` + `.github/dependabot.yml:1-16` |
| S2 Audit events | MET | `AuditEventTest.{enablingRemindersWritesOneEventWithActor,archiveAndDefinitionChangeWriteEvents}` PASS (`AuditEventStore.java:37-51`) |
| S3 Backups | NOT MET | `docs/runbooks/BACKUP.md` exists (`pg_dump`/`pg_restore` + monthly schedule), pending founder's first recorded scratch restore test after deploy |
| S4 Export & delete | MET | `WorkspaceDeletionTest.deletionRemovesEveryRowAndStorageObject`, `WorkspaceExportTest.exportContainsOnlyOwnWorkspaceData`, `LandingLegal.test.tsx`, `RegisterGate.test.tsx` (`"requires invite code and terms checkbox"`) PASS |
| S5 Sender domain | NOT VERIFIED | Custom Brevo domain (SPF/DKIM/DMARC) to be verified by founder in Brevo dashboard before inviting external users |
| S6 Error monitoring | NOT MET | Not yet configured (scheduled as Phase 3 ops task) |
| S7 STATUS.md | MET | `docs/STATUS.md` is 146 lines, current (`Next task: Phase 3: live probes, restore test, and deploy`) |

**NOT MET / NOT VERIFIED details:**
- **S3 (`BACKUP.md` restore test):** Runbook and commands are in place; founder will run the first scratch restore test and record its date/result after deploy.
- **S5 (Brevo sender domain):** Founder dashboard check; not verifiable from repository.
- **S6 (Error monitoring):** Scheduled as a Phase 3 ops task; not blocking private-beta deploy with invite-only gate.

**Allowlists (printed in full):**
- **G5 (`EndpointSecurityMatrixTest.UNAUTHENTICATED_ALLOWLIST`):** `/health` (Public lightweight health check without DB access); `/api/auth/register` (Public account registration endpoint); `/api/auth/login` (Public login endpoint); `/api/auth/refresh` (Public refresh-token cookie exchange); `/api/auth/logout` (Public logout endpoint clearing session cookie); `/api/auth/verify-email` (Public email verification token redemption); `/api/auth/forgot-password` (Public password reset request); `/api/auth/reset-password` (Public password reset completion); `/error` (Spring Boot default error dispatch endpoint).
- **G6 (`TenantScopeGuardTest.ALLOWLIST`):** `AppStore.java#app_definition_versions` (app_definition_versions has no workspace_id column; all callers verify app ownership via apps(id, workspace_id) first); `AppStore.java#countVersions` (app_definition_versions has no workspace_id column; scoped by verified app_id); `ReminderEngineService.java#apps` (Scheduled reminder batch iterates all active apps with reminders_enabled=true across workspaces); `DocumentStore.java#documents` (Global storage cap across all apps per D-99).

**ALSO REPORT:**
- **Plans since PLAN-0023:** `PLAN-0024` (RLS lockdown, DONE), `PLAN-0025` (Audit PLAN-A, DONE), `PLAN-0026` (Audit PLAN-B, DONE), `PLAN-0027` (Audit PLAN-C, DONE), `PLAN-0028` (Audit PLAN-D, DONE), `PLAN-0029` (`phase-3-gate-tests`, DONE), `PLAN-0030` (fix all gate gaps, DONE). Executed by Gemini 4 Hydrogen; reviewed by Orchestrator (separate session).
- **Deviations / multi-addendum:** `PLAN-0024` used Addendum 1 for `flyway_schema_history` RLS lock; no plan exceeded 1 addendum.
- **Open decisions:** `SIGNUP_INVITE_CODES` for Render; custom Brevo sender domain; error monitoring provider; pricing/plan limits.
- **Test counts:** Backend `420` (420 pass, 0 fail); Frontend `127` (127 pass, 0 fail).

Note: Live probes will be run by the founder right after deploying `main` to Render and Vercel.
LIVE PROBES: FOUNDER TO RUN

---

## Part 2 — Excerpts, Env Vars, and Logs (in repo only)

### G1 Excerpt — `V16__terms_acceptance.sql:1-3` & `AuthService.java:93-105,227-243`
```sql
1: ALTER TABLE users
2:     ADD COLUMN terms_version text NULL,
3:     ADD COLUMN terms_accepted_at timestamptz NULL;
```
```java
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
77:                 || method.equalsIgnoreCase("PATCH")
78:                 || method.equalsIgnoreCase("DELETE");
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

### G7 — Remaining `getMessage()` uses in `backend/src/main/java` (6 total, 0 in handlers)
- `AppPayloadParser.java:58`, `AppDefinitionValidator.java:98`, `DocumentPayloadParser.java:34`, `LedgerPayloadParser.java:50`, `PartyPayloadParser.java:33`, `ReminderController.java:178`: internal parser/validator `getMessage()` matched against fixed allow-lists; zero `ex.getMessage()` in any `*ExceptionHandler`.

### G8 — Production env var names (`application*.properties`) & `application-prod.properties:1-5`
`APP_BASE_URL`, `APP_DEFAULT_TIMEZONE`, `AUTH_COOKIE_SECURE`, `AUTH_RATE_LIMIT_PER_MINUTE`, `CHARGE_CATCHUP_DAYS`, `CHARGE_GENERATION_INTERVAL_MINUTES`, `CHARGE_LEAD_DAYS`, `DASHBOARD_STATEMENT_TIMEOUT_MS`, `DATABASE_PASSWORD`, `DATABASE_URL`, `DATABASE_USER`, `JWT_ACCESS_TTL_MINUTES`, `JWT_REFRESH_TTL_DAYS`, `JWT_SECRET`, `MAIL_DAILY_CAP`, `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME`, `MAIL_HOST`, `MAIL_PASSWORD`, `MAIL_PORT`, `MAIL_REPLY_TO`, `MAIL_TRANSPORT`, `MAIL_USERNAME`, `MAX_APPS_PER_WORKSPACE`, `MAX_CONCURRENT_UPLOADS`, `MAX_DEFINITION_VERSIONS_PER_APP`, `MAX_DOCUMENT_BYTES`, `MAX_DOCUMENTS_PER_APP`, `MAX_GENERATED_PER_APP_RUN`, `MAX_LEDGER_ENTRIES_PER_APP`, `MAX_OUTBOX_BACKLOG`, `MAX_PARTIES_PER_APP`, `MAX_RECORDS_PER_APP`, `MAX_REGISTRATIONS_PER_IP_PER_HOUR`, `MAX_REMINDERS_PER_APP_RUN`, `MAX_REMINDERS_PER_OWNER_PER_DAY`, `MAX_REMINDERS_PER_PARTY_PER_DAY`, `MAX_REQUESTS_PER_PARTY`, `MAX_STORAGE_BYTES_PER_APP`, `MAX_STORAGE_BYTES_TOTAL`, `MAX_USERS`, `MAX_VERSIONS_PER_REQUEST`, `PORT`, `REMINDER_CATCHUP_DAYS`, `REMINDER_INTERVAL_MINUTES`, `REMINDER_SEND_HOUR`, `REMINDERS_ENABLED`, `SCHEDULER_ENABLED`, `SIGNUP_INVITE_CODES`, `SIGNUP_INVITE_REQUIRED`, `STORAGE_BUCKET`, `STORAGE_LOCAL_DIR`, `STORAGE_PROVIDER`, `SUPABASE_SERVICE_KEY`, `SUPABASE_URL`.
```properties
1: springdoc.swagger-ui.enabled=false
2: springdoc.api-docs.enabled=false
3: 
4: spring.datasource.hikari.maximum-pool-size=5
5: spring.datasource.hikari.minimum-idle=1
```

### G9 Excerpt — `docs/runbooks/INCIDENT.md:1-15`
```markdown
1: # Incident & Kill-Switch Runbook (G9)
2: 
3: This runbook documents immediate containment actions, kill switches, rollbacks, and secret rotation for FollowWise production (Render + Supabase + Vercel + Brevo).
4: 
5: ## 1. Kill Switches (no code deploy required)
6: All operational switches are controlled via Render environment variables (triggering an automatic service restart):
7: 
8: 1. **Close public/beta sign-ups immediately:**
9:    - Set `SIGNUP_INVITE_REQUIRED=true` and clear `SIGNUP_INVITE_CODES=` (empty) — or set `MAX_USERS=0`.
10:    - Every `POST /api/auth/register` immediately returns `403`.
11: 2. **Disable reminder emails globally:**
12:    - Set `REMINDERS_ENABLED=false` on Render.
13:    - Stops all scheduled and manual non-dry-run reminder processing across all workspaces.
14: 3. **Disable reminder emails for a single app:**
15:    - Owner (or admin via API) calls `POST /api/workspaces/{wid}/apps/{aid}/reminders/disable` (recorded in `audit_events`).
```

### S1 Excerpt — `.github/workflows/ci.yml:1-15` & `.github/dependabot.yml:1-16`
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
```yaml
1: version: 2
2: updates:
3:   - package-ecosystem: "maven"
4:     directory: "/backend"
5:     schedule:
6:       interval: "weekly"
7: 
8:   - package-ecosystem: "npm"
9:     directory: "/frontend"
10:     schedule:
11:       interval: "weekly"
12: 
13:   - package-ecosystem: "github-actions"
14:     directory: "/"
15:     schedule:
16:       interval: "weekly"
```
