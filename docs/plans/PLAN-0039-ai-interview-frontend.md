# PLAN-0039: AI interview frontend wizard (closes Phase 5 / 0.6.0)

Status: DONE 
Phase / step: Phase 5, step 5b (AI interview frontend wizard)
Author: Orchestrator   Executor: Gemini 4 Hydrogen
Branch: plan-0039 (created by the founder; AI models run no git)

## Goal
Add typed AI interview & custom-app API wrappers, a preview-first `AiInterviewPanel` ("Describe your business with AI", follow-up refinement, readable block preview, and "Create app from preview") integrated as an optional mode on `/app/w/[workspaceId]/new`, and close Phase 5 (`0.6.0`) in `docs/STATUS.md`.

## Out of scope
- Any backend, Flyway, or OpenAPI changes (`PLAN-0038` is complete).
- Changing the default template-picker initial mode on `/app/w/[workspaceId]/new` (existing `AppNew.test.tsx` tests must stay untouched and green).

## Inputs
- `AGENTS.md`, `docs/STATUS.md`, `docs/DESIGN.md`, `docs/plans/decisions/PLAN-0038-decisions.md` (`D-130`)
- `frontend/src/lib/api/{http.ts,index.ts,schema.ts,apps.ts}`
- `frontend/src/app/app/w/[workspaceId]/new/page.tsx`
- `frontend/src/app/app/__tests__/AppNew.test.tsx`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `frontend/src/lib/api/ai.ts` | create | Typed wrappers: `previewAiInterview(workspaceId, body)` (`POST .../ai/interview`) and `createCustomApp(workspaceId, body)` (`POST .../apps/custom`) |
| `frontend/src/lib/api/index.ts` | update | Re-export `ai.ts` |
| `frontend/src/lib/api/wrappers.test.ts` | update | Add `aiWrappersCallExpectedEndpoints` |
| `frontend/src/components/shared/AiInterviewPanel.tsx` | create | AI interview wizard: business description input, Generate preview, follow-up questions + Refine, readable summary of proposed blocks (`partyTypes`, `recordTypes`, `chargeSchedules`, `documentChecklists`, `reminderRules`, `widgets`), fallback notice, and Create app from preview (with `409 limit_exceeded` upgrade link & pending disable) |
| `frontend/src/app/app/w/[workspaceId]/new/page.tsx` | update | Add mode switcher (`Choose a template` default vs `Describe your business (AI)`) rendering `AiInterviewPanel` |
| `frontend/src/app/app/__tests__/AiInterview.test.tsx` | create | Component tests (`aiInterviewGeneratesPreviewRefinesAndCreatesCustomApp`, `aiInterviewHandlesUnavailableAndLimitExceeded`) |
| `docs/STATUS.md` | update | Mark Phase 5 `DONE`, set `Product version: 0.6.0`, `Current phase: Phase 6: Growth features`, `PLAN-0039` log line, `Next task: PLAN-0040: Phase 6 growth features` |

## Steps

### Slice 0: Typed AI & custom-app wrappers + unit tests
1. Create `frontend/src/lib/api/ai.ts` using `schema.ts` types and `requestJson`:
   - `previewAiInterview(workspaceId, body)` -> `POST /api/workspaces/${encodeURIComponent(workspaceId)}/ai/interview`
   - `createCustomApp(workspaceId, body)` -> `POST /api/workspaces/${encodeURIComponent(workspaceId)}/apps/custom`
2. Re-export from `frontend/src/lib/api/index.ts`.
3. Add `aiWrappersCallExpectedEndpoints` in `frontend/src/lib/api/wrappers.test.ts`.
4. Run `cd frontend; npm.cmd run test -- wrappers; npm.cmd run typecheck`.
`SLICE 0 DONE — feat(ai): add typed AI interview and custom app API wrappers`

### Slice 1: `AiInterviewPanel`, `new/page.tsx` mode toggle, tests, and `STATUS.md` (`0.6.0`)
1. Create `frontend/src/components/shared/AiInterviewPanel.tsx`:
   - Textarea for business description (1–4000 chars), **Generate preview** button (disabled while pending).
   - Displays readable preview of `definition` (party types, record types, charge schedules, document checklists, reminder rules, widgets) + neutral notice when `usedFallback === true`.
   - Displays `followUpQuestions` with answer inputs and **Refine preview** button (passes `answers` + `currentDefinition`).
   - App name input (pre-filled from `definition.name`, validated 1–100 chars, no control chars or `<>`) + timezone selector + **Create app from preview** button calling `createCustomApp(...)` -> `router.push("/app/w/${workspaceId}/apps/${app.id}")`, handling `409 limit_exceeded` with an upgrade link to `/app/w/${workspaceId}` and `503`/`429` cleanly.
