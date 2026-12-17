# PLAN-0036: Provider-agnostic billing backend (V19)

Status: DONE
Phase / step: Phase 4, step 4b (Billing & subscription plans backend)
Author: Orchestrator   Executor: Gemini 4 Hydrogen
Branch: plan-0036 (created by the founder; AI models run no git)

## Goal
Implement a provider-agnostic `BillingProvider` abstraction (`stub`, `stripe`, `razorpay` selectable via `BILLING_PROVIDER`), `V19__billing.sql` (`workspaces` plan/subscription columns + idempotent `billing_events` with RLS), dynamic `FREE`/`PRO` app-limit enforcement in `AppService`, `OWNER`-only `/api/workspaces/{wid}/billing/**` endpoints, and raw-body HMAC-verified `POST /api/billing/webhook`, with OpenAPI regenerated.

## Out of scope
- Frontend Billing & Plan UI (deferred to `PLAN-0037`).
- Heavy vendor SDK dependencies (`stripe-java`, `razorpay-java`); use `java.net.http.HttpClient` + `Mac` HMAC-SHA256.
- Per-party limits (parties stay unlimited on `FREE` and `PRO`).

## Inputs
- `AGENTS.md` (§5.8, §5.9), `docs/STATUS.md`, `docs/plans/decisions/PLAN-0036-decisions.md` (`D-129`)
- `backend/src/main/java/com/followwise/workspace/{Workspace.java,WorkspaceLifecycleService.java,AccessService.java,Permission.java}`
- `backend/src/main/java/com/followwise/app/AppService.java`
- `backend/src/main/java/com/followwise/identity/SecurityConfig.java`
- `backend/src/test/java/com/followwise/security/{EndpointSecurityMatrixTest.java,TenantScopeGuardTest.java,RlsLockdownTest.java}`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `backend/src/main/resources/db/migration/V19__billing.sql` | create | Add plan/billing columns to `workspaces`; create `billing_events` with `ENABLE ROW LEVEL SECURITY` |
| `.env.example`, `backend/src/main/resources/application.properties` | update | Add `BILLING_PROVIDER`, `BILLING_API_KEY`, `BILLING_API_SECRET`, `BILLING_WEBHOOK_SECRET`, `BILLING_PRO_PLAN_ID`, `FREE_MAX_APPS`, `PRO_MAX_APPS` (blank secrets in `.env.example`) |
| `backend/src/main/java/com/followwise/workspace/WorkspaceLifecycleService.java` & `TestDbHelper.java` | update | Delete `billing_events` before `workspaces` |
| `backend/src/main/java/com/followwise/app/AppService.java` | update | Enforce workspace `plan_tier` `maxActiveApps` (`FREE` vs `PRO`) instead of hardcoded `5` |
| `backend/src/main/java/com/followwise/billing/*` | create | `BillingProvider`, `StubBillingProvider`, `StripeBillingProvider`, `RazorpayBillingProvider`, `BillingProperties`, `BillingService`, `BillingController`, `BillingWebhookController`, `BillingExceptionHandler`, DTOs |
| `backend/src/main/java/com/followwise/identity/SecurityConfig.java` | update | Permit `POST /api/billing/webhook` |
| `backend/src/test/java/com/followwise/security/{EndpointSecurityMatrixTest.java,TenantScopeGuardTest.java}` | update | Allowlist `/api/billing/webhook` (HMAC-signed webhook) and `billing_events` webhook idempotency if flagged |
| `backend/src/test/java/com/followwise/billing/{BillingProviderTest.java,BillingApiTest.java}` | create | Unit tests for Stripe/Razorpay HMAC verification + API/limit/webhook idempotency tests |
| `docs/api/openapi.json`, `frontend/src/lib/api/schema.ts`, `README.md`, `docs/STATUS.md` | update | Regenerate OpenAPI + TS types, append `D-129`, update `STATUS.md` |

## Steps

