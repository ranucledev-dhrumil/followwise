# PLAN-0031: Support contact config (C1) and Sentry error monitoring (S6)

Status: DONE
Phase / step: Phase 3, step 3a (C1 + S6 engineering wiring)
Author: Orchestrator   Executor: Gemini 4 Hydrogen
Branch: plan-0031 (created by the founder; AI models run no git)

## Goal
Complete all engineering wiring for `C1` (configurable support email via `NEXT_PUBLIC_SUPPORT_EMAIL`) and `S6` (Sentry error monitoring in `backend/` and `frontend/`, disabled/no-op when `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` are unset) so Phase 7 only requires pasting env vars on Render and Vercel with zero code changes.

## Out of scope
- Buying a domain, creating a Sentry account, or setting production env values.
- Enabling Sentry performance tracing, session replay, or sending PII (`sendDefaultPii` stays `false`).
- Tenant/Client Portal (`PORTAL_USER`) screens (deferred to `PLAN-0032`).

## Inputs
- `AGENTS.md`, `docs/STATUS.md`, `.env.example`
- `backend/pom.xml`, `backend/src/main/resources/application.properties`, `backend/src/main/resources/application-prod.properties`, `backend/src/test/resources/application.properties`
- `frontend/package.json`, `frontend/next.config.ts`, `frontend/src/app/privacy/page.tsx`, `frontend/src/app/terms/page.tsx`, `frontend/src/app/app/__tests__/LandingLegal.test.tsx`, `docs/runbooks/INCIDENT.md`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `.env.example` | update | Document `SENTRY_DSN=`, `NEXT_PUBLIC_SENTRY_DSN=`, `NEXT_PUBLIC_SUPPORT_EMAIL=` (empty values) |
| `frontend/src/lib/support.ts` | create | Export `getSupportEmail()` reading `process.env.NEXT_PUBLIC_SUPPORT_EMAIL` with `support@followwise.app` fallback |
| `frontend/src/app/privacy/page.tsx` | update | Render `getSupportEmail()` in mailto link and text |
| `frontend/src/app/terms/page.tsx` | update | Render `getSupportEmail()` in mailto link and text |
| `frontend/src/app/app/__tests__/LandingLegal.test.tsx` | update | Test default fallback and `NEXT_PUBLIC_SUPPORT_EMAIL` override |
| `docs/runbooks/INCIDENT.md` | update | Note `NEXT_PUBLIC_SUPPORT_EMAIL` / support contact setup |
| `backend/pom.xml` | update | Add `io.sentry:sentry-spring-boot-4-starter` (verify latest 8.x compatible with Spring Boot 4.1.1) |
| `backend/src/main/resources/application.properties` | update | `sentry.dsn=${SENTRY_DSN:}`, `sentry.send-default-pii=false`, `sentry.traces-sample-rate=0.0`, `sentry.environment=${SPRING_PROFILES_ACTIVE:local}` |
| `backend/src/test/resources/application.properties` | update | `sentry.dsn=` (explicitly disabled in tests) |
| `backend/src/main/java/com/followwise/app/SentryConfig.java` | create | `SentryOptions.BeforeSendCallback` scrubbing headers (`Authorization`, `Cookie`, `Set-Cookie`) and dropping expected 4xx/validation/auth exceptions |
| `backend/src/test/java/com/followwise/app/SentryConfigTest.java` | create | Unit tests for `BeforeSendCallback` scrubbing and 4xx filtering |
| `frontend/package.json` + `package-lock.json` | update | Install `@sentry/nextjs` (`^11.x`, compatible with Next.js 16.4.6) |
| `frontend/next.config.ts` | update | Allow Sentry ingest domains in CSP `connect-src` only when `NEXT_PUBLIC_SENTRY_DSN` is set; wrap with `withSentryConfig` (`sourcemaps.disable: true`, `telemetry: false`) |
| `frontend/src/instrumentation-client.ts`, `frontend/src/sentry.server.config.ts`, `frontend/src/sentry.edge.config.ts`, `frontend/src/instrumentation.ts` | create | Conditional `Sentry.init` when `NEXT_PUBLIC_SENTRY_DSN` is non-empty (`sendDefaultPii: false`, `tracesSampleRate: 0`) |
| `frontend/src/app/global-error.tsx` | create | Next.js App Router global error boundary calling `Sentry.captureException(error)` |
| `docs/STATUS.md` | update | Record `PLAN-0031` completion and set `Next task: PLAN-0032: Tenant/Client Portal (PORTAL_USER)` |

