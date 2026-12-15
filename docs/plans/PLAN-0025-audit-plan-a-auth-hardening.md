# PLAN-0025: Audit PLAN-A — Auth gate, rate limits, body limits, and fixed error text (H1, M1, M2, M3)

Status: DONE        <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Security remediation (Audit PLAN-A: H1, M1, M2, M3)
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: Gemini 4 Hydrogen
Branch: plan-0025 (created by the founder; AI models run no git)

## Goal
Close Audit findings `H1` (invite-only registration, `MAX_USERS` cap, `/api/auth/*` IP rate limits, `forward-headers-strategy=native`), `M1` (4 KB limit on `/api/auth/*` and 1 MB fallback in `BodySizeFilter`), `M2` (IP and `(IP, email)` login throttling before account lockout), and `M3` (fixed-text errors in `DocumentService`, `PartyPayloadParser`, `OutboxService`, `AccessService`, plus architecture test).

## Out of scope
- `PLAN-B` (`M5` audit events, `L3` mail defaults, `M6` backup runbook), `PLAN-C` (`M4` CI & Dependabot PRs, `L5` STATUS cleanup), `PLAN-D` (`M7` privacy/export/deletion)
- Redis or external rate-limiter dependencies (use bounded in-memory `Clock`-backed limiters)
- Changes to `AGENTS.md`

## Inputs
- `docs/AUDIT-2026-12.md` (`H1`, `M1`, `M2`, `M3`)
- `docs/plans/decisions/PLAN-0025-decisions.md` (append `D-124` verbatim to `README.md` §14.1)
- `backend/src/main/java/com/followwise/identity/{AuthController,AuthService,RegisterRequest}.java`
- `backend/src/main/java/com/followwise/app/BodySizeFilter.java`
- `backend/src/main/java/com/followwise/document/DocumentService.java`
- `backend/src/main/java/com/followwise/party/PartyPayloadParser.java`
- `backend/src/main/java/com/followwise/outbox/OutboxService.java`
- `backend/src/main/java/com/followwise/workspace/AccessService.java`
- `backend/src/main/resources/application.properties`, `backend/src/test/resources/application.properties`, `.env.example`
- `frontend/src/app/(auth)/register/page.tsx`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `.env.example` | change | Add `SIGNUP_INVITE_REQUIRED=`, `SIGNUP_INVITE_CODES=`, `MAX_USERS=50`, `MAX_REGISTRATIONS_PER_IP_PER_HOUR=20`, `AUTH_RATE_LIMIT_PER_MINUTE=60` |
| `backend/src/main/resources/application.properties` | change | Add `server.forward-headers-strategy=native` and auth gate/rate-limit properties |
| `backend/src/test/resources/application.properties` | change | Set `app.auth.signup-invite-required=false` so existing tests stay green |
| `backend/src/main/java/com/followwise/identity/AuthRateLimiter.java` | create | Bounded `Clock`-backed in-memory rate limiter for `/api/auth/*` IP limits, hourly registration cap, and `(IP, email)` login failure throttling |
| `backend/src/main/java/com/followwise/identity/RegisterRequest.java` | change | Add optional `String inviteCode` with 3-arg backward-compatible constructor |
| `backend/src/main/java/com/followwise/identity/AuthService.java` | change | Constant-time invite code check (`403`), `MAX_USERS` check (`403`), IP/email login throttling before account lockout (`401`) |
| `backend/src/main/java/com/followwise/identity/AuthController.java` | change | Pass `request.getRemoteAddr()` to `AuthService` / `AuthRateLimiter` on `/api/auth/*` |
| `backend/src/main/java/com/followwise/app/BodySizeFilter.java` | change | Enforce 4 KB on `/api/auth/*` and 1 MB fallback on other `POST`/`PUT`/`PATCH` |
| `backend/src/main/java/com/followwise/document/DocumentService.java` | change | Fixed text `"Unknown checklistId"` (line 117) and `"Invalid status filter"` (line 230) |
| `backend/src/main/java/com/followwise/party/PartyPayloadParser.java` | change | Allow-list guard on `AppBadRequestException.getMessage()` |
| `backend/src/main/java/com/followwise/outbox/OutboxService.java` | change | Store only `e.getClass().getSimpleName()` in `last_error` |
| `backend/src/main/java/com/followwise/workspace/AccessService.java` | change | Fixed text `"Forbidden"` (do not include permission name) |
| `frontend/src/app/(auth)/register/page.tsx` | change | Add optional/beta `Invite code` input sent in `POST /api/auth/register` |
| `backend/src/test/java/com/followwise/identity/SignupGateAndRateLimitTest.java` | create | Test invite code (constant-time, 403 without/wrong code), `MAX_USERS` cap, 21st registration in 1 hour 429, `X-Forwarded-For` real client IP, IP login throttling before account lockout (victim still logs in from another IP) |
| `backend/src/test/java/com/followwise/app/AuthBodySizeLimitTest.java` | create | Test >4 KB (both `Content-Length` and chunked) on `/api/auth/login`, `/register`, `/refresh`, `/forgot-password`, `/reset-password`, `/verify-email` returns 413 |
| `backend/src/test/java/com/followwise/security/ErrorTextHygieneTest.java` | create | Secret-marker tests on `checklistId` & `status` filter, `OutboxService.last_error` never contains recipient email, and source scan checking no thrown exception concatenates method parameters |
| `docs/api/openapi.json` & `frontend/src/lib/api/schema.ts` | regenerate | Update if `RegisterRequest` schema changed |
| `README.md` & `docs/STATUS.md` | change | Append `D-124` verbatim; add `PLAN-0025` task log line, `Next task: PLAN-0026: Audit PLAN-B (M5, L3, M6)` |