### Slice 0: `V19__billing.sql`, env config, and `FREE`/`PRO` app limits
1. Create `V19__billing.sql`:
   - `ALTER TABLE workspaces ADD COLUMN plan_tier text NOT NULL DEFAULT 'FREE' CHECK (plan_tier IN ('FREE', 'PRO')), ADD COLUMN billing_status text NOT NULL DEFAULT 'NONE', ADD COLUMN billing_provider text NULL, ADD COLUMN billing_customer_id text NULL, ADD COLUMN billing_subscription_id text NULL, ADD COLUMN current_period_end timestamptz NULL;`
   - `CREATE TABLE billing_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), provider text NOT NULL, external_event_id text NOT NULL, workspace_id uuid NULL REFERENCES workspaces(id) ON DELETE SET NULL, event_type text NOT NULL, processed_at timestamptz NOT NULL DEFAULT clock_timestamp(), CONSTRAINT uq_billing_events_provider_ext UNIQUE (provider, external_event_id));`
   - `ALTER TABLE public.billing_events ENABLE ROW LEVEL SECURITY;`
2. Update `WorkspaceLifecycleService.deleteWorkspace` and `TestDbHelper.cleanDatabase` for `billing_events`.
3. Add `BillingProperties` (`provider=stub`, `apiKey`, `apiSecret`, `webhookSecret`, `proPlanId`, `freeMaxApps=5`, `proMaxApps=25`) in `application.properties` and blank env vars in `.env.example`.
4. Update `AppService.createApp` to read the workspace's `plan_tier` and enforce `freeMaxApps` (`FREE`) or `proMaxApps` (`PRO`).
5. Run `cd backend; mvn test "-Dtest=RlsLockdownTest,WorkspaceExportAndDeleteTest,AppApiTest"`.
`SLICE 0 DONE — feat(billing): add V19 billing schema, config, and FREE/PRO app limits`

### Slice 1: `BillingProvider` interface + `Stub`, `Stripe`, and `Razorpay` providers
1. Define `BillingProvider` (`providerKey()`, `createCheckoutSession(...)`, `createPortalSession(...)`, `verifyAndParseWebhook(byte[] rawBody, Map<String, String> headers)` returning `BillingWebhookEvent` with `externalEventId`, `workspaceId`, `eventType`, `planTier`, `billingStatus`, `customerId`, `subscriptionId`, `currentPeriodEnd`).
2. Implement:
   - `StubBillingProvider` (when `app.billing.provider=stub`): returns `${appBaseUrl}/app/w/${wid}?billing=stub-checkout`, verifies `X-Stub-Signature` or JSON payload in stub mode.
   - `StripeBillingProvider` (when `app.billing.provider=stripe`): calls Stripe Checkout / Billing Portal REST APIs via `java.net.http.HttpClient`, verifies `Stripe-Signature` (`t=...,v1=...`) HMAC-SHA256 using `MessageDigest.isEqual`.
   - `RazorpayBillingProvider` (when `app.billing.provider=razorpay`): calls Razorpay Subscriptions REST API via `java.net.http.HttpClient`, verifies `X-Razorpay-Signature` HMAC-SHA256 using `MessageDigest.isEqual`.
3. Create `BillingProviderTest.java` with `stripeWebhookRejectsTamperedSignatureAndAcceptsValidHmac` and `razorpayWebhookRejectsTamperedSignatureAndAcceptsValidHmac`.
4. Run `cd backend; mvn test "-Dtest=BillingProviderTest,ConfigGuardTest"`.
`SLICE 1 DONE — feat(billing): add generic BillingProvider with Stub, Stripe, and Razorpay adapters`

### Slice 2: Billing REST + Webhook endpoints, OpenAPI, and docs
1. Create `BillingService`, `BillingController`, `BillingWebhookController`, and `BillingExceptionHandler` (zero `getMessage()`):
   - `GET /api/workspaces/{wid}/billing` (`MANAGE_APPS` / `OWNER` only; `403` `STAFF`/`PORTAL_USER`; `404` non-member)
   - `POST /api/workspaces/{wid}/billing/checkout` (`OWNER` only) -> `{checkoutUrl}` + `audit_events` (`BILLING_CHECKOUT_STARTED`)
   - `POST /api/workspaces/{wid}/billing/portal` (`OWNER` only) -> `{portalUrl}` (or `409 billing_not_configured` if no customer)
   - `POST /api/billing/webhook` (`permitAll`, raw `byte[]` body): verifies signature via active `BillingProvider` (`400` on invalid signature), checks `billing_events` idempotency (`200` duplicate no-op), updates `workspaces` billing columns, records `BILLING_PLAN_UPDATED` in `audit_events`.
