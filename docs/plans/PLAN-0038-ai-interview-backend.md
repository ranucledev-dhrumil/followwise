# PLAN-0038: Provider-agnostic AI interview backend (Phase 5)

Status: DONE 
Phase / step: Phase 5, step 5a (AI interview & custom App Definition backend)
Author: Orchestrator   Executor: Gemini 4 Hydrogen
Branch: plan-0038 (created by the founder; AI models run no git)

## Goal
Implement a provider-agnostic `AiInterviewProvider` (`stub`, `openai_compatible`, `gemini`, `anthropic`) configurable via `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`, and `AI_MAX_REQUESTS_PER_HOUR`, with clear backend diagnostic logging on provider/model errors, preview-only `POST /api/workspaces/{wid}/ai/interview` (validated + 1 retry + template fallback), and `POST /api/workspaces/{wid}/apps/custom` to save a confirmed AI-generated App Definition.

## Out of scope
- Frontend AI Interview wizard UI (deferred to `PLAN-0039`).
- Heavy vendor AI SDKs; use `java.net.http.HttpClient`.
- Sending any `parties`, `records`, `ledger_entries`, or `documents` data to AI providers (`README` §10.5).

## Inputs
- `AGENTS.md` (§5.1, §5.2, §5.8), `README.md` (§10.2–10.5), `docs/STATUS.md`, `docs/plans/decisions/PLAN-0038-decisions.md` (`D-130`)
- `backend/src/main/java/com/followwise/appdef/{AppDefinitionValidator.java,TemplateRegistry.java,TransitionValidator.java}`
- `backend/src/main/java/com/followwise/app/{AppController.java,AppService.java,AppPayloadParser.java}`
- `backend/src/main/java/com/followwise/workspace/{AccessService.java,Permission.java}`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `.env.example`, `backend/src/main/resources/application.properties` | update | Add `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`, `AI_MAX_REQUESTS_PER_HOUR` (blank key in `.env.example`) |
| `backend/src/main/java/com/followwise/ai/*` | create | `AiProperties`, `AiInterviewProvider`, `StubAiInterviewProvider`, `OpenAiCompatibleAiInterviewProvider`, `GeminiAiInterviewProvider`, `AnthropicAiInterviewProvider`, `AiRateLimiter`, `AiInterviewService`, `AiController`, `AiExceptionHandler`, DTOs |
| `backend/src/main/java/com/followwise/app/{AppController.java,AppService.java,AppPayloadParser.java}` | update | Add `POST /api/workspaces/{wid}/apps/custom` accepting `{name, timezone, definition}` validated by `AppDefinitionValidator` + `FREE`/`PRO` app cap |
| `backend/src/test/java/com/followwise/ai/{AiProviderTest.java,AiInterviewApiTest.java}` | create | Unit & integration tests for provider error diagnostics, validation retry/fallback, rate limit, `OWNER`-only access, and custom app creation |
| `docs/api/openapi.json`, `frontend/src/lib/api/schema.ts`, `README.md`, `docs/STATUS.md` | update | Regenerate OpenAPI + TS types, append `D-130`, update `STATUS.md` |

## Steps