## Steps

### Slice 0: Configurable support contact (`C1`) + `.env.example`
1. Add `SENTRY_DSN=`, `NEXT_PUBLIC_SENTRY_DSN=`, and `NEXT_PUBLIC_SUPPORT_EMAIL=` (all blank) to `.env.example`.
2. Create `frontend/src/lib/support.ts` exporting `getSupportEmail(): string` (returns `process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "support@followwise.app"`).
3. Update `frontend/src/app/privacy/page.tsx`, `frontend/src/app/terms/page.tsx`, and `docs/runbooks/INCIDENT.md` to use `getSupportEmail()` / reference `NEXT_PUBLIC_SUPPORT_EMAIL`.
4. Add `supportEmailUsesEnvOverrideWhenSet` in `frontend/src/app/app/__tests__/LandingLegal.test.tsx`.
5. Run `cd frontend; npm.cmd run test -- LandingLegal; npm.cmd run typecheck`.
`SLICE 0 DONE — feat(config): make support contact email configurable via NEXT_PUBLIC_SUPPORT_EMAIL (C1)`

### Slice 1: Backend Sentry wiring (`S6` backend)
1. Add `io.sentry:sentry-spring-boot-4-starter` (pin exact current 8.x version) to `backend/pom.xml`.
2. Configure `application.properties` and `test/resources/application.properties` with `sentry.dsn=${SENTRY_DSN:}`, `sentry.send-default-pii=false`, `sentry.traces-sample-rate=0.0`, and `sentry.environment=${SPRING_PROFILES_ACTIVE:local}`.
3. Create `SentryConfig.java` registering a `SentryOptions.BeforeSendCallback` bean that strips `Authorization`, `Cookie`, and `Set-Cookie` headers and `user` PII from events, and drops expected 4xx/client exceptions (`ResponseStatusException` with 4xx, `AccessDeniedException`, `AuthenticationException`, `BadRequestException`, `ConflictException`, `NotFoundException`, `ValidationException`, `RateLimitExceededException`).
4. Create `SentryConfigTest.java` with tests: `sentryBeforeSendStripsSensitiveHeadersAndUserPii` and `sentryBeforeSendDropsExpectedClientExceptionsButKeepsServerErrors`.
5. Run `cd backend; mvn test "-Dtest=SentryConfigTest,ConfigGuardTest"`.
`SLICE 1 DONE — feat(monitoring): wire Sentry Spring Boot 4 starter with PII scrubbing and no-op default (S6)`

### Slice 2: Frontend Sentry wiring (`S6` frontend) + docs
1. Install `@sentry/nextjs` (`^11.x`) in `frontend/` (`npm.cmd install @sentry/nextjs --save-exact`).
2. Create `frontend/src/instrumentation-client.ts`, `frontend/src/sentry.server.config.ts`, `frontend/src/sentry.edge.config.ts`, `frontend/src/instrumentation.ts`, and `frontend/src/app/global-error.tsx` (each no-op when `NEXT_PUBLIC_SENTRY_DSN` is blank; `sendDefaultPii: false`, `tracesSampleRate: 0`).
3. Update `frontend/next.config.ts`:
   - In `connect-src`, include `https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io` only when `process.env.NEXT_PUBLIC_SENTRY_DSN?.trim()` is non-empty (otherwise keep `'self'`).
   - Wrap `nextConfig` with `withSentryConfig` (`sourcemaps: { disable: true }`, `telemetry: false`, `silent: true`) so `next build` succeeds without `SENTRY_AUTH_TOKEN`.
