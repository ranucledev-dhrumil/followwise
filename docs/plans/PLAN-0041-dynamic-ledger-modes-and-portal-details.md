# PLAN-0041: Configurable ledger modes and dynamic portal details

Status: APPROVED
Phase / step: Phase 5+ QA enhancement (dynamic ledgerMode & domain-aware portal)
Author: Orchestrator   Executor: (separate Executor session)
Branch: plan-0041 (created by the founder from committed `main`; AI models run no git)

## Goal
Make financial/ledger UI configurable per app via `ledgerMode` (`"charges"` | `"payroll"` | `"hidden"`) across `app-definition-v1.schema.json`, `AiHttpSupport`, `/forms`, `/portal`, app nav, and `PartyLedgerSection`, and display the portal user's own non-hidden custom fields (`Your Details`) on `/portal/[partyId]`.

## Out of scope
- Post-creation App Configurator UI (`/settings`) — deferred to `PLAN-0042`.
- UI visual redesign — deferred to `PLAN-0043`.

## Inputs
- `AGENTS.md`, `docs/STATUS.md`, `docs/plans/decisions/PLAN-0041-decisions.md` (`D-131`)
- `backend/src/main/resources/appdefinition/app-definition-v1.schema.json`
- `backend/src/main/java/com/followwise/appdef/TransitionValidator.java`
- `backend/src/main/java/com/followwise/ai/AiHttpSupport.java`
- `backend/src/main/java/com/followwise/app/{FormsResponse.java,FormsService.java}`
- `backend/src/main/java/com/followwise/portal/{PortalDtos.java,PortalService.java}`
- `frontend/src/lib/nav.ts`, `frontend/src/lib/api/portal.ts`
- `frontend/src/components/shared/PartyLedgerSection.tsx`
- `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx`
- `frontend/src/app/portal/[partyId]/page.tsx`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `backend/src/main/resources/appdefinition/app-definition-v1.schema.json` | update | Add optional `ledgerMode` (`enum: ["charges", "payroll", "hidden"]`) |
| `backend/src/main/java/com/followwise/appdef/TransitionValidator.java` | update | Allow `ledgerMode` transitions between `"charges"`, `"payroll"`, and `"hidden"` |
| `backend/src/main/java/com/followwise/ai/AiHttpSupport.java` | update | Instruct LLMs when to choose `"charges"`, `"payroll"`, or `"hidden"` for `ledgerMode` |
| `backend/src/main/java/com/followwise/app/{FormsResponse.java,FormsService.java}` | update | Resolve and return `ledgerMode` on `FormsResponse` |
| `backend/src/main/java/com/followwise/portal/{PortalDtos.java,PortalService.java}` | update | Return `ledgerMode`, `hasChecklists`, and `profileFields` (non-hidden formatted fields + `record_ref` display names) in `PortalSummaryResponse` |
| `backend/src/test/java/com/followwise/appdef/AppDefinitionValidatorTest.java` & `PortalApiTest.java` | update | Tests for `ledgerMode` validation/transitions and `portalSummaryIncludesProfileFieldsAndLedgerMode` |
| `docs/api/openapi.json`, `frontend/src/lib/api/{schema.ts,portal.ts}` | update | Regenerate OpenAPI + TS types and update `PortalSummaryResponse` |
| `frontend/src/lib/nav.ts` | update | Show/label ledger nav item from `ledgerMode` (`Charges` vs `Payroll` vs hidden) |
| `frontend/src/components/shared/PartyLedgerSection.tsx` & `parties/[partyType]/[partyId]/page.tsx` | update | Hide ledger section when `ledgerMode === "hidden"`, relabel for `"payroll"` |
| `frontend/src/app/portal/[partyId]/page.tsx` | update | Render `Your Details` (`profileFields`), adapt ledger card by `ledgerMode`, hide empty `Document Requests` when `!hasChecklists && documentRequests.length === 0` |
| `frontend/src/app/app/__tests__/{AppShell.test.tsx,PartyLedger.test.tsx,PortalPartyDetail.test.tsx}` | update | Update & add tests (`hidesLedgerWhenLedgerModeIsHiddenAndLabelsPayroll`, `portalDetailRendersOwnProfileFieldsAndHidesHiddenLedger`) |
| `README.md`, `docs/STATUS.md` | update | Append `D-131` verbatim, update `STATUS.md` (`PLAN-0041` log line, `Next task: PLAN-0042: Post-creation App Configurator`) |

## Steps