2. Add mode toggle buttons (`Choose a template` | `Describe your business (AI)`) in `frontend/src/app/app/w/[workspaceId]/new/page.tsx` (keeping `Choose a template` as the initial default).
3. Create `frontend/src/app/app/__tests__/AiInterview.test.tsx` with `aiInterviewGeneratesPreviewRefinesAndCreatesCustomApp` and `aiInterviewHandlesUnavailableAndLimitExceeded`.
4. Update `docs/STATUS.md` (Phase 5 `DONE`, `Product version: 0.6.0`, `Current phase: Phase 6: Growth features`, `PLAN-0039` log line, `Next task: PLAN-0040: Phase 6 growth features`) and fill the Execution report below.
5. Run `bash scripts/verify.sh --names "aiWrappersCallExpectedEndpoints aiInterviewGeneratesPreviewRefinesAndCreatesCustomApp aiInterviewHandlesUnavailableAndLimitExceeded"`.
`SLICE 1 DONE — feat(ai,docs): add AI interview wizard UI and close Phase 5 (0.6.0)`

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "aiWrappersCallExpectedEndpoints aiInterviewGeneratesPreviewRefinesAndCreatesCustomApp aiInterviewHandlesUnavailableAndLimitExceeded"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), all 3 test names `FOUND`, `lint`, `typecheck`, `vitest`, `next build`, and `api:types` green.

## Acceptance criteria
- [x] Owners can describe their business, preview the validated App Definition, refine with follow-up answers, and create a custom app.
- [x] Template-picker default flow and all existing `AppNew.test.tsx` tests remain green.
- [x] `STATUS.md` marks Phase 5 `DONE` (`0.6.0`).

## Risks and assumptions
- None; all backend endpoints and OpenAPI schemas were completed in `PLAN-0038`.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Mark Phase 5 `DONE`, set `Product version: 0.6.0`, `Current phase: Phase 6: Growth features`, add `PLAN-0039` log line, set `Next task: PLAN-0040: Phase 6 growth features`.

---
## Execution report (executor fills)
- What was done:
  - **Slice 0:** Created `frontend/src/lib/api/ai.ts` (`previewAiInterview`, `createCustomApp`), re-exported from `frontend/src/lib/api/index.ts`, and added `aiWrappersCallExpectedEndpoints` in `frontend/src/lib/api/wrappers.test.ts`.
  - **Slice 1:** Created `frontend/src/components/shared/AiInterviewPanel.tsx` (business description textarea, `Generate preview`, readable block summary of `partyTypes`, `recordTypes`, `chargeSchedules`, `documentChecklists`, `reminderRules`, `widgets`, fallback notice, follow-up questions + `Refine preview`, app name + timezone + `Create app from preview` with `409 limit_exceeded` upgrade link), added the `Choose a template` (default) vs `Describe your business (AI)` mode toggle in `frontend/src/app/app/w/[workspaceId]/new/page.tsx`, created `frontend/src/app/app/__tests__/AiInterview.test.tsx`, and updated `docs/STATUS.md` (`0.6.0`, Phase 5 `DONE`, `Current phase: Phase 6: Growth features`, `Next task: PLAN-0040: Phase 6 growth features`).
- Files changed (grouped by slice):
  - **Slice 0:**
    - `frontend/src/lib/api/ai.ts`
    - `frontend/src/lib/api/index.ts`
    - `frontend/src/lib/api/wrappers.test.ts`
  - **Slice 1:**
    - `frontend/src/components/shared/AiInterviewPanel.tsx`
    - `frontend/src/app/app/w/[workspaceId]/new/page.tsx`
    - `frontend/src/app/app/__tests__/AiInterview.test.tsx`
    - `docs/STATUS.md`
    - `docs/plans/PLAN-0039-ai-interview-frontend.md`
- Commands run and results (no git commands):
  - `cd frontend; npm.cmd run test -- wrappers --run; if ($LASTEXITCODE -eq 0) { npm.cmd run typecheck }` -> exited 0 (`Test Files 1 passed (1)`, `Tests 13 passed (13)`, `tsc --noEmit` clean).
  - `bash scripts/verify.sh --names "aiWrappersCallExpectedEndpoints aiInterviewGeneratesPreviewRefinesAndCreatesCustomApp aiInterviewHandlesUnavailableAndLimitExceeded"` -> exited 0:
    - `== static checks ==`: all `PASS` (`branch: plan-0039`)
    - `== required test names ==`: all 3 `FOUND` (`aiWrappersCallExpectedEndpoints`, `aiInterviewGeneratesPreviewRefinesAndCreatesCustomApp`, `aiInterviewHandlesUnavailableAndLimitExceeded`)
    - `== backend tests ==`: `[INFO] Tests run: 447, Failures: 0, Errors: 0, Skipped: 0`, `PASS backend suite green`
    - `== frontend ==`: `PASS lint`, `PASS typecheck`, `Tests 144 passed (144)`, `PASS frontend tests`, `PASS build`, `PASS api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan: None.
- Follow-ups or new risks: None.