2. Update `SecurityConfig.java`, `EndpointSecurityMatrixTest.java`, and `TenantScopeGuardTest.java`.
3. Create `BillingApiTest.java` with `ownerCanViewBillingAndStaffIsForbidden`, `webhookUpgradesWorkspaceToProAndAllowsMoreThanFiveApps`, and `duplicateBillingWebhookIsIdempotent`.
4. Regenerate `docs/api/openapi.json` and `frontend/src/lib/api/schema.ts`, append `D-129` verbatim to `README.md` §14.1, update `docs/STATUS.md`, and fill the Execution report below.
5. Run `bash scripts/verify.sh --names "stripeWebhookRejectsTamperedSignatureAndAcceptsValidHmac razorpayWebhookRejectsTamperedSignatureAndAcceptsValidHmac ownerCanViewBillingAndStaffIsForbidden webhookUpgradesWorkspaceToProAndAllowsMoreThanFiveApps duplicateBillingWebhookIsIdempotent"`.
`SLICE 2 DONE — feat(billing,docs): add billing API, signed webhook, OpenAPI types, and D-129`

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "stripeWebhookRejectsTamperedSignatureAndAcceptsValidHmac razorpayWebhookRejectsTamperedSignatureAndAcceptsValidHmac ownerCanViewBillingAndStaffIsForbidden webhookUpgradesWorkspaceToProAndAllowsMoreThanFiveApps duplicateBillingWebhookIsIdempotent"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), all 5 test names `FOUND`, `OpenApiDriftTest` and `api:types` pass.

## Acceptance criteria
- [x] Switching `BILLING_PROVIDER` between `stub`, `stripe`, and `razorpay` requires only env var changes.
- [x] `V19` enables RLS on `billing_events` and `RlsLockdownTest` passes.
- [x] `FREE` enforces 5 active apps; `PRO` allows up to `PRO_MAX_APPS` (25).
- [x] Only `OWNER` accesses `/api/workspaces/{wid}/billing/**`; invalid webhook signatures return `400` and duplicates are idempotent.

## Risks and assumptions
- Stripe/Razorpay HTTP calls are isolated behind `BillingProvider` and tested with mock/HMAC unit tests so CI needs zero external keys or network calls.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Add `PLAN-0036` task log line, keep Phase 4 `IN PROGRESS`, set `Next task: PLAN-0037: Billing & plan frontend UI`.

---
## Execution report (executor fills)
- What was done:
  - **Slice 0:** Created `V19__billing.sql` adding `plan_tier`, `billing_status`, `billing_provider`, `billing_customer_id`, `billing_subscription_id`, `current_period_end` to `workspaces` and creating `billing_events` with `ENABLE ROW LEVEL SECURITY`. Added `BillingProperties`, updated `application.properties` and `.env.example` (secrets left blank), updated `WorkspaceLifecycleService` and `TestDbHelper` to delete `billing_events` before `workspaces`, and updated `AppStore`/`AppService` to enforce `FREE`/`PRO` active app limits dynamically.
  - **Slice 1:** Implemented `BillingProvider`, `BillingWebhookEvent`, `BillingNotConfiguredException`, `BillingProviderException`, `BillingWebhookVerificationException`, `HmacUtils` (`Mac` HMAC-SHA256 + `MessageDigest.isEqual`), `StubBillingProvider`, `StripeBillingProvider`, and `RazorpayBillingProvider` (using `java.net.http.HttpClient`, zero vendor SDKs), plus `BillingProviderTest`.
  - **Slice 2:** Implemented `BillingStore`, `BillingService`, `BillingController` (`GET /api/workspaces/{wid}/billing`, `POST .../checkout`, `POST .../portal`), `BillingWebhookController` (`POST /api/billing/webhook` raw-body), and `BillingExceptionHandler` (fixed-text error responses, zero `getMessage()`). Updated `SecurityConfig`, `EndpointSecurityMatrixTest`, added `BillingApiTest`, regenerated `docs/api/openapi.json` and `frontend/src/lib/api/schema.ts`, appended `D-129` verbatim to `README.md` §14.1, and updated `docs/STATUS.md`.