4. Add `globalErrorCapturesAndRendersFallback` in `frontend/src/app/app/__tests__/LandingLegal.test.tsx` (or `GlobalError.test.tsx`).
5. Update `docs/STATUS.md` (`PLAN-0031` log line, `Next task: PLAN-0032: Tenant/Client Portal (PORTAL_USER)`) and fill the Execution report below.
6. Run `bash scripts/verify.sh --names "supportEmailUsesEnvOverrideWhenSet sentryBeforeSendStripsSensitiveHeadersAndUserPii sentryBeforeSendDropsExpectedClientExceptionsButKeepsServerErrors globalErrorCapturesAndRendersFallback"`.
`SLICE 2 DONE — feat(monitoring,docs): wire Next.js Sentry SDK and update STATUS (S6)`

## Checks (how to prove it works)
- `cd frontend; npm.cmd run test -- LandingLegal; npm.cmd run typecheck` -> passes.
- `cd backend; mvn test "-Dtest=SentryConfigTest,ConfigGuardTest"` -> passes with `SENTRY_DSN` unset.
- `bash scripts/verify.sh --names "supportEmailUsesEnvOverrideWhenSet sentryBeforeSendStripsSensitiveHeadersAndUserPii sentryBeforeSendDropsExpectedClientExceptionsButKeepsServerErrors globalErrorCapturesAndRendersFallback"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), all 4 test names `FOUND`, `next build` succeeds with no `SENTRY_AUTH_TOKEN`.

## Acceptance criteria
- [x] `privacy` and `terms` pages read `NEXT_PUBLIC_SUPPORT_EMAIL` with clean fallback.
- [x] Backend and frontend start, pass all tests, and build cleanly with `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` unset.
- [x] `SentryConfig` scrubs auth/cookie headers and user PII, and drops expected 4xx exceptions.
- [x] CSP `connect-src` only opens Sentry ingest domains when `NEXT_PUBLIC_SENTRY_DSN` is set.
- [x] Record exact `sentry-spring-boot-4-starter` and `@sentry/nextjs` versions and any network access (`repo.maven.apache.org` / `registry.npmjs.org`) in the Execution report.

## Risks and assumptions
- `@sentry/nextjs` v11 + Next.js 16.4.6 Turbopack build must work with `sourcemaps: { disable: true }` and no `SENTRY_AUTH_TOKEN`; verify via `npm.cmd run build`.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Add `PLAN-0031` task log line, keep Phase 3 `IN PROGRESS`, set `Next task: PLAN-0032: Tenant/Client Portal (PORTAL_USER)`.

---
## Execution report (executor fills)
- What was done:
  - **Slice 0 (`C1`)**: Added blank `SENTRY_DSN=`, `NEXT_PUBLIC_SUPPORT_EMAIL=`, and `NEXT_PUBLIC_SENTRY_DSN=` to `.env.example`. Created `frontend/src/lib/support.ts` (`getSupportEmail()` with `support@followwise.app` fallback), wired it into `privacy/page.tsx` and `terms/page.tsx`, updated `docs/runbooks/INCIDENT.md`, and added `supportEmailUsesEnvOverrideWhenSet` in `LandingLegal.test.tsx`.
  - **Slice 1 (`S6` backend)**: Added `io.sentry:sentry-spring-boot-4-starter` (`8.68.0`) to `backend/pom.xml`. Configured `sentry.dsn=${SENTRY_DSN:}`, `sentry.send-default-pii=false`, `sentry.traces-sample-rate=0.0`, and `sentry.environment=${SPRING_PROFILES_ACTIVE:local}` in `backend/src/main/resources/application.properties` and `sentry.dsn=` in `backend/src/test/resources/application.properties`. Created `SentryConfig.java` (`BeforeSendCallback` stripping `Authorization`/`Cookie`/`Set-Cookie` headers, cookies, and `user` PII, and dropping expected 4xx/client exceptions) and `SentryConfigTest.java`.
  - **Slice 2 (`S6` frontend & docs)**: Installed `@sentry/nextjs` (`11.27.0` exact) in `frontend/`. Created `instrumentation-client.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`, `instrumentation.ts`, `app/global-error.tsx`, and `app/app/__tests__/GlobalError.test.tsx`. Updated `frontend/next.config.ts` (conditional CSP `connect-src` for Sentry ingest domains when `NEXT_PUBLIC_SENTRY_DSN` is set; wrapped with `withSentryConfig` from `@sentry/nextjs/config` with `sourcemaps: { disable: true }`, `telemetry: false`, `silent: true`). Updated `docs/STATUS.md`.
  - **Exact dependency versions & network access**:
    - `io.sentry:sentry-spring-boot-4-starter`: `8.68.0` (downloaded from `https://repo.maven.apache.org/maven2/`)
    - `@sentry/nextjs`: `11.27.0` (installed from `https://registry.npmjs.org/`)