### Slice 0: `AiProperties`, `AiInterviewProvider` adapters, and diagnostic logging
1. Add `AiProperties` (`provider=stub`, `apiKey`, `model`, `baseUrl`, `maxRequestsPerHour=20`) in `application.properties` and blank `AI_PROVIDER=`, `AI_API_KEY=`, `AI_MODEL=`, `AI_BASE_URL=`, `AI_MAX_REQUESTS_PER_HOUR=` in `.env.example`.
2. Create `AiInterviewProvider` interface (`providerKey()`, `generate(AiGenerationPrompt prompt)` returning `AiRawResult(List<String> followUpQuestions, String definitionJson)`).
3. Implement adapters using `java.net.http.HttpClient`:
   - `StubAiInterviewProvider` (`stub`): deterministic template-backed generator using `TemplateRegistry` + business description keywords (rental/lease, document/client, tutor/student).
   - `OpenAiCompatibleAiInterviewProvider` (`openai_compatible`): posts to `${baseUrl}/chat/completions` (default `https://api.openai.com/v1`), parses JSON content.
   - `GeminiAiInterviewProvider` (`gemini`): posts to `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent` using `x-goog-api-key` header (never query param in logs).
   - `AnthropicAiInterviewProvider` (`anthropic`): posts to `https://api.anthropic.com/v1/messages` using `x-api-key` + `anthropic-version: 2023-06-01`.
   - Shared helper: on non-2xx HTTP status (e.g., 401/403/404 model unavailable/429), log `WARN` with `provider`, `model`, `httpStatus`, and sanitized provider error message (capped 300 chars, never logging `apiKey`), then throw `AiUnavailableException` (`503` fixed text).
4. Create `AiProviderTest.java` with `providerHttpErrorLogsProviderModelAndStatusWithoutSecret` and `stubProviderProducesValidDefinitionForBusinessDescription`.
5. Run `cd backend; mvn test "-Dtest=AiProviderTest,ConfigGuardTest"`.
`SLICE 0 DONE — feat(ai): add generic AiInterviewProvider adapters and diagnostic error logging`

### Slice 1: `AiInterviewService`, `AiController`, `POST .../apps/custom`, and API tests
1. Create `AiRateLimiter` (per-user hourly limit `maxRequestsPerHour`, throwing `429` when exceeded) and `AiInterviewService`:
   - `previewInterview(workspaceId, userId, request)`: checks `MANAGE_APPS` (`OWNER`), checks `AiRateLimiter`, calls `activeProvider()`, validates returned JSON via `AppDefinitionValidator` (and `TransitionValidator` if `currentDefinition` is supplied). If invalid, retries once passing validation errors; if still invalid, falls back to closest `TemplateRegistry` template and sets `usedFallback=true`. Records `AI_INTERVIEW_RUN` in `audit_events`.
2. Create `AiController` (`POST /api/workspaces/{workspaceId}/ai/interview`) and `AiExceptionHandler` (fixed-text errors, zero `getMessage()`).
3. Add `POST /api/workspaces/{workspaceId}/apps/custom` in `AppController` / `AppService` (`MANAGE_APPS` / `OWNER` only; parses raw bytes via `AppPayloadParser`, validates `definition` via `AppDefinitionValidator`, enforces `FREE`/`PRO` `maxActiveApps`, creates app + version 1 + `APP_CREATED` audit/result).
4. Create `AiInterviewApiTest.java` with `ownerCanPreviewAiInterviewAndCreateCustomApp`, `staffCannotRunAiInterview`, `invalidProviderOutputFallsBackToValidatedTemplate`, and `aiInterviewEnforcesPerUserHourlyRateLimit`.
5. Run `cd backend; mvn test "-Dtest=AiInterviewApiTest,ErrorTextGuardTest,EndpointSecurityMatrixTest"`.
`SLICE 1 DONE — feat(ai): add preview interview endpoint, validation fallback, rate limit, and custom app creation`

### Slice 2: OpenAPI, `D-130`, `STATUS.md`, and full verification
1. Regenerate `docs/api/openapi.json` (`mvn test -Dtest=OpenApiExportTest -Dopenapi.export=true`) and `frontend/src/lib/api/schema.ts` (`npm.cmd run api:types`).
2. Append `D-130` verbatim from `docs/plans/decisions/PLAN-0038-decisions.md` to `README.md` §14.1, update `docs/STATUS.md` (`PLAN-0038` log line, `Next task: PLAN-0039: AI interview frontend wizard`), and fill the Execution report below.
3. Run `bash scripts/verify.sh --names "providerHttpErrorLogsProviderModelAndStatusWithoutSecret stubProviderProducesValidDefinitionForBusinessDescription ownerCanPreviewAiInterviewAndCreateCustomApp staffCannotRunAiInterview invalidProviderOutputFallsBackToValidatedTemplate aiInterviewEnforcesPerUserHourlyRateLimit"`.
`SLICE 2 DONE — feat(ai,docs): regenerate OpenAPI types, record D-130, and update STATUS`

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "providerHttpErrorLogsProviderModelAndStatusWithoutSecret stubProviderProducesValidDefinitionForBusinessDescription ownerCanPreviewAiInterviewAndCreateCustomApp staffCannotRunAiInterview invalidProviderOutputFallsBackToValidatedTemplate aiInterviewEnforcesPerUserHourlyRateLimit"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), all 6 test names `FOUND`, `OpenApiDriftTest` and `api:types` pass.