- Files changed (grouped by slice):
  - **Slice 0:**
    - `backend/src/main/resources/db/migration/V19__billing.sql`
    - `backend/src/main/java/com/followwise/billing/BillingProperties.java`
    - `backend/src/main/resources/application.properties`
    - `.env.example`
    - `backend/src/main/java/com/followwise/workspace/WorkspaceLifecycleService.java`
    - `backend/src/test/java/com/followwise/TestDbHelper.java`
    - `backend/src/main/java/com/followwise/app/AppStore.java`
    - `backend/src/main/java/com/followwise/app/AppService.java`
  - **Slice 1:**
    - `backend/src/main/java/com/followwise/billing/BillingProvider.java`
    - `backend/src/main/java/com/followwise/billing/BillingWebhookEvent.java`
    - `backend/src/main/java/com/followwise/billing/BillingWebhookVerificationException.java`
    - `backend/src/main/java/com/followwise/billing/BillingProviderException.java`
    - `backend/src/main/java/com/followwise/billing/BillingNotConfiguredException.java`
    - `backend/src/main/java/com/followwise/billing/HmacUtils.java`
    - `backend/src/main/java/com/followwise/billing/StubBillingProvider.java`
    - `backend/src/main/java/com/followwise/billing/StripeBillingProvider.java`
    - `backend/src/main/java/com/followwise/billing/RazorpayBillingProvider.java`
    - `backend/src/test/java/com/followwise/billing/BillingProviderTest.java`
  - **Slice 2:**
    - `backend/src/main/java/com/followwise/billing/BillingSummaryResponse.java`
    - `backend/src/main/java/com/followwise/billing/BillingSessionResponse.java`
    - `backend/src/main/java/com/followwise/billing/BillingWebhookResponse.java`
    - `backend/src/main/java/com/followwise/billing/BillingStore.java`
    - `backend/src/main/java/com/followwise/billing/BillingService.java`
    - `backend/src/main/java/com/followwise/billing/BillingController.java`
    - `backend/src/main/java/com/followwise/billing/BillingWebhookController.java`
    - `backend/src/main/java/com/followwise/billing/BillingExceptionHandler.java`
    - `backend/src/main/java/com/followwise/security/SecurityConfig.java`
    - `backend/src/test/java/com/followwise/security/EndpointSecurityMatrixTest.java`
    - `backend/src/test/java/com/followwise/billing/BillingApiTest.java`
    - `docs/api/openapi.json`
    - `frontend/src/lib/api/schema.ts`
    - `README.md`
    - `docs/STATUS.md`
    - `docs/plans/PLAN-0036-billing-backend.md`
- Commands run and results (no git commands):
  - `cd backend; mvn test "-Dtest=RlsLockdownTest,WorkspaceExportAndDeleteTest,AppApiTest"` -> exited 0 (`Tests run: 32, Failures: 0, Errors: 0, Skipped: 0`).
  - `cd backend; mvn test "-Dtest=BillingProviderTest,ConfigGuardTest"` -> exited 0 (`Tests run: 3, Failures: 0, Errors: 0, Skipped: 0`).
  - `cd backend; mvn test "-Dtest=OpenApiExportTest" "-Dopenapi.export=true"; if ($LASTEXITCODE -eq 0) { cd ../frontend; npm.cmd run api:types }` -> exited 0.
  - `bash scripts/verify.sh --names "stripeWebhookRejectsTamperedSignatureAndAcceptsValidHmac razorpayWebhookRejectsTamperedSignatureAndAcceptsValidHmac ownerCanViewBillingAndStaffIsForbidden webhookUpgradesWorkspaceToProAndAllowsMoreThanFiveApps duplicateBillingWebhookIsIdempotent"` -> exited 0:
    - `== static checks ==`: all `PASS` (`branch: plan-0036`)
    - `== required test names ==`: all 5 `FOUND` (`stripeWebhookRejectsTamperedSignatureAndAcceptsValidHmac`, `razorpayWebhookRejectsTamperedSignatureAndAcceptsValidHmac`, `ownerCanViewBillingAndStaffIsForbidden`, `webhookUpgradesWorkspaceToProAndAllowsMoreThanFiveApps`, `duplicateBillingWebhookIsIdempotent`)
    - `== backend tests ==`: `[INFO] Tests run: 441, Failures: 0, Errors: 0, Skipped: 0`, `PASS backend suite green`
    - `== frontend ==`: `PASS lint`, `PASS typecheck`, `Tests 137 passed (137)`, `PASS frontend tests`, `PASS build`, `WARN schema.ts differs from generated (commit it or regenerate)` (uncommitted `schema.ts` updated by `api:types`)
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan: None.
- Follow-ups or new risks: None.