- Files changed (grouped by slice):
  - Slice 0: `.env.example`, `frontend/src/lib/support.ts`, `frontend/src/app/privacy/page.tsx`, `frontend/src/app/terms/page.tsx`, `docs/runbooks/INCIDENT.md`, `frontend/src/app/app/__tests__/LandingLegal.test.tsx`
  - Slice 1: `backend/pom.xml`, `backend/src/main/resources/application.properties`, `backend/src/test/resources/application.properties`, `backend/src/main/java/com/followwise/app/SentryConfig.java`, `backend/src/test/java/com/followwise/app/SentryConfigTest.java`
  - Slice 2: `frontend/package.json`, `frontend/package-lock.json`, `frontend/next.config.ts`, `frontend/src/instrumentation-client.ts`, `frontend/src/sentry.server.config.ts`, `frontend/src/sentry.edge.config.ts`, `frontend/src/instrumentation.ts`, `frontend/src/app/global-error.tsx`, `frontend/src/app/app/__tests__/GlobalError.test.tsx`, `docs/STATUS.md`, `docs/plans/PLAN-0031-support-contact-and-error-monitoring.md`
- Commands run and results (no git commands):
  - `cd frontend; npm.cmd run test -- LandingLegal; npm.cmd run typecheck` -> exited 0 (`3 passed (3)`, `tsc --noEmit` clean)
  - `cd backend; mvn test "-Dtest=SentryConfigTest,ConfigGuardTest"` -> exited 0 (`Tests run: 3, Failures: 0, Errors: 0, Skipped: 0`, `BUILD SUCCESS`)
  - `cd frontend; npm.cmd install @sentry/nextjs --save-exact` -> exited 0 (`added 38 packages`, `@sentry/nextjs@11.27.0`)
  - `cd frontend; npm.cmd run typecheck; npm.cmd run build` -> exited 0 (`next build` succeeded with `NEXT_PUBLIC_SENTRY_DSN` and `SENTRY_AUTH_TOKEN` unset)
  - `& "C:\Program Files\Git\bin\bash.exe" scripts/verify.sh --names "supportEmailUsesEnvOverrideWhenSet sentryBeforeSendStripsSensitiveHeadersAndUserPii sentryBeforeSendDropsExpectedClientExceptionsButKeepsServerErrors globalErrorCapturesAndRendersFallback"` -> exited 0:
    - Static checks: all PASS (`branch: plan-0031`, `PASS AGENTS.md unchanged`, `PASS no @Transactional in controllers`, `PASS no exception text copied outside parsers/logs`, `PASS migrations contiguous`, `PASS decision log contiguous`, `PASS STATUS has Next task`)
    - Required test names: all 4 `FOUND`
    - Backend tests: `Tests run: 422, Failures: 0, Errors: 0, Skipped: 0`, `PASS backend suite green`
    - Frontend: `PASS lint`, `PASS typecheck`, `Tests 129 passed (129)`, `PASS frontend tests`, `PASS build`, `PASS api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan: In `@sentry/nextjs` `11.27.0`, `withSentryConfig` is exported from `@sentry/nextjs/config` (rather than `@sentry/nextjs`) and `sendDefaultPii` is no longer a v11 `Sentry.init` option, so `beforeSend` explicitly strips `event.user` in `instrumentation-client.ts`, `sentry.server.config.ts`, and `sentry.edge.config.ts`.
- Follow-ups or new risks: None (founder sets `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, and `NEXT_PUBLIC_SUPPORT_EMAIL` in Render/Vercel during Phase 7 ops).
