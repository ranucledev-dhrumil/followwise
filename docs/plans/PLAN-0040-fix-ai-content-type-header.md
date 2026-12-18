# PLAN-0040: Fix AI interview client header, stub UX, and LLM schema prompt

Status: DONE 
Phase / step: Phase 5 QA fixes (ai.ts Content-Type, stub UX, schema prompt & fallback logging)
Author: Orchestrator   Executor: Gemini 4 Hydrogen
Branch: plan-0040 (created by the founder; AI models run no git)

## Goal
Fix all three issues found during local QA with Groq: (1) add `Content-Type: application/json` to `ai.ts`, (2) show a clear "no AI provider available" message in `AiInterviewPanel` when `provider === "stub"`, and (3) include `app-definition-v1.schema.json` + semantic rules in `AiHttpSupport.SYSTEM_PROMPT`, log validation errors on fallback, and avoid mixing LLM follow-up questions with a fallback template.

## Out of scope
- Any Flyway migrations or OpenAPI schema changes.
- Phase 6 growth features (`PLAN-0041`).

## Inputs
- `AGENTS.md`, `docs/STATUS.md`
- `frontend/src/lib/api/{ai.ts,wrappers.test.ts}`
- `frontend/src/components/shared/AiInterviewPanel.tsx` & `frontend/src/app/app/__tests__/AiInterview.test.tsx`
- `backend/src/main/java/com/followwise/ai/{AiHttpSupport.java,AiInterviewService.java}`
- `backend/src/main/resources/appdefinition/app-definition-v1.schema.json`
- `backend/src/main/java/com/followwise/appdef/SemanticValidator.java`
- `backend/src/test/java/com/followwise/ai/{AiProviderTest.java,AiInterviewApiTest.java}`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `frontend/src/lib/api/ai.ts` | update | Add `headers: { "Content-Type": "application/json" }` to `previewAiInterview` and `createCustomApp` |
| `frontend/src/lib/api/wrappers.test.ts` | update | Assert `Content-Type: application/json` is sent on both calls in `aiWrappersCallExpectedEndpoints` |
| `frontend/src/components/shared/AiInterviewPanel.tsx` | update | When `provider === "stub"`, show unavailable notice instead of template preview |
| `frontend/src/app/app/__tests__/AiInterview.test.tsx` | update | Test `provider === "stub"` unavailable notice (`aiInterviewShowsUnavailableMessageWhenProviderIsStub`) and update non-stub test mock (`provider: "openai_compatible"`) |
| `backend/src/main/java/com/followwise/ai/AiHttpSupport.java` | update | Load `app-definition-v1.schema.json` + semantic rules & compact example into `SYSTEM_PROMPT` |
| `backend/src/main/java/com/followwise/ai/AiInterviewService.java` | update | Log validation errors at `WARN` on fallback; return `List.of()` for `followUpQuestions` when `usedFallback == true` |
| `backend/src/test/java/com/followwise/ai/{AiProviderTest.java,AiInterviewApiTest.java}` | update | Add `systemPromptIncludesAppDefinitionSchema` and verify `invalidProviderOutputFallsBackToValidatedTemplate` clears mismatched questions |
| `docs/STATUS.md` | update | Add `PLAN-0040` log line, keep `Next task: PLAN-0041: Phase 6 growth features` |

## Steps

### Slice 0: Frontend `Content-Type: application/json` & `stub` UX
1. Add `headers: { "Content-Type": "application/json" }` to `previewAiInterview` and `createCustomApp` in `frontend/src/lib/api/ai.ts`; scan `frontend/src/lib/api/*.ts` for any other `JSON.stringify` missing `Content-Type`.
2. In `wrappers.test.ts`, assert `"Content-Type": "application/json"` in `aiWrappersCallExpectedEndpoints`.
3. In `AiInterviewPanel.tsx`: when `res.provider === "stub"`, clear `preview` and display a neutral Alert: `"No AI provider is configured right now. We will be back with this feature later — please choose one of the starter templates in the meantime."`
4. Update `AiInterview.test.tsx` (`provider: "openai_compatible"` in happy-path test + add `aiInterviewShowsUnavailableMessageWhenProviderIsStub`).
5. Run `cd frontend; npm.cmd run test -- wrappers AiInterview; npm.cmd run typecheck`.
`SLICE 0 DONE — fix(ai,frontend): send Content-Type JSON header and handle stub provider in UI`

### Slice 1: Backend `SYSTEM_PROMPT` schema + fallback logging/cleanup + docs
1. Read `SemanticValidator.java` to verify exact semantic constraints (valid `field` types, `chargeSchedules`, `documentChecklists`, `reminderRules`, `widgets`, `template: "custom"`).
2. Update `AiHttpSupport.java` to build `SYSTEM_PROMPT` from `classpath:appdefinition/app-definition-v1.schema.json` plus a concise list of semantic rules and a compact valid example.
3. Update `AiInterviewService.java` to log `WARN` with `provider` and validation errors when falling back, and return `List.of()` for `followUpQuestions` when `usedFallback == true`.
4. Add `systemPromptIncludesAppDefinitionSchema` in `AiProviderTest.java` and assert empty `followUpQuestions` on fallback in `AiInterviewApiTest.java` (`invalidProviderOutputFallsBackToValidatedTemplate`).
5. Update `docs/STATUS.md` (`PLAN-0040` log line) and fill the Execution report below.
6. Run `bash scripts/verify.sh --names "aiWrappersCallExpectedEndpoints aiInterviewGeneratesPreviewRefinesAndCreatesCustomApp aiInterviewShowsUnavailableMessageWhenProviderIsStub systemPromptIncludesAppDefinitionSchema invalidProviderOutputFallsBackToValidatedTemplate"`.
`SLICE 1 DONE — fix(ai,backend,docs): include App Definition schema in prompt and log validation fallbacks`

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "aiWrappersCallExpectedEndpoints aiInterviewGeneratesPreviewRefinesAndCreatesCustomApp aiInterviewShowsUnavailableMessageWhenProviderIsStub systemPromptIncludesAppDefinitionSchema invalidProviderOutputFallsBackToValidatedTemplate"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), all 5 test names `FOUND`.