## Acceptance criteria
- [x] Switching `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, and optional `AI_BASE_URL` works purely via env vars.
- [x] Provider HTTP errors log `provider`, `model`, `httpStatus`, and sanitized reason without logging `AI_API_KEY`.
- [x] Invalid AI JSON never saves; it retries once or falls back to a validated template.
- [x] `OWNER` can preview an interview and create a custom app within `FREE`/`PRO` limits; `STAFF` gets `403`.

## Risks and assumptions
- External AI HTTP calls are tested via local `com.sun.net.httpserver.HttpServer` or mock transport in `AiProviderTest` so CI needs zero external keys or network calls.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Add `PLAN-0038` task log line, keep Phase 5 `IN PROGRESS`, set `Next task: PLAN-0039: AI interview frontend wizard`.

---
## Execution report (executor fills)
- What was done:
  - **Slice 0:** Added `AiProperties`, `AiGenerationPrompt`, `AiRawResult`, `AiUnavailableException`, `AiInterviewProvider`, `AiHttpSupport` (`java.net.http.HttpClient`, zero vendor SDKs, logging `provider`, `model`, `httpStatus`, and sanitized reason without `AI_API_KEY`), `StubAiInterviewProvider`, `OpenAiCompatibleAiInterviewProvider`, `GeminiAiInterviewProvider`, and `AnthropicAiInterviewProvider`. Updated `application.properties` and `.env.example` (blank values). Added `AiProviderTest`.
  - **Slice 1:** Added `AiRateLimiter` (per-user hourly limit), `AiRateLimitException`, `AiBadRequestException`, `AiInterviewRequest`, `AiInterviewResponse`, `AiInterviewService` (preview-only, `AppDefinitionValidator` + `TransitionValidator` + 1 retry + validated template fallback + `AI_INTERVIEW_RUN` audit event), `AiController` (`POST /api/workspaces/{workspaceId}/ai/interview`), and `AiExceptionHandler` (fixed-text errors, zero `getMessage()`). Added `POST /api/workspaces/{workspaceId}/apps/custom` in `AppController`, `AppService`, and `AppPayloadParser` (validated + `FREE`/`PRO` `maxActiveApps` enforced + `APP_CREATED` audit event). Added `AiInterviewApiTest`.
  - **Slice 2:** Regenerated `docs/api/openapi.json` and `frontend/src/lib/api/schema.ts`, appended `D-130` verbatim to `README.md` §14.1, and updated `docs/STATUS.md` (Phase 5 `IN PROGRESS`, `PLAN-0038` log line, `Next task: PLAN-0039: AI interview frontend wizard`).
- Files changed (grouped by slice):
  - **Slice 0:**
    - `backend/src/main/resources/application.properties`
    - `.env.example`
    - `backend/src/main/java/com/followwise/ai/AiProperties.java`
    - `backend/src/main/java/com/followwise/ai/AiGenerationPrompt.java`
    - `backend/src/main/java/com/followwise/ai/AiRawResult.java`
    - `backend/src/main/java/com/followwise/ai/AiUnavailableException.java`
    - `backend/src/main/java/com/followwise/ai/AiInterviewProvider.java`
    - `backend/src/main/java/com/followwise/ai/AiHttpSupport.java`
    - `backend/src/main/java/com/followwise/ai/StubAiInterviewProvider.java`
    - `backend/src/main/java/com/followwise/ai/OpenAiCompatibleAiInterviewProvider.java`
    - `backend/src/main/java/com/followwise/ai/GeminiAiInterviewProvider.java`
    - `backend/src/main/java/com/followwise/ai/AnthropicAiInterviewProvider.java`
    - `backend/src/test/java/com/followwise/ai/AiProviderTest.java`
  - **Slice 1:**
    - `backend/src/main/java/com/followwise/ai/AiBadRequestException.java`
    - `backend/src/main/java/com/followwise/ai/AiRateLimitException.java`
    - `backend/src/main/java/com/followwise/ai/AiRateLimiter.java`
    - `backend/src/main/java/com/followwise/ai/AiInterviewRequest.java`
    - `backend/src/main/java/com/followwise/ai/AiInterviewResponse.java`
    - `backend/src/main/java/com/followwise/ai/AiInterviewService.java`
    - `backend/src/main/java/com/followwise/ai/AiController.java`
    - `backend/src/main/java/com/followwise/ai/AiExceptionHandler.java`
    - `backend/src/main/java/com/followwise/app/AppPayloadParser.java`
    - `backend/src/main/java/com/followwise/app/AppService.java`
    - `backend/src/main/java/com/followwise/app/AppController.java`
    - `backend/src/test/java/com/followwise/ai/AiInterviewApiTest.java`
  - **Slice 2:**
    - `docs/api/openapi.json`
    - `frontend/src/lib/api/schema.ts`
    - `README.md`
    - `docs/STATUS.md`
    - `docs/plans/PLAN-0038-ai-interview-backend.md`
- Commands run and results (no git commands):
  - `cd backend; mvn test "-Dtest=AiProviderTest,ConfigGuardTest"` -> exited 0 (`Tests run: 3, Failures: 0, Errors: 0, Skipped: 0`).
  - `cd backend; mvn test "-Dtest=AiInterviewApiTest,ErrorTextGuardTest,EndpointSecurityMatrixTest"` -> exited 0 (`Tests run: 9, Failures: 0, Errors: 0, Skipped: 0`).
  - `cd backend; mvn test "-Dtest=OpenApiExportTest" "-Dopenapi.export=true"; if ($LASTEXITCODE -eq 0) { cd ../frontend; npm.cmd run api:types }` -> exited 0.
  - `bash scripts/verify.sh --names "providerHttpErrorLogsProviderModelAndStatusWithoutSecret stubProviderProducesValidDefinitionForBusinessDescription ownerCanPreviewAiInterviewAndCreateCustomApp staffCannotRunAiInterview invalidProviderOutputFallsBackToValidatedTemplate aiInterviewEnforcesPerUserHourlyRateLimit"` -> exited 0:
    - `== static checks ==`: all `PASS` (`branch: plan-0038`)
    - `== required test names ==`: all 6 `FOUND` (`providerHttpErrorLogsProviderModelAndStatusWithoutSecret`, `stubProviderProducesValidDefinitionForBusinessDescription`, `ownerCanPreviewAiInterviewAndCreateCustomApp`, `staffCannotRunAiInterview`, `invalidProviderOutputFallsBackToValidatedTemplate`, `aiInterviewEnforcesPerUserHourlyRateLimit`)
    - `== backend tests ==`: `[INFO] Tests run: 447, Failures: 0, Errors: 0, Skipped: 0`, `PASS backend suite green`
    - `== frontend ==`: `PASS lint`, `PASS typecheck`, `Tests 141 passed (141)`, `PASS frontend tests`, `PASS build`, `WARN schema.ts differs from generated (commit it or regenerate)` (uncommitted `schema.ts` updated by `api:types`)
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan: None.
- Follow-ups or new risks: None.
