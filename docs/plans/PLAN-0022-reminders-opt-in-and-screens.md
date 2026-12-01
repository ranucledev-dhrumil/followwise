# PLAN-0022: Reminders — per-app opt-in (backend) and screens

Status: APPROVED        <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Phase 2, step 2e
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: (model that executed)
Branch: plan-0022 (created by the founder; AI models run no git)

## Goal
Add per-app owner opt-in for reminders (`V12` migration, `AppRecord`/`AppResponse`, `ReminderEngineService` gate, and owner-only enable/disable endpoints), re-export OpenAPI & `schema.ts`, and build the Reminders preview/history/opt-in screen plus Party pause/resume controls.

## Out of scope
- Onboarding, sample data, mobile/a11y polish, legal pages (`PLAN-0023`)
- Enabling `REMINDERS_ENABLED=true` in production (stays `false` until founder decides)
- Portal or staff invitation screens
- New dependencies or changes to `AGENTS.md` / `.env.example`

## Inputs
- `README.md` §14.1: `D-101`–`D-110` (reminder engine, preview, pause/resume, history), `D-117`–`D-119`
- `docs/plans/decisions/PLAN-0022-decisions.md` (append `D-122` verbatim to `README.md` §14.1)
- `backend/src/main/java/com/followwise/app/{AppStore,AppRecord,AppResponse,AppSummaryResponse}.java`
- `backend/src/main/java/com/followwise/reminder/{ReminderController,ReminderEngineService}.java`
- `frontend/src/lib/api/{http,schema,apps,index}.ts`, `frontend/src/lib/{format,nav}.ts`
- `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `backend/src/main/resources/db/migration/V12__app_reminders_opt_in.sql` | create | Add `reminders_enabled boolean not null default false` to `apps` |
| `backend/src/main/java/com/followwise/app/AppStore.java` | change | Read/update `reminders_enabled` in `AppRecord` and queries |
| `backend/src/main/java/com/followwise/app/AppResponse.java` | change | Include `boolean remindersEnabled` |
| `backend/src/main/java/com/followwise/app/AppSummaryResponse.java` | change | Include `boolean remindersEnabled` |
| `backend/src/main/java/com/followwise/app/AppService.java` | change | Pass `remindersEnabled` into `AppResponse`/`AppSummaryResponse` |
| `backend/src/main/java/com/followwise/reminder/ReminderEngineService.java` | change | Skip non-dry-run when `!app.remindersEnabled()` |
| `backend/src/main/java/com/followwise/reminder/ReminderController.java` | change | Add `POST .../reminders/enable` and `POST .../reminders/disable` (OWNER only) |
| `backend/src/main/java/com/followwise/reminder/ReminderOptInResponse.java` | create | Record `{ boolean remindersEnabled }` |
| `backend/src/test/java/com/followwise/reminder/ReminderOptInTest.java` | create | Test default false, non-dry-run skipped when app opt-in false, owner enable/disable, STAFF 403, non-member 404, archived app 409 |
| `docs/api/openapi.json` | regenerate | Run `OpenApiExportTest -Dopenapi.export=true` |
| `frontend/src/lib/api/schema.ts` | regenerate | Run `npm.cmd run api:types` |
| `frontend/src/lib/api/reminders.ts` | create | Typed wrappers: `getReminderPreview`, `listReminderEvents`, `pausePartyReminders`, `resumePartyReminders`, `enableAppReminders`, `disableAppReminders` |
| `frontend/src/lib/api/index.ts` | change | Re-export `reminders.ts` |
| `frontend/src/lib/api/wrappers.test.ts` | change | Tests for all 6 reminder wrappers |
| `frontend/src/lib/nav.ts` | change | Add `"reminders"` to `DEFAULT_IMPLEMENTED_SCREENS` and `buildAppNavItems` |
| `frontend/src/app/app/__tests__/AppShell.test.tsx` | change | Assert Reminders nav item appears |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/reminders/page.tsx` | create | Owner opt-in toggle, global-off notice, Preview list, History list with status filter & pagination |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx` | change | Add Pause / Resume Reminders button (`expectedVersion`, `409 stale_version` refresh) |
| `frontend/src/app/app/__tests__/RemindersPage.test.tsx` | create | Opt-in toggle (OWNER vs STAFF), preview items & flags, history filter & states |
| `frontend/src/app/app/__tests__/PartyReminders.test.tsx` | create | Pause & resume party reminders (`expectedVersion`, `409 stale_version`) |
| `README.md` | change | Append `D-122` verbatim from `PLAN-0022-decisions.md` |
| `docs/STATUS.md` | change | Tick `2e`, set `Next task` to `PLAN-0023: onboarding, polish, legal pages (Phase 2, step 2f)` |

## Steps

### Slice 0 — Backend: V12 migration, per-app opt-in gate, and endpoints
1. Create `backend/src/main/resources/db/migration/V12__app_reminders_opt_in.sql`:
   `ALTER TABLE apps ADD COLUMN reminders_enabled BOOLEAN NOT NULL DEFAULT FALSE;`
2. Update `AppStore.java` (and `AppRecord`), `AppResponse.java`, `AppSummaryResponse.java`, and `AppService.java` to read and expose `remindersEnabled`, plus `AppStore.setRemindersEnabled(workspaceId, appId, enabled)`.
3. In `ReminderEngineService.java` (`processApp`), after `if (!dryRun)` checks `reminderProperties.isRemindersEnabled()` and loads `app` (and checks `!app.isArchived()`), if `!dryRun && !app.remindersEnabled()` return an empty `ReminderProcessResult` with `remindersEnabled = false` and write nothing.
4. In `ReminderController.java`, add `POST /reminders/enable` and `POST /reminders/disable` returning `ReminderOptInResponse`: check `MANAGE_APP` (OWNER only; STAFF 403, non-member 404), check app exists (404) and not archived (409 `app_archived`), update `reminders_enabled`.
5. Write `ReminderOptInTest.java` covering all required cases below.
6. Regenerate OpenAPI & frontend types:
   `cd backend && mvn test "-Dtest=OpenApiExportTest" "-Dopenapi.export=true"`
   `cd frontend && npm.cmd run api:types`

**Check**: `cd backend && mvn test` green; `cd backend && mvn test "-Dtest=OpenApiDriftTest"` exits 0.

### Slice 1 — Frontend API wrappers and nav
7. Create `frontend/src/lib/api/reminders.ts` with `getReminderPreview`, `listReminderEvents`, `pausePartyReminders`, `resumePartyReminders`, `enableAppReminders`, `disableAppReminders` using `requestJson` and `schema.ts` types. Re-export from `index.ts`. Add tests in `wrappers.test.ts`.
8. Update `frontend/src/lib/nav.ts` to add `"reminders"` to `DEFAULT_IMPLEMENTED_SCREENS` and add the Reminders nav item in `buildAppNavItems`. Update `AppShell.test.tsx`.

**Check**: `cd frontend && npm.cmd run test -- wrappers AppShell` green; `npm.cmd run typecheck` exits 0.

### Slice 2 — Reminders page and Party pause/resume
9. Create `frontend/src/app/app/w/[workspaceId]/apps/[appId]/reminders/page.tsx`:
   - Load `getApp(wsId, appId)`, `getMe()`, `getReminderPreview(wsId, appId)`, and `listReminderEvents(wsId, appId, { status, page, size: 20 })`.
   - Show per-app opt-in card: current status (`Enabled` / `Disabled`), OWNER-only Enable/Disable button (`enableAppReminders`/`disableAppReminders`, disabled while pending), and a clear notice when global `preview.remindersEnabled === false`.
   - Render Preview section (with `blockedByBacklog`/`capReached`/`scanLimitReached` notices, `partyDisplayName`, `ruleId`, `messageKey`, `scheduledFor` via `formatDate`, `status`/`skipReason` badge with icon + text).
   - Render History section with `status` filter (`""`, `QUEUED`, `SKIPPED`), pagination, `Skeleton` loading, `EmptyState`, `ErrorState` with retry.
10. In `parties/[partyType]/[partyId]/page.tsx`, add a Reminders card showing `party.remindersPaused` (icon + text) and a Pause / Resume button (`pausePartyReminders` / `resumePartyReminders` sending `expectedVersion: party.version`, disabling while pending, handling `409 stale_version` with Refresh).
11. Write `RemindersPage.test.tsx` and `PartyReminders.test.tsx`. Append `D-122` to `README.md` §14.1 verbatim and update `docs/STATUS.md`.

**Check**: `bash scripts/verify.sh --names "ReminderOptInTest enableAppReminders pausePartyReminders RemindersPage PartyReminders"` exits 0 (`RESULT: ALL CHECKS PASSED`).

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "ReminderOptInTest enableAppReminders pausePartyReminders RemindersPage PartyReminders"`
- `cd frontend && npm.cmd run api:types` leaves no diff
- `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

### Required test list
| Suite | Key cases |
|---|---|
| `ReminderOptInTest.java` | New app defaults `remindersEnabled=false`; `processApp(dryRun=false)` queues nothing when `app.remindersEnabled=false`; OWNER enable/disable toggles flag; STAFF gets 403; non-member gets 404; archived app gets 409 `app_archived` |
| `wrappers.test.ts` | `getReminderPreview`, `listReminderEvents`, `pausePartyReminders`, `resumePartyReminders`, `enableAppReminders`, `disableAppReminders` |
| `AppShell.test.tsx` | Reminders nav item appears |
| `RemindersPage.test.tsx` | OWNER sees enable/disable toggle and calls `enableAppReminders`/`disableAppReminders`; STAFF sees status without toggle; global-off notice when `remindersEnabled=false`; preview items & history filter (`QUEUED`/`SKIPPED`) |
| `PartyReminders.test.tsx` | Pause & resume send `expectedVersion`, update `remindersPaused`, handle 409 `stale_version` |

## Acceptance criteria
- [ ] `V12__app_reminders_opt_in.sql` adds `reminders_enabled boolean not null default false`
- [ ] `ReminderEngineService` never queues reminders when `!app.remindersEnabled()`
- [ ] Only OWNER can enable/disable per-app reminders (STAFF 403, non-member 404, archived 409)
- [ ] `OpenApiDriftTest` and `api:types` pass with committed `openapi.json` and `schema.ts`
- [ ] `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

## Risks and assumptions
- Production remains safe because `REMINDERS_ENABLED=false` globally AND all existing/new apps default `reminders_enabled=false`.

## Decisions needed (planner fills; leave empty if none)

## STATUS.md update (executor does this)
- Tick `[x] 2e. Reminders: per-app opt-in and screens (PLAN-0022)`
- Set `Current step` to `2e complete`
- Set `Next task` to `PLAN-0023: onboarding, polish, legal pages (Phase 2, step 2f)`
- Add task log line: `| <real-date> | PLAN-0022: reminders opt-in and screens (Phase 2, step 2e) | <model> | Done |`

---
## Execution report (executor fills)
- What was done:
- Files changed (grouped by slice):
- Commands run and results (no git commands):
- Deviations from the plan:
- Follow-ups or new risks:

---
## Decision references
- D-101 to D-110: Reminder engine, preview, pause/resume, history
- D-117 to D-119: Typed API layer, nav, UI states
- D-122: Per-app reminder opt-in (`V12`)
