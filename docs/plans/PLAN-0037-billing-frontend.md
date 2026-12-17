# PLAN-0037: Billing & plan frontend UI (closes Phase 4 / 0.5.0)

Status: DONE 
Phase / step: Phase 4, step 4b (Billing & subscription plans frontend)
Author: Orchestrator   Executor: Gemini 4 Hydrogen
Branch: plan-0037 (created by the founder; AI models run no git)

## Goal
Add typed billing API wrappers, an `OWNER`-only Plan & Billing card on `/app/w/[workspaceId]` (showing `FREE`/`PRO` tier, active app usage, Upgrade to Pro checkout redirect, and Manage Billing portal redirect), an upgrade link on `409 limit_exceeded` in `/app/w/[workspaceId]/new`, and close Phase 4 (`0.5.0`) in `docs/STATUS.md`.

## Out of scope
- Any backend, Flyway, or OpenAPI changes (`PLAN-0036` is complete).
- Showing billing controls to `STAFF` or `PORTAL_USER`.

## Inputs
- `AGENTS.md`, `docs/STATUS.md`, `docs/DESIGN.md`, `docs/plans/decisions/PLAN-0036-decisions.md` (`D-129`)
- `frontend/src/lib/api/{http.ts,index.ts,schema.ts}`
- `frontend/src/app/app/w/[workspaceId]/page.tsx` and `frontend/src/app/app/w/[workspaceId]/new/page.tsx`
- `frontend/src/app/app/__tests__/{AppList.test.tsx,AppNew.test.tsx}`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `frontend/src/lib/api/billing.ts` | create | Typed wrappers: `getBilling(workspaceId)`, `createBillingCheckout(workspaceId)`, `createBillingPortal(workspaceId)` |
| `frontend/src/lib/api/index.ts` | update | Re-export `billing.ts` |
| `frontend/src/lib/api/wrappers.test.ts` | update | Add `billingWrappersCallExpectedEndpoints` |
| `frontend/src/components/shared/WorkspaceBillingCard.tsx` | create | `OWNER`-only Plan & Billing card (`FREE`/`PRO` badge with icon+text, `activeApps / maxActiveApps`, Upgrade to Pro & Manage Billing buttons with pending disable) |
| `frontend/src/app/app/w/[workspaceId]/page.tsx` | update | Render `WorkspaceBillingCard` when `isOwner` (non-blocking fetch so existing `AppList.test.tsx` mocks stay green); add `"tutor-class-manager"` to `TEMPLATE_LABELS` |
| `frontend/src/app/app/w/[workspaceId]/new/page.tsx` | update | On `409 limit_exceeded`, show plain-words limit message with a link back to `/app/w/[workspaceId]` to upgrade to Pro |
| `frontend/src/app/app/__tests__/WorkspaceBilling.test.tsx` | create | Tests for `WorkspaceBillingCard` & limit prompt (`ownerSeesPlanUsageAndStartsUpgradeCheckout`, `staffDoesNotSeeBillingCard`, `appLimitExceededShowsUpgradeLink`) |
| `docs/STATUS.md` | update | Mark Phase 4 `DONE`, set `Product version: 0.5.0`, `Current phase: Phase 5: AI interview`, `PLAN-0037` log line, `Next task: PLAN-0038: AI interview (App Definition generator)` |

## Steps

### Slice 0: Typed billing wrappers + unit tests
1. Create `frontend/src/lib/api/billing.ts` using `schema.ts` types and `requestJson`:
   - `getBilling(workspaceId)` -> `GET /api/workspaces/${encodeURIComponent(workspaceId)}/billing`
   - `createBillingCheckout(workspaceId)` -> `POST /api/workspaces/${encodeURIComponent(workspaceId)}/billing/checkout`
   - `createBillingPortal(workspaceId)` -> `POST /api/workspaces/${encodeURIComponent(workspaceId)}/billing/portal`
2. Re-export from `frontend/src/lib/api/index.ts`.
3. Add `billingWrappersCallExpectedEndpoints` in `frontend/src/lib/api/wrappers.test.ts`.
4. Run `cd frontend; npm.cmd run test -- wrappers; npm.cmd run typecheck`.
`SLICE 0 DONE — feat(billing): add typed billing API wrappers`

### Slice 1: `WorkspaceBillingCard`, `new/page.tsx` upgrade prompt, tests, and `STATUS.md`
1. Create `frontend/src/components/shared/WorkspaceBillingCard.tsx`:
   - Fetches `getBilling(workspaceId)` on mount; fails silently if unmocked/unavailable on initial mount (or shows clean error on explicit retry), and renders `Plan` (`Free` / `Pro` icon+text badge), `Apps used` (`activeApps / maxActiveApps`), `Billing status`, and **Upgrade to Pro** (`createBillingCheckout`, shown on `FREE`) or **Manage billing** (`createBillingPortal`, shown when `portalAvailable` is true). Disables buttons while pending; validates returned URL starts with `http://`, `https://`, or `/` before navigating.
2. Render `<WorkspaceBillingCard workspaceId={workspaceId} />` only when `isOwner` in `frontend/src/app/app/w/[workspaceId]/page.tsx`, and add `"tutor-class-manager": "Tutor / Class Manager"` to `TEMPLATE_LABELS`.
3. Update `frontend/src/app/app/w/[workspaceId]/new/page.tsx`: when `createApp` fails with `409` / `limit_exceeded`, render a clear upgrade link to `/app/w/${workspaceId}` alongside the plain-words message.
4. Create `frontend/src/app/app/__tests__/WorkspaceBilling.test.tsx` with `ownerSeesPlanUsageAndStartsUpgradeCheckout`, `staffDoesNotSeeBillingCard`, and `appLimitExceededShowsUpgradeLink`.
5. Update `docs/STATUS.md` (Phase 4 `DONE`, `Product version: 0.5.0`, `Current phase: Phase 5: AI interview`, `PLAN-0037` log line, `Next task: PLAN-0038: AI interview (App Definition generator)`) and fill the Execution report below.
6. Run `bash scripts/verify.sh --names "billingWrappersCallExpectedEndpoints ownerSeesPlanUsageAndStartsUpgradeCheckout staffDoesNotSeeBillingCard appLimitExceededShowsUpgradeLink"`.
`SLICE 1 DONE — feat(billing,docs): add WorkspaceBillingCard, upgrade prompt, and close Phase 4 (0.5.0)`

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "billingWrappersCallExpectedEndpoints ownerSeesPlanUsageAndStartsUpgradeCheckout staffDoesNotSeeBillingCard appLimitExceededShowsUpgradeLink"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), all 4 test names `FOUND`, `lint`, `typecheck`, `vitest`, `next build`, and `api:types` green.

## Acceptance criteria
- [x] `OWNER` sees Plan & Billing card with app usage and Upgrade/Manage actions; `STAFF` and `PORTAL_USER` do not.
- [x] Creating an app when `FREE` limit is reached shows a clear upgrade link.
- [x] `STATUS.md` marks Phase 4 `DONE` (`0.5.0`).

## Risks and assumptions
- Existing `AppList.test.tsx` does not mock `getBilling`; keeping `WorkspaceBillingCard` self-contained and non-blocking preserves all existing tests.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Mark Phase 4 `DONE`, set `Product version: 0.5.0`, `Current phase: Phase 5: AI interview`, add `PLAN-0037` log line, set `Next task: PLAN-0038: AI interview (App Definition generator)`.

---
## Execution report (executor fills)
- What was done:
  - **Slice 0:** Created `frontend/src/lib/api/billing.ts` (`getBilling`, `createBillingCheckout`, `createBillingPortal`), re-exported from `frontend/src/lib/api/index.ts`, and added `billingWrappersCallExpectedEndpoints` in `frontend/src/lib/api/wrappers.test.ts`.
  - **Slice 1:** Created `frontend/src/components/shared/WorkspaceBillingCard.tsx` (non-blocking `getBilling` on mount, icon+text `Free`/`Pro` badge, `activeAppsCount / maxActiveApps`, `Upgrade to Pro` and `Manage billing` actions with safe redirect URL validation and pending disable), wired it for `OWNER` in `frontend/src/app/app/w/[workspaceId]/page.tsx` (plus `"tutor-class-manager"` in `TEMPLATE_LABELS`), added the `409 limit_exceeded` upgrade link in `frontend/src/app/app/w/[workspaceId]/new/page.tsx`, added `frontend/src/app/app/__tests__/WorkspaceBilling.test.tsx`, and updated `docs/STATUS.md` (`0.5.0`, Phase 4 `DONE`, `Current phase: Phase 5: AI interview`, `Next task: PLAN-0038: AI interview (App Definition generator)`).
- Files changed (grouped by slice):
  - **Slice 0:**
    - `frontend/src/lib/api/billing.ts`
    - `frontend/src/lib/api/index.ts`
    - `frontend/src/lib/api/wrappers.test.ts`
  - **Slice 1:**
    - `frontend/src/components/shared/WorkspaceBillingCard.tsx`
    - `frontend/src/app/app/w/[workspaceId]/page.tsx`
    - `frontend/src/app/app/w/[workspaceId]/new/page.tsx`
    - `frontend/src/app/app/__tests__/WorkspaceBilling.test.tsx`
    - `docs/STATUS.md`
    - `docs/plans/PLAN-0037-billing-frontend.md`
- Commands run and results (no git commands):
  - `cd frontend; npm.cmd run test -- wrappers --run; if ($LASTEXITCODE -eq 0) { npm.cmd run typecheck }` -> exited 0 (`Test Files 1 passed (1)`, `Tests 12 passed (12)`, `tsc --noEmit` clean).
  - `bash scripts/verify.sh --names "billingWrappersCallExpectedEndpoints ownerSeesPlanUsageAndStartsUpgradeCheckout staffDoesNotSeeBillingCard appLimitExceededShowsUpgradeLink"` -> exited 0:
    - `== static checks ==`: all `PASS` (`branch: plan-0037`)
    - `== required test names ==`: all 4 `FOUND` (`billingWrappersCallExpectedEndpoints`, `ownerSeesPlanUsageAndStartsUpgradeCheckout`, `staffDoesNotSeeBillingCard`, `appLimitExceededShowsUpgradeLink`)
    - `== backend tests ==`: `[INFO] Tests run: 441, Failures: 0, Errors: 0, Skipped: 0`, `PASS backend suite green`
    - `== frontend ==`: `PASS lint`, `PASS typecheck`, `Tests 141 passed (141)`, `PASS frontend tests`, `PASS build`, `PASS api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan: None.
- Follow-ups or new risks: None.