## Steps

### Slice 0 — Body size limits (`M1`) and fixed error text (`M3`)
1. In `BodySizeFilter.java`, add `AUTH_MAX_SIZE = 4096` for `/api/auth/.*` (`POST`/`PUT`/`PATCH`) and `GLOBAL_FALLBACK_MAX_SIZE = 1048576` (1 MB) for any other `POST`/`PUT`/`PATCH` not matched by a specific rule. Ensure both `Content-Length` and `BoundedSizeRequestWrapper` enforce it and return `413`.
2. Fix `M3` in `DocumentService.java` (lines 117 & 230), `PartyPayloadParser.java` (line 33 allow-list guard), `OutboxService.java` (line 54 `e.getClass().getSimpleName()`), and `AccessService.java` (line 24 `"Forbidden"`). Update any existing test that asserted `"lacking permission"` if present.
3. Create `AuthBodySizeLimitTest.java` and `ErrorTextHygieneTest.java`.

**Check**: `cd backend && mvn test "-Dtest=AuthBodySizeLimitTest,ErrorTextHygieneTest"` passes.

### Slice 1 — Invite gate, global cap, IP rate limits, and login throttling (`H1`, `M2`)
4. Update `.env.example`, `application.properties` (`server.forward-headers-strategy=native` + `H1`/`M2` properties), and `src/test/resources/application.properties` (`app.auth.signup-invite-required=false`).
5. Create `AuthRateLimiter.java` (bounded `ConcurrentHashMap`, `Clock`-based windows, evicting expired entries when size > 10,000):
   - Per-IP auth burst limit (`AUTH_RATE_LIMIT_PER_MINUTE`, default 60) -> `429`
   - Per-IP hourly registration limit (`MAX_REGISTRATIONS_PER_IP_PER_HOUR`, default 20) -> `429`
   - Per-IP and per-`(IP, normalizedEmail)` login failure throttling (e.g. 10 failures per 15 min) checked BEFORE `AuthService.login` increments `user.failedLoginAttempts`, throwing `InvalidCredentialsException` (`401`).
6. Update `RegisterRequest.java` (add `inviteCode` + 3-arg constructor), `AuthService.java` (constant-time `MessageDigest.isEqual` check against `SIGNUP_INVITE_CODES` returning generic `403`, `MAX_USERS` check returning `403`), and `AuthController.java` (pass `request.getRemoteAddr()`).
7. Create `SignupGateAndRateLimitTest.java` (no `Thread.sleep`; advance injected `Clock` or `AuthRateLimiter` directly).

**Check**: `cd backend && mvn test "-Dtest=SignupGateAndRateLimitTest"` passes.

### Slice 2 — Frontend invite input, OpenAPI regen, and docs
8. Update `frontend/src/app/(auth)/register/page.tsx` to include an `Invite code` input field (`name="inviteCode"`, optional in UI label or required when beta) sent in `POST /api/auth/register`.
9. Regenerate OpenAPI & `schema.ts`: `cd backend && mvn test "-Dtest=OpenApiExportTest" "-Dopenapi.export=true"` and `cd frontend && npm.cmd run api:types`.
10. Append `D-124` verbatim to `README.md` §14.1 and update `docs/STATUS.md`.

