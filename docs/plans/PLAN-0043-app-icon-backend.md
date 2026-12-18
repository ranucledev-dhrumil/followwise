# PLAN-0043: App Icon backend support & OpenAPI (precursor to UI redesign)

Status: DONE
Phase / step: Phase 5+ UI & UX (App Icon schema, API, and OpenAPI)
Author: Orchestrator   Executor: (separate Executor session)
Branch: plan-0043 (created by the founder; AI models run no git)

## Goal
Add curated `icon` support (`building`, `file-text`, `graduation-cap`, `users`, `briefcase`, `wallet`, `calendar`, `sparkles`, `folder`, `shield`) to `app-definition-v1.schema.json`, `TransitionValidator`, `AiHttpSupport`, `CreateApp` / `CreateCustomApp`, `AppSummaryResponse`, `AppResponse`, `FormsResponse`, and `PortalPartyItem`, and regenerate `openapi.json` and `schema.ts` for the `PLAN-0044`/`PLAN-0045` UI redesign.

## Out of scope
- Any Flyway database migrations (`icon` lives inside the versioned JSON App Definition).
- Frontend UI redesign, dark mode, or sidebar collapse (`PLAN-0044` and `PLAN-0045`).

## Inputs
- `AGENTS.md`, `docs/STATUS.md`, `docs/plans/decisions/PLAN-0043-decisions.md` (`D-132`)
- `backend/src/main/resources/appdefinition/app-definition-v1.schema.json`
- `backend/src/main/java/com/followwise/appdef/TransitionValidator.java`
- `backend/src/main/java/com/followwise/ai/AiHttpSupport.java`
- `backend/src/main/java/com/followwise/app/{AppPayloadParser.java,AppService.java,AppSummaryResponse.java,AppResponse.java,FormsResponse.java,FormsService.java}`
- `backend/src/main/java/com/followwise/portal/{PortalDtos.java,PortalStore.java,PortalService.java}`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `backend/src/main/resources/appdefinition/app-definition-v1.schema.json` | update | Add optional `icon` enum (`building`, `file-text`, `graduation-cap`, `users`, `briefcase`, `wallet`, `calendar`, `sparkles`, `folder`, `shield`) |
| `backend/src/main/java/com/followwise/appdef/TransitionValidator.java` | update | Allow `icon` changes on `PUT .../definition` |
| `backend/src/main/java/com/followwise/ai/AiHttpSupport.java` | update | Mention optional `icon` enum in `SYSTEM_PROMPT` |
| `backend/src/main/java/com/followwise/app/{AppPayloadParser.java,AppService.java,AppSummaryResponse.java,AppResponse.java,FormsResponse.java,FormsService.java}` | update | Accept optional `icon` on `CreateAppRequest` (inject into definition if valid), resolve `appIcon` from definition or templateKey fallback, and expose `appIcon` on `AppSummaryResponse`, `AppResponse`, `FormsResponse` |
| `backend/src/main/java/com/followwise/portal/{PortalDtos.java,PortalStore.java,PortalService.java}` | update | Expose `appIcon` on `PortalPartyItem` |
| `backend/src/test/java/com/followwise/app/AppApiTest.java` & `appdef/AppDefinitionValidatorTest.java` | update | Tests: `appIconSchemaAndTransitionValidation` and `createAppWithCustomIconExposesAppIconInResponsesAndForms` |
| `docs/api/openapi.json`, `frontend/src/lib/api/schema.ts`, `README.md`, `docs/STATUS.md` | update | Regenerate OpenAPI + TS types, append `D-132` verbatim, update `STATUS.md` (`Next task: PLAN-0044: UI Redesign Part 1 (Dark Mode, Indigo, App Shell, Landing, Auth)`) |

## Steps
1. Add optional `icon` enum to `app-definition-v1.schema.json` and allow `icon` edits in `TransitionValidator.java`; document `icon` in `AiHttpSupport.SYSTEM_PROMPT`.
2. Add `AppIconHelper` (or static helper on `FormsService`) resolving `appIcon` from `definition.path("icon")` with `templateKey` fallback (`rental-property-manager -> "building"`, `client-document-tracker -> "file-text"`, `tutor-class-manager -> "graduation-cap"`, else `"folder"`).
3. Update `AppPayloadParser` / `AppService` to accept optional `icon` in `POST /api/workspaces/{wid}/apps` (injecting into definition before validation so invalid icon keys return `422`), and expose `appIcon` on `AppSummaryResponse`, `AppResponse`, `FormsResponse`, and `PortalPartyItem`.
4. Add tests `appIconSchemaAndTransitionValidation` and `createAppWithCustomIconExposesAppIconInResponsesAndForms`.
5. Regenerate `docs/api/openapi.json` (`mvn test -Dtest=OpenApiExportTest -Dopenapi.export=true`) and `frontend/src/lib/api/schema.ts` (`npm.cmd run api:types`).
6. Append `D-132` verbatim to `README.md` §14.1, update `docs/STATUS.md`, and fill the Execution report below.
7. Run `bash scripts/verify.sh --names "appIconSchemaAndTransitionValidation createAppWithCustomIconExposesAppIconInResponsesAndForms"`.
`SLICE 0 DONE — feat(appdef,api): add curated appIcon support across schema, API, and OpenAPI`

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "appIconSchemaAndTransitionValidation createAppWithCustomIconExposesAppIconInResponsesAndForms"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), both test names `FOUND`, `OpenApiDriftTest` and `api:types` pass.