## Acceptance criteria
- [x] `ai.ts` sends `Content-Type: application/json` on both AI endpoints.
- [x] `provider === "stub"` renders the unavailable message instead of a keyword-matched template preview.
- [x] `AiHttpSupport.SYSTEM_PROMPT` includes `app-definition-v1.schema.json` + semantic rules.
- [x] `AiInterviewService` logs validation errors on fallback and does not mix LLM questions with a fallback template.

## Risks and assumptions
- Including the schema increases input tokens slightly (~1.5K–2K tokens per AI call), well within Groq/Gemini/OpenAI context windows and dramatically improving first-try schema validity.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Add `PLAN-0040` task log line, keep `Product version: 0.6.0`, set `Next task: PLAN-0041: Phase 6 growth features`.

---
## Execution report (executor fills)
- What was done:
  - **Slice 0:** Added `headers: { "Content-Type": "application/json" }` to `previewAiInterview` and `createCustomApp` in `frontend/src/lib/api/ai.ts`, verified all other `JSON.stringify` calls in `frontend/src/lib/api/*.ts` already include `Content-Type: application/json`, updated `aiWrappersCallExpectedEndpoints` in `frontend/src/lib/api/wrappers.test.ts` to assert `Content-Type: application/json`, updated `frontend/src/components/shared/AiInterviewPanel.tsx` to show the unavailable notice when `provider === "stub"`, and updated `frontend/src/app/app/__tests__/AiInterview.test.tsx` (`provider: "openai_compatible"` + `aiInterviewShowsUnavailableMessageWhenProviderIsStub`).
  - **Slice 1:** Updated `AiHttpSupport.java` (`SYSTEM_PROMPT`) to load `classpath:appdefinition/app-definition-v1.schema.json` and include semantic rules from `SemanticValidator.java` plus a compact valid example. Updated `AiInterviewService.java` to log `WARN` with `provider` and validation errors on fallback and return `List.of()` for `followUpQuestions` when `usedFallback == true`. Added `systemPromptIncludesAppDefinitionSchema` in `AiProviderTest.java` and asserted empty `followUpQuestions` in `AiInterviewApiTest.java` (`invalidProviderOutputFallsBackToValidatedTemplate`). Updated `docs/STATUS.md`.
- Files changed (grouped by slice):
  - **Slice 0:**
    - `frontend/src/lib/api/ai.ts`
    - `frontend/src/lib/api/wrappers.test.ts`
    - `frontend/src/components/shared/AiInterviewPanel.tsx`
    - `frontend/src/app/app/__tests__/AiInterview.test.tsx`
  - **Slice 1:**
    - `backend/src/main/java/com/followwise/ai/AiHttpSupport.java`
    - `backend/src/main/java/com/followwise/ai/AiInterviewService.java`
    - `backend/src/test/java/com/followwise/ai/AiProviderTest.java`
    - `backend/src/test/java/com/followwise/ai/AiInterviewApiTest.java`
    - `docs/STATUS.md`
    - `docs/plans/PLAN-0040-fix-ai-content-type-header.md`
- Commands run and results (no git commands):
  - `cd frontend; npm.cmd run test -- wrappers AiInterview --run; if ($LASTEXITCODE -eq 0) { npm.cmd run typecheck }` -> exited 0 (`Test Files 2 passed (2)`, `Tests 16 passed (16)`, `tsc --noEmit` clean).
  - `bash scripts/verify.sh --names "aiWrappersCallExpectedEndpoints aiInterviewGeneratesPreviewRefinesAndCreatesCustomApp aiInterviewShowsUnavailableMessageWhenProviderIsStub systemPromptIncludesAppDefinitionSchema invalidProviderOutputFallsBackToValidatedTemplate"` -> exited 0:
    - `== static checks ==`: all `PASS`
    - `== required test names ==`: all 5 `FOUND` (`aiWrappersCallExpectedEndpoints`, `aiInterviewGeneratesPreviewRefinesAndCreatesCustomApp`, `aiInterviewShowsUnavailableMessageWhenProviderIsStub`, `systemPromptIncludesAppDefinitionSchema`, `invalidProviderOutputFallsBackToValidatedTemplate`)
    - `== backend tests ==`: `[INFO] Tests run: 448, Failures: 0, Errors: 0, Skipped: 0`, `PASS backend suite green`
    - `== frontend ==`: `PASS lint`, `PASS typecheck`, `Tests 145 passed (145)`, `PASS frontend tests`, `PASS build`, `PASS api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan: None.
- Follow-ups or new risks: None.