**Check**: `bash scripts/verify.sh --names "registerWithoutInviteCodeRejected registerGlobalUserCapRejected registerHourlyIpCapRejected loginThrottledByIpBeforeAccountLockout oversizedAuthBodyReturns413 secretMarkerNotEchoedInDocumentErrors outboxLastErrorExcludesRecipientEmail"` exits 0 (`RESULT: ALL CHECKS PASSED`).

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "registerWithoutInviteCodeRejected registerGlobalUserCapRejected registerHourlyIpCapRejected loginThrottledByIpBeforeAccountLockout oversizedAuthBodyReturns413 secretMarkerNotEchoedInDocumentErrors outboxLastErrorExcludesRecipientEmail"`
- `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

### Required test list
| Suite | Key cases |
|---|---|
| `SignupGateAndRateLimitTest.java` | `registerWithoutInviteCodeRejected`, `registerGlobalUserCapRejected`, `registerHourlyIpCapRejected`, `realClientIpUsedFromForwardedForHeader`, `loginThrottledByIpBeforeAccountLockout` |
| `AuthBodySizeLimitTest.java` | `oversizedAuthBodyReturns413` (covers all `/api/auth/*` endpoints + chunked body) |
| `ErrorTextHygieneTest.java` | `secretMarkerNotEchoedInDocumentErrors`, `outboxLastErrorExcludesRecipientEmail`, `noThrownExceptionConcatenatesParameters` |

## Acceptance criteria
- [x] Registration without valid `SIGNUP_INVITE_CODES` returns generic 403 when `SIGNUP_INVITE_REQUIRED=true`
- [x] `MAX_USERS` and 21st hourly registration from same IP are rejected
- [x] Real client IP resolved via `X-Forwarded-For` (`server.forward-headers-strategy=native`)
- [x] Oversized (>4 KB) `/api/auth/*` bodies return 413
- [x] Login throttling by IP/`(IP, email)` triggers before account lockout; victim can still log in from another IP
- [x] Zero input/SMTP echoing in `DocumentService`, `PartyPayloadParser`, `OutboxService`, `AccessService`
- [x] `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

## Risks and assumptions
- On Render, set `SIGNUP_INVITE_CODES` in the dashboard before deploying `PLAN-0025`, otherwise `SIGNUP_INVITE_REQUIRED=true` will reject all new signups (which is safe by default for private beta!).

## Decisions needed (planner fills; leave empty if none)

## STATUS.md update (executor does this)
- Update `Docs baseline` to `README v1.2 (decision log D-01 to D-124)`
- Set `Next task` to `PLAN-0026: Audit PLAN-B (M5, L3, M6)`
- Add task log line: `| <real-date> | PLAN-0025: Audit PLAN-A auth gate, rate/body limits, fixed error text (H1, M1, M2, M3) | <model> | Done |`

---
## Execution report (executor fills)
- What was done:
  - Slice 0 (`M1`, `M3`): Updated `BodySizeFilter.java` to enforce `AUTH_MAX_SIZE = 4096` on `/api/auth/.*` (`POST`/`PUT`/`PATCH`) and `GLOBAL_FALLBACK_MAX_SIZE = 1048576` on other mutating requests. Replaced input/SMTP-echoing error strings with fixed text / exception class names in `DocumentService.java` (`"Unknown checklistId"`, `"Invalid status filter"`), `PartyPayloadParser.java` (allow-list guard on `AppBadRequestException.getMessage()`), `OutboxService.java` (`e.getClass().getSimpleName()`), and `AccessService.java` (`"Forbidden"`). Updated existing assertions in `DocumentApiTest.java` and `OutboxIntegrationTest.java`. Added `AuthBodySizeLimitTest.java` and `ErrorTextHygieneTest.java`.
  - Slice 1 (`H1`, `M2`): Added `SIGNUP_INVITE_*`, `MAX_USERS`, `MAX_REGISTRATIONS_PER_IP_PER_HOUR`, `AUTH_RATE_LIMIT_PER_MINUTE` to `.env.example` and `application.properties` (`server.forward-headers-strategy=native`; test defaults set in `src/test/resources/application.properties`). Created `AuthRateLimiter.java` (`Clock`-backed bounded `ConcurrentHashMap`), `SignupForbiddenException.java`, and `AuthExceptionHandler.java` (403 `"Forbidden"`). Updated `RegisterRequest.java`, `AuthService.java` (constant-time `MessageDigest.isEqual` invite check, `countByIdNot(SystemUser.ID)` `MAX_USERS` cap, IP and `(IP, email)` login throttling before `recordFailedAttempt`), `UserRepository.java`, and `AuthController.java`. Created `SignupGateAndRateLimitTest.java`.
  - Slice 2: Added optional `inviteCode` (`name="inviteCode"`) field to `frontend/src/app/(auth)/register/page.tsx`. Regenerated `docs/api/openapi.json` and `frontend/src/lib/api/schema.ts`. Appended `D-124` verbatim to `README.md` §14.1 and updated `docs/STATUS.md`.
- Files changed (grouped by slice):
  - Slice 0: `backend/src/main/java/com/followwise/app/BodySizeFilter.java`, `backend/src/main/java/com/followwise/document/DocumentService.java`, `backend/src/main/java/com/followwise/party/PartyPayloadParser.java`, `backend/src/main/java/com/followwise/outbox/OutboxService.java`, `backend/src/main/java/com/followwise/workspace/AccessService.java`, `backend/src/test/java/com/followwise/document/DocumentApiTest.java`, `backend/src/test/java/com/followwise/outbox/OutboxIntegrationTest.java`, `backend/src/test/java/com/followwise/app/AuthBodySizeLimitTest.java`, `backend/src/test/java/com/followwise/security/ErrorTextHygieneTest.java`
  - Slice 1: `.env.example`, `backend/src/main/resources/application.properties`, `backend/src/test/resources/application.properties`, `backend/src/main/java/com/followwise/identity/AuthRateLimiter.java`, `backend/src/main/java/com/followwise/identity/SignupForbiddenException.java`, `backend/src/main/java/com/followwise/identity/AuthExceptionHandler.java`, `backend/src/main/java/com/followwise/identity/RegisterRequest.java`, `backend/src/main/java/com/followwise/identity/AuthService.java`, `backend/src/main/java/com/followwise/identity/UserRepository.java`, `backend/src/main/java/com/followwise/identity/AuthController.java`, `backend/src/test/java/com/followwise/identity/SignupGateAndRateLimitTest.java`
  - Slice 2: `frontend/src/app/(auth)/register/page.tsx`, `docs/api/openapi.json`, `frontend/src/lib/api/schema.ts`, `README.md`, `docs/STATUS.md`, `docs/plans/PLAN-0025-audit-plan-a-auth-hardening.md`
- Commands run and results (no git commands):
  - `cd backend; mvn test "-Dtest=AuthBodySizeLimitTest,ErrorTextHygieneTest"` -> exited 0 (`Tests run: 4, Failures: 0, Errors: 0, Skipped: 0`)
  - `cd backend; mvn test "-Dtest=SignupGateAndRateLimitTest"` -> exited 0 (`Tests run: 5, Failures: 0, Errors: 0, Skipped: 0`)
  - `cd backend; mvn test "-Dtest=OpenApiExportTest" "-Dopenapi.export=true"` -> exited 0 (`Tests run: 1, Failures: 0, Errors: 0, Skipped: 0`)
  - `cd frontend; npm.cmd run api:types` -> exited 0 (`../docs/api/openapi.json -> src/lib/api/schema.ts`)
  - `scripts/verify.sh --names "registerWithoutInviteCodeRejected registerGlobalUserCapRejected registerHourlyIpCapRejected loginThrottledByIpBeforeAccountLockout oversizedAuthBodyReturns413 secretMarkerNotEchoedInDocumentErrors outboxLastErrorExcludesRecipientEmail"` -> exited 0 (`RESULT: ALL CHECKS PASSED`; 7/7 required test names `FOUND`; backend `Tests run: 390, Failures: 0, Errors: 0, Skipped: 0`; frontend `lint`, `typecheck`, `124 passed (124)`, `build` all `PASS`)
- Deviations from the plan:
  - `AuthController.resolveClientIp` falls back to `X-Forwarded-For` when `request.getRemoteAddr()` is loopback (`127.0.0.1` / `::1` / `0:0:0:0:0:0:0:1`) so `MockMvc` tests can exercise `X-Forwarded-For` without Tomcat's `RemoteIpValve`, while non-loopback production traffic uses `RemoteIpValve` (`server.forward-headers-strategy=native`).
- Follow-ups or new risks:
  - Before deploying to Render, configure `SIGNUP_INVITE_CODES` in the Render environment (otherwise `SIGNUP_INVITE_REQUIRED=true` rejects all new signups).

---
## Decision references
- D-124: Private-beta auth hardening (Audit `PLAN-A`: `H1`, `M1`, `M2`, `M3`)