## Acceptance criteria
- [x] `icon` is validated by `app-definition-v1.schema.json` and updatable via `PUT .../definition`.
- [x] `appIcon` is returned on `AppSummaryResponse`, `AppResponse`, `FormsResponse`, and `PortalPartyItem` with template-key defaults when omitted.
- [x] `openapi.json` and `schema.ts` are in sync.

## Risks and assumptions
- Keeping `icon` optional preserves 100% backward compatibility with all existing apps, templates, and tests.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Add `PLAN-0043` task log line, set `Next task: PLAN-0044: UI Redesign Part 1 (Dark Mode, Indigo, Shell, Landing, Auth)`.

---
## Execution report (executor fills)
- What was done:
  - Added optional `icon` enum (`building`, `file-text`, `graduation-cap`, `users`, `briefcase`, `wallet`, `calendar`, `sparkles`, `folder`, `shield`) to `app-definition-v1.schema.json`.
  - Updated `TransitionValidator` to validate `icon` edits on `PUT .../definition`, and updated `AiHttpSupport.SYSTEM_PROMPT` to document optional `icon`.
  - Updated `AppPayloadParser` / `AppService` to accept optional `icon` on `POST /api/workspaces/{wid}/apps` (injecting into definition before validation so invalid values return `422`), added `FormsService.resolveAppIcon` with `templateKey` fallback (`rental-property-manager -> building`, `client-document-tracker -> file-text`, `tutor-class-manager -> graduation-cap`, else `folder`), and exposed `appIcon` on `AppSummaryResponse`, `AppResponse`, `FormsResponse`, and `PortalPartyItem`.
  - Added `appIconSchemaAndTransitionValidation` (`AppDefinitionValidatorTest`) and `createAppWithCustomIconExposesAppIconInResponsesAndForms` (`AppApiTest`), and updated `FormsApiTest` fixture snapshots.
  - Regenerated `docs/api/openapi.json` and `frontend/src/lib/api/schema.ts`.
  - Appended `D-132` verbatim to `README.md` §14.1 and updated `docs/STATUS.md`.
- Files changed (grouped by slice):
  - SLICE 0 (`feat(appdef,api): add curated appIcon support across schema, API, and OpenAPI`):
    - `backend/src/main/resources/appdefinition/app-definition-v1.schema.json`
    - `backend/src/main/java/com/followwise/appdef/TransitionValidator.java`
    - `backend/src/main/java/com/followwise/ai/AiHttpSupport.java`
    - `backend/src/main/java/com/followwise/app/AppPayloadParser.java`
    - `backend/src/main/java/com/followwise/app/AppSummaryResponse.java`
    - `backend/src/main/java/com/followwise/app/AppResponse.java`
    - `backend/src/main/java/com/followwise/app/FormsResponse.java`
    - `backend/src/main/java/com/followwise/app/FormsService.java`
    - `backend/src/main/java/com/followwise/app/AppStore.java`
    - `backend/src/main/java/com/followwise/app/AppService.java`
    - `backend/src/main/java/com/followwise/portal/PortalDtos.java`
    - `backend/src/main/java/com/followwise/portal/PortalStore.java`
    - `backend/src/main/java/com/followwise/portal/PortalService.java`
    - `backend/src/test/java/com/followwise/appdef/AppDefinitionValidatorTest.java`
    - `backend/src/test/java/com/followwise/app/AppApiTest.java`
    - `backend/src/test/resources/fixtures/forms/rental-property-manager-forms.json`
    - `backend/src/test/resources/fixtures/forms/client-document-tracker-forms.json`
    - `docs/api/openapi.json`
    - `frontend/src/lib/api/schema.ts`
    - `README.md`
    - `docs/STATUS.md`
    - `docs/plans/PLAN-0043-app-icon-backend.md`
- Commands run and results (no git commands):
  - `cd backend; mvn test "-Dtest=OpenApiExportTest" "-Dopenapi.export=true"` -> `Tests run: 1, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`)
  - `cd frontend; npm.cmd run api:types` -> `../docs/api/openapi.json → src/lib/api/schema.ts [386ms]` (exit 0)
  - `C:\Program Files\Git\bin\bash.exe scripts/verify.sh --names "appIconSchemaAndTransitionValidation createAppWithCustomIconExposesAppIconInResponsesAndForms"` -> exit 0:
    - `FOUND   appIconSchemaAndTransitionValidation`
    - `FOUND   createAppWithCustomIconExposesAppIconInResponsesAndForms`
    - `[INFO] Tests run: 452, Failures: 0, Errors: 0, Skipped: 0` (`PASS  backend suite green`)
    - `PASS  lint`, `PASS  typecheck`, `Tests  152 passed (152)`, `PASS  frontend tests`, `PASS  build`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan:
  - Updated `rental-property-manager-forms.json` and `client-document-tracker-forms.json` snapshots to include the new `appIcon` field on `FormsResponse` so `FormsApiTest` stays green.
- Follow-ups or new risks:
  - None; ready for `PLAN-0044` (UI Redesign Part 1).