### Slice 0: Backend `ledgerMode`, `profileFields`, OpenAPI, and tests
1. Add optional `"ledgerMode": { "type": "string", "enum": ["charges", "payroll", "hidden"] }` to `app-definition-v1.schema.json`.
2. Allow `ledgerMode` edits in `TransitionValidator.java` and document `ledgerMode` in `AiHttpSupport.java` `SYSTEM_PROMPT`.
3. Resolve `ledgerMode` in `FormsService` (`definition.ledgerMode` if present, else `chargeSchedules.isEmpty() ? "hidden" : "charges"`) and expose it on `FormsResponse`.
4. In `PortalDtos` / `PortalService.getPortalPartySummary`: resolve `ledgerMode`, `hasChecklists`, and `profileFields` (iterate `partyType.fields` where `!hidden`, resolve `select` option labels and `record_ref` display names via `RecordStore`, format values cleanly).
5. Add backend tests: `ledgerModeSchemaAndTransitionValidation` (`AppDefinitionValidatorTest` / `TransitionValidatorTest`) and `portalSummaryIncludesProfileFieldsAndLedgerMode` (`PortalApiTest`).
6. Regenerate `docs/api/openapi.json` and `frontend/src/lib/api/schema.ts`.
`SLICE 0 DONE — feat(portal,appdef): add ledgerMode and portal profileFields to backend and OpenAPI`

### Slice 1: Frontend `ledgerMode`, `Your Details` on `/portal/[partyId]`, tests, and docs
1. Update `frontend/src/lib/api/portal.ts` (`PortalFieldItem`, `ledgerMode`, `hasChecklists`, `profileFields` on `PortalSummaryResponse`).
2. Update `frontend/src/lib/nav.ts`: respect `ledgerMode` (`"hidden"` omits nav item; `"payroll"` labels `"Payroll"`; `"charges"` labels `"Charges"`; fallback to `(chargeSchedules ?? []).length > 0` when `ledgerMode` is undefined).
3. Update `PartyLedgerSection.tsx` (`mode?: "charges" | "payroll"`) and `parties/[partyType]/[partyId]/page.tsx` (omit `PartyLedgerSection` when `forms.ledgerMode === "hidden"`, pass `"payroll"` vs `"charges"`).
4. Update `frontend/src/app/portal/[partyId]/page.tsx`: render **"Your Details"** card from `summary.profileFields`, respect `summary.ledgerMode` (`hidden` omits card, `payroll` labels `"Payroll & Reimbursements"`), and hide empty Document Requests when `!summary.hasChecklists && summary.documentRequests.length === 0`.
5. Add tests: `hidesLedgerWhenLedgerModeIsHiddenAndLabelsPayroll` (`PartyLedger.test.tsx`) and `portalDetailRendersOwnProfileFieldsAndHidesHiddenLedger` (`PortalPartyDetail.test.tsx`), and update `AppShell.test.tsx`.
6. Append `D-131` verbatim to `README.md` §14.1, update `docs/STATUS.md`, and fill the Execution report below.
7. Run `bash scripts/verify.sh --names "ledgerModeSchemaAndTransitionValidation portalSummaryIncludesProfileFieldsAndLedgerMode hidesLedgerWhenLedgerModeIsHiddenAndLabelsPayroll portalDetailRendersOwnProfileFieldsAndHidesHiddenLedger"`.
`SLICE 1 DONE — feat(portal,ui,docs): wire dynamic ledgerMode, portal Your Details, and D-131`

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "ledgerModeSchemaAndTransitionValidation portalSummaryIncludesProfileFieldsAndLedgerMode hidesLedgerWhenLedgerModeIsHiddenAndLabelsPayroll portalDetailRendersOwnProfileFieldsAndHidesHiddenLedger"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), all 4 test names `FOUND`, `OpenApiDriftTest` and `api:types` pass.

## Acceptance criteria
- [ ] Non-billing apps (e.g., HR / Employee Management) hide `Charges` nav and `PartyLedgerSection` when `ledgerMode === "hidden"`, or use `Payroll` labels when `"payroll"`.
- [ ] `/portal/[partyId]` renders the person's own non-hidden custom fields (`Your Details`) and respects `ledgerMode`.
- [ ] Existing templates and tests continue working without requiring `ledgerMode` to be present in older fixtures.

## Risks and assumptions
- Ensure `FormsResponse` and `PortalSummaryResponse` remain backward-compatible for existing frontend mocks that omit `ledgerMode` or `profileFields`.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Add `PLAN-0041` task log line, set `Next task: PLAN-0042: Post-creation App Configurator`.

---
## Execution report (executor fills)
- What was done:
- Files changed (grouped by slice):
- Commands run and results (no git commands):
- Deviations from the plan:
- Follow-ups or new risks:
