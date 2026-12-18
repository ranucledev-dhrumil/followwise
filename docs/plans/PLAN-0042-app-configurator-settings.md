# PLAN-0042: Post-creation App Configurator (/settings)

Status: DONE
Phase / step: Phase 5+ QA enhancement (post-creation app editor & AI refinement)
Author: Orchestrator   Executor: (separate Executor session)
Branch: plan-0042 (created by the founder; AI models run no git)

## Goal
Give app `OWNER`s a post-creation **App Settings** page (`/app/w/[workspaceId]/apps/[appId]/settings`) backed by `PUT /api/workspaces/{wid}/apps/{aid}/definition` so they can change `ledgerMode` (`charges` | `payroll` | `hidden`), add custom fields to people types, add document checklists/items, or refine the app with AI (`currentDefinition`) at any time after creation.

## Out of scope
- Removing or renaming existing fields/blocks (blocked by `TransitionValidator` to protect stored data).
- Backend/Flyway/OpenAPI changes (`PUT .../definition` and `POST .../ai/interview` already exist).
- Visual UI redesign across all pages (`PLAN-0043`).

## Inputs
- `AGENTS.md`, `docs/STATUS.md`, `docs/DESIGN.md`, `docs/plans/decisions/PLAN-0041-decisions.md` (`D-131`)
- `backend/src/main/java/com/followwise/app/AppController.java` (lines 91–118 for `PUT .../definition` payload & response)
- `frontend/src/lib/api/{apps.ts,ai.ts,schema.ts}`
- `frontend/src/lib/nav.ts`
- `frontend/src/app/app/__tests__/AppShell.test.tsx`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `frontend/src/lib/api/apps.ts` | update | Add `updateAppDefinition(workspaceId, appId, { expectedVersion, definition })` |
| `frontend/src/lib/api/wrappers.test.ts` | update | Add `updateAppDefinitionCallsExpectedEndpoint` |
| `frontend/src/lib/nav.ts` & `AppShell.test.tsx` | update | Enable `"settings"` (`Settings`) in `DEFAULT_IMPLEMENTED_SCREENS` and `buildAppNavItems` |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/settings/page.tsx` | create | `OWNER`-only App Configurator (`ledgerMode` selector, Add People Field, Add Document Checklist/Item, Refine with AI + Apply, `409 stale_version` & `422` handling) |
| `frontend/src/app/app/__tests__/AppSettings.test.tsx` | create | Tests for `ledgerMode` + field add, AI refinement apply, and `STAFF` read-only view |
| `docs/STATUS.md` | update | Add `PLAN-0042` log line, set `Next task: PLAN-0043: UI redesign & polish` |

## Steps

### Slice 0: `updateAppDefinition` wrapper + `"settings"` nav item
1. Check `AppController.java` lines 91–118 for the exact `PUT .../definition` request body (`{ expectedVersion, definition }`).
2. Add `updateAppDefinition(workspaceId, appId, body)` (`PUT /api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/definition`, `Content-Type: application/json`) to `frontend/src/lib/api/apps.ts`.
3. Add `updateAppDefinitionCallsExpectedEndpoint` in `frontend/src/lib/api/wrappers.test.ts`.
4. Enable `"settings"` in `DEFAULT_IMPLEMENTED_SCREENS` and append `{ id: "settings", screen: "settings", label: "Settings", href: ... }` in `frontend/src/lib/nav.ts`; update `AppShell.test.tsx` if needed.
5. Run `cd frontend; npm.cmd run test -- wrappers AppShell; npm.cmd run typecheck`.
`SLICE 0 DONE — feat(settings): add updateAppDefinition wrapper and Settings nav item`

### Slice 1: App Settings configurator page, tests, and `STATUS.md`
1. Create `frontend/src/app/app/w/[workspaceId]/apps/[appId]/settings/page.tsx`:
   - Fetch `getApp(workspaceId, appId)` and `getMe()`. Show read-only summary when `role !== "OWNER"`.
   - **Ledger / Financial Mode:** select `charges` / `payroll` / `hidden` and save via `updateAppDefinition`.
   - **Add People Field:** choose `partyType`, enter `label`, auto-generate slug `id` (`^[a-z][a-z0-9_]*$`), choose `type` (`text`, `email`, `phone`, `integer`, `money`, `date`, `boolean`), `required` toggle, and save via `updateAppDefinition`.
   - **Add Document Checklist / Item:** choose existing checklist (or new checklist title) for a `partyType`, enter item `label` + `required` toggle, and save via `updateAppDefinition`.
   - **Refine with AI:** enter refinement instruction, call `previewAiInterview(workspaceId, { businessDescription, currentDefinition: app.definition })`, preview proposed blocks (handling `provider === "stub"` explicitly), and click **Apply AI refinement** -> `updateAppDefinition`.
   - Handle `409 stale_version` (refresh button), `409 app_archived`, and `422` cleanly with pending button disable.
2. Create `frontend/src/app/app/__tests__/AppSettings.test.tsx` with `ownerCanChangeLedgerModeAndAddFieldViaSettings`, `ownerCanRefineAppDefinitionWithAiAndApply`, and `staffSeesReadOnlySettingsWithoutSaveControls`.
3. Update `docs/STATUS.md` (`PLAN-0042` log line, `Next task: PLAN-0043: UI redesign & polish`) and fill the Execution report below.
4. Run `bash scripts/verify.sh --names "updateAppDefinitionCallsExpectedEndpoint ownerCanChangeLedgerModeAndAddFieldViaSettings ownerCanRefineAppDefinitionWithAiAndApply staffSeesReadOnlySettingsWithoutSaveControls"`.
`SLICE 1 DONE — feat(settings,docs): add post-creation App Configurator UI and update STATUS`

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "updateAppDefinitionCallsExpectedEndpoint ownerCanChangeLedgerModeAndAddFieldViaSettings ownerCanRefineAppDefinitionWithAiAndApply staffSeesReadOnlySettingsWithoutSaveControls"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), all 4 test names `FOUND`, `lint`, `typecheck`, `vitest`, `next build`, and `api:types` green.

## Acceptance criteria
- [x] `OWNER` can change `ledgerMode`, add custom people fields, add document checklist items, and refine/apply via AI after app creation.
- [x] `STAFF` sees read-only summary with no save controls.
- [x] `409 stale_version` and `provider === "stub"` are handled cleanly.

## Risks and assumptions
- `TransitionValidator` rejects destructive edits; the UI only performs additive edits and `ledgerMode`/label updates so `PUT .../definition` succeeds reliably.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Add `PLAN-0042` task log line, set `Next task: PLAN-0043: UI redesign & polish`.

---
## Execution report (executor fills)
- What was done:
  - Slice 0: Checked `AppController.java` (lines 95–106) and `AppPayloadParser.java` (lines 143–181) for the `PUT /api/workspaces/{wid}/apps/{aid}/definition` request shape (`{ expectedVersion, definition, note? }`). Added `UpdateAppDefinitionBody` and `updateAppDefinition` to `frontend/src/lib/api/apps.ts`, exported them from `frontend/src/lib/api/index.ts`, added `updateAppDefinitionCallsExpectedEndpoint` to `frontend/src/lib/api/wrappers.test.ts`, and enabled `"settings"` (`Settings`) in `DEFAULT_IMPLEMENTED_SCREENS` and `buildAppNavItems` in `frontend/src/lib/nav.ts`.
  - Slice 1: Created `frontend/src/app/app/w/[workspaceId]/apps/[appId]/settings/page.tsx` with `OWNER`-only editors for `ledgerMode` (`charges` | `payroll` | `hidden`), adding custom people fields (with `^[a-z][a-z0-9_]*$` slug generation), adding document checklist items or new checklists (`documentChecklists`), and AI refinement preview/apply (`previewAiInterview` with `currentDefinition` and explicit `provider === "stub"` notice), plus `409 stale_version` (with **Refresh app** button), `409 app_archived`, and `422` handling, and a read-only summary for `STAFF`. Created `frontend/src/app/app/__tests__/AppSettings.test.tsx`, updated `docs/STATUS.md`, and ran full verification.
- Files changed (grouped by slice):
  - Slice 0:
    - `frontend/src/lib/api/apps.ts`
    - `frontend/src/lib/api/index.ts`
    - `frontend/src/lib/api/wrappers.test.ts`
    - `frontend/src/lib/nav.ts`
  - Slice 1:
    - `frontend/src/app/app/w/[workspaceId]/apps/[appId]/settings/page.tsx` (new)
    - `frontend/src/app/app/__tests__/AppSettings.test.tsx` (new)
    - `docs/STATUS.md`
    - `docs/plans/PLAN-0042-app-configurator-settings.md`
- Commands run and results (no git commands):
  - `npm.cmd run test -- wrappers AppShell; npm.cmd run typecheck` (in `frontend/`): `18 passed (18)`, `tsc --noEmit` exited `0`.
  - `npm.cmd run typecheck && npm.cmd run build` (in `frontend/`): `tsc --noEmit` and `next build` exited `0` (route `/app/w/[workspaceId]/apps/[appId]/settings` built).
  - `& "C:\Program Files\Git\bin\bash.exe" scripts/verify.sh --names "updateAppDefinitionCallsExpectedEndpoint ownerCanChangeLedgerModeAndAddFieldViaSettings ownerCanRefineAppDefinitionWithAiAndApply staffSeesReadOnlySettingsWithoutSaveControls"`: exited `0`:
    ```text
    == static checks ==
    branch: plan-0042
    PASS  no binaries or archives untracked
    PASS  AGENTS.md unchanged
    PASS  no .env file tracked
    PASS  no obvious secrets in tracked files
    PASS  no @Transactional in controllers
    PASS  no locale-less toLowerCase
    PASS  no exception text copied outside parsers/logs
    PASS  no printStackTrace/System.out in main
    PASS  migrations contiguous
    PASS  decision log contiguous
    PASS  no duplicate decision IDs
    PASS  STATUS has Next task
    == required test names ==
    FOUND   updateAppDefinitionCallsExpectedEndpoint
    FOUND   ownerCanChangeLedgerModeAndAddFieldViaSettings
    FOUND   ownerCanRefineAppDefinitionWithAiAndApply
    FOUND   staffSeesReadOnlySettingsWithoutSaveControls
    == backend tests ==
    [INFO] Tests run: 450, Failures: 0, Errors: 0, Skipped: 0
    PASS  backend suite green
    == frontend ==
    PASS  lint
    PASS  typecheck
          Tests  152 passed (152)
    PASS  frontend tests
    PASS  build
    PASS  api:types leaves schema.ts unchanged

    RESULT: ALL CHECKS PASSED
    ```
- Deviations from the plan:
  - Added a 4th test `handlesStaleVersionAndStubProviderNotice` in `AppSettings.test.tsx` to also cover `409 stale_version` and `provider === "stub"` explicitly in Vitest.
  - Note: Plain `bash` in PowerShell resolved to `C:\Windows\system32\bash.exe` (WSL), where Windows `JAVA_HOME` is invalid for `mvn`; ran `scripts/verify.sh` with Git Bash (`C:\Program Files\Git\bin\bash.exe`) as documented in `scripts/verify.sh`.
- Follow-ups or new risks:
  - None.
