# PLAN-0019: People screens driven by /forms

Status: DONE            <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Phase 2, step 2b
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: Gemini 4 Hydrogen
Branch: plan-0019 (created by the founder; AI models run no git)

## Goal
Build the `/forms`-driven People list, create, detail/edit, and archive/restore screens under `/app/w/[workspaceId]/apps/[appId]/parties/[partyType]` and enable the `"people"` screen in the app navigation registry.

## Out of scope
- Charges, ledger, documents, and reminders screens (`PLAN-0020`–`PLAN-0022`)
- Dashboard widget link changes (keep `Dashboard.test.tsx` untouched)
- Backend API or schema changes (`PartyResponse`, `PageResponsePartyResponse`, `FieldForm` are already in `docs/api/openapi.json` and `frontend/src/lib/api/schema.ts`)
- New dependencies or changes to `AGENTS.md` / `.env.example`

## Inputs
- `README.md` §14.1: `D-111` (forms metadata), `D-118` (routes/nav), `D-119` (UI states, errors, money/date rules)
- `docs/DESIGN.md`
- `frontend/src/lib/api/schema.ts`, `http.ts`, `errors.ts`, `forms.ts`, `index.ts`
- `frontend/src/lib/format.ts`, `nav.ts`
- `frontend/src/components/ui/skeleton.tsx`, `frontend/src/components/shared/{EmptyState,ErrorState}.tsx`
- `frontend/src/app/app/w/[workspaceId]/apps/[appId]/layout.tsx`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `frontend/src/lib/format.ts` | change | Add `parseMoneyToCents(input)` and `formatCentsForInput(cents)` without float drift |
| `frontend/src/lib/format.test.ts` | change | Unit tests for `parseMoneyToCents` and `formatCentsForInput` |
| `frontend/src/lib/api/parties.ts` | create | Typed wrappers: `listParties`, `getParty`, `createParty`, `updateParty`, `archiveParty`, `restoreParty` |
| `frontend/src/lib/api/records.ts` | create | Typed wrapper: `listRecords` (for `record_ref` fields) |
| `frontend/src/lib/api/index.ts` | change | Re-export `parties.ts` and `records.ts` |
| `frontend/src/lib/api/wrappers.test.ts` | change | Tests for party & record wrappers (method, path, body, 409 `stale_version`) |
| `frontend/src/lib/nav.ts` | change | Add `"people"` to `DEFAULT_IMPLEMENTED_SCREENS` |
| `frontend/src/components/shared/DynamicPartyForm.tsx` | create | `/forms`-driven form renderer (create & edit, `constraints`, `hidden`/`readOnly`, `party_ref`/`record_ref`, pending submit lock) |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/page.tsx` | create | People list: `listColumns`, search `q`, archived filter, pagination, loading/empty/error/success |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/new/page.tsx` | create | Create party page using `DynamicPartyForm` |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx` | create | Detail & edit page (`expectedVersion`, `stale_version` refresh, archive/restore) |
| `frontend/src/app/app/__tests__/AppShell.test.tsx` | change | Update nav test for `"people"` enabled in `DEFAULT_IMPLEMENTED_SCREENS` |
| `frontend/src/app/app/__tests__/PeopleList.test.tsx` | create | List states (loading/empty/error/success), `listColumns`, search, archived toggle, unknown `partyType` not-found |
| `frontend/src/app/app/__tests__/PeopleForm.test.tsx` | create | Create & edit form: `/forms` constraints, `hidden` field omitted, `stale_version` 409 prompt, pending disable, archive/restore |

## Steps

### Slice 0 — Money input helpers and typed API wrappers
1. In `frontend/src/lib/format.ts`, add `parseMoneyToCents(input: string): number | null` (string-based parsing for `^\d+(\.\d{1,2})?$`, no float multiplication drift) and `formatCentsForInput(cents: number): string`. Add tests in `format.test.ts`.
2. Create `frontend/src/lib/api/parties.ts` using `requestJson` and types from `schema.ts`: `listParties(wsId, appId, { type?, q?, archived?, page?, size? })`, `getParty(wsId, appId, partyId)`, `createParty(wsId, appId, { type, data })`, `updateParty(wsId, appId, partyId, { expectedVersion, data })`, `archiveParty(wsId, appId, partyId)`, `restoreParty(wsId, appId, partyId)`.
3. Create `frontend/src/lib/api/records.ts` with `listRecords(wsId, appId, { type?, q?, archived?, page?, size? })`. Re-export both from `frontend/src/lib/api/index.ts`.
4. Add tests in `wrappers.test.ts` verifying method, URL, body, and error mapping (`409 stale_version`).

**Check**: `cd frontend && npm.cmd run test -- format wrappers` green; `npm.cmd run typecheck` exits 0.

### Slice 1 — Enable `"people"` in nav and build `DynamicPartyForm`
5. In `frontend/src/lib/nav.ts`, update `DEFAULT_IMPLEMENTED_SCREENS` to `new Set(["dashboard", "people"])`. Update `AppShell.test.tsx` so it verifies `"Clients"`/`"Tenants"` links appear from `forms.partyTypes` and still have no links for unimplemented screens (e.g., charges/documents).
6. Create `frontend/src/components/shared/DynamicPartyForm.tsx`:
   - Accepts `partyTypeForm: PartyTypeForm`, `mode: "create" | "edit"`, `initialData?`, `workspaceId`, `appId`, `onSubmit(data)`, `submitting`, `error?`.
   - Omits `field.hidden` fields on create and edit; renders `field.readOnly` fields disabled.
   - Supports field types: `text`, `email`, `phone`, `integer`, `money` (uses `parseMoneyToCents`/`formatCentsForInput`), `date` (`yyyy-MM-dd`), `select` (non-archived options), `boolean`, `party_ref` (`listParties`), `record_ref` (`listRecords`).
   - Validates `required` and `field.constraints` from `/forms` (`minLength`, `maxLength`, `min`, `max`, `minCents`, `maxCents`) before calling `onSubmit`. Disables submit button while `submitting`.

**Check**: `cd frontend && npm.cmd run test -- AppShell` green; `npm.cmd run typecheck` exits 0.

### Slice 2 — People list, create, and detail/edit pages
7. Create `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/page.tsx`:
   - Loads `getForms(wsId, appId)` and `listParties(wsId, appId, { type: partyType, q, archived, page, size: 20 })`.
   - If `partyType` is not in `forms.partyTypes`, render `ErrorState` ("Not found.").
   - Render table/cards using `partyTypeForm.listColumns` (formatted by field type: `formatMoney`, `formatDate`, option label), search input (`q`), archived checkbox, pagination controls, `Skeleton` loading, `EmptyState` (with link to `.../new`), and `ErrorState` with retry.
8. Create `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/new/page.tsx`:
   - Loads `getForms`, renders `DynamicPartyForm` (`mode="create"`), calls `createParty`, and navigates to `.../parties/${partyType}/${created.id}` on success. No auto-retry on POST.
9. Create `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx`:
   - Loads `getForms` and `getParty`. Displays `displayName`, archived status (icon + text, never colour alone), all stored fields (including archived fields read-only per `D-111`), and an Edit toggle using `DynamicPartyForm` (`mode="edit"`) that sends `expectedVersion: party.version`.
   - On `409 stale_version`, shows the friendly conflict message and a "Refresh" button that re-fetches `getParty`.
   - Provides Archive / Restore button (`archiveParty` / `restoreParty`, disabled while pending, refreshes party state).
10. Write `PeopleList.test.tsx` and `PeopleForm.test.tsx` covering all required cases below.

**Check**: `cd frontend && npm.cmd run lint && npm.cmd run typecheck && npm.cmd run test && npm.cmd run build` all exit 0.

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "parseMoneyToCents listParties updateParty PeopleList PeopleForm"` (or exact test titles from `PeopleList.test.tsx` / `PeopleForm.test.tsx`)
- `grep -rn "apiFetch" frontend/src/app` returns 0 hits outside tests
- `grep -rn "new Date(" frontend/src --include=*.ts --include=*.tsx` returns no date-only `new Date(...)` calls
- `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

### Required test list
| Suite | Key cases |
|---|---|
| `format.test.ts` | `parseMoneyToCents` ("0", "12.34", "100", invalid/negative), `formatCentsForInput` (0, 5, 1234) |
| `wrappers.test.ts` | `listParties`, `getParty`, `createParty`, `updateParty` (sends `expectedVersion`), `archiveParty`, `restoreParty`, `listRecords`, 409 `stale_version` |
| `AppShell.test.tsx` | Nav renders `forms.partyTypes` labels as links when `"people"` is enabled; no dead links for unimplemented screens |
| `PeopleList.test.tsx` | Loading skeleton, empty state with create action, error state with retry, success renders `listColumns` + formatted money/date, search `q` & `archived` toggle re-fetch, unknown `partyType` shows not-found |
| `PeopleForm.test.tsx` | Create omits `hidden` fields, validates `/forms` `constraints` (minLength/maxLength/required), disables submit while pending; edit sends `expectedVersion`, handles 409 `stale_version` with refresh, archive & restore update state |

## Acceptance criteria
- [x] All People routes (`/parties/[partyType]`, `/new`, `/[partyId]`) work from `/forms` with no hard-coded party types or field limits
- [x] Nav displays `forms.partyTypes` labels and links to `/parties/[partyType]`
- [x] Archived fields are omitted from create/edit inputs and shown read-only in detail view
- [x] `409 stale_version` on edit prompts refresh and reloads latest `version`
- [x] `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

## Risks and assumptions
- `forms.partyTypes` may include `party_ref` or `record_ref` fields; `DynamicPartyForm` fetches options via `listParties`/`listRecords` with `size=50`.
- `api:types` requires no changes since backend OpenAPI already includes all `/parties` and `/records` endpoints.

## Decisions needed (planner fills; leave empty if none)

## STATUS.md update (executor does this)
- Tick `[x] 2b. People screens (PLAN-0019)`
- Set `Current step` to `2b complete`
- Set `Next task` to `PLAN-0020: charges and ledger screens (Phase 2, step 2c)`
- Add task log line: `| <real-date> | PLAN-0019: people screens (Phase 2, step 2b) | <model> | Done |`

---
## Execution report (executor fills)
- What was done:
  - Slice 0: Added `parseMoneyToCents` (string-based, no float drift) and `formatCentsForInput` in `frontend/src/lib/format.ts` with unit tests in `format.test.ts`. Created typed API wrappers `frontend/src/lib/api/parties.ts` (`listParties`, `getParty`, `createParty`, `updateParty`, `archiveParty`, `restoreParty`) and `frontend/src/lib/api/records.ts` (`listRecords`), re-exported from `frontend/src/lib/api/index.ts`, with tests in `wrappers.test.ts`.
  - Slice 1: Enabled `"people"` in `DEFAULT_IMPLEMENTED_SCREENS` (`frontend/src/lib/nav.ts`), updated `AppShell.test.tsx`, and built `frontend/src/components/shared/DynamicPartyForm.tsx` supporting all `/forms` field types (`text`, `email`, `phone`, `integer`, `money`, `date`, `select`, `boolean`, `party_ref`, `record_ref`), `hidden`/`readOnly`, `/forms` `constraints`, and pending submit disable.
  - Slice 2: Built `party-field-format.ts`, People list (`parties/[partyType]/page.tsx`), create (`parties/[partyType]/new/page.tsx`), and detail/edit/archive/restore (`parties/[partyType]/[partyId]/page.tsx`) pages, plus `PeopleList.test.tsx` and `PeopleForm.test.tsx`. Updated `docs/STATUS.md` for `2b complete`.
- Files changed (grouped by slice):
  - Slice 0: `frontend/src/lib/format.ts`, `frontend/src/lib/format.test.ts`, `frontend/src/lib/api/parties.ts`, `frontend/src/lib/api/records.ts`, `frontend/src/lib/api/index.ts`, `frontend/src/lib/api/wrappers.test.ts`
  - Slice 1: `frontend/src/lib/nav.ts`, `frontend/src/app/app/__tests__/AppShell.test.tsx`, `frontend/src/components/shared/DynamicPartyForm.tsx`
  - Slice 2: `frontend/src/components/shared/party-field-format.ts`, `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/page.tsx`, `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/new/page.tsx`, `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx`, `frontend/src/app/app/__tests__/PeopleList.test.tsx`, `frontend/src/app/app/__tests__/PeopleForm.test.tsx`
  - Docs: `docs/STATUS.md`, `docs/plans/PLAN-0019-people-screens.md`
- Commands run and results (no git commands):
  - `cd frontend; npm.cmd run test -- format wrappers; npm.cmd run typecheck` -> exited 0 (`2 passed (2)`, `32 passed (32)`, typecheck clean)
  - `cd frontend; npm.cmd run test -- AppShell; npm.cmd run typecheck` -> exited 0 (`1 passed (1)`, `3 passed (3)`, typecheck clean)
  - `cd frontend; npm.cmd run lint; npm.cmd run typecheck; npm.cmd run test; npm.cmd run build` -> exited 0 (`13 passed (13)`, `104 passed (104)`, `Next.js 16.4.6 (Turbopack)` build clean)
  - `Select-String -Pattern "apiFetch"` in `frontend/src/app` -> 0 hits
  - `Select-String -Pattern "new Date\("` in `frontend/src` -> 2 existing hits (`apps/[appId]/page.tsx:30` for ISO instant, `lib/format.ts:31` for `Date.UTC`); 0 date-only `new Date(...)` calls
  - `& "C:\Program Files\Git\bin\bash.exe" scripts/verify.sh --names "parseMoneyToCents listParties updateParty PeopleList PeopleForm"` -> exited 0:
    - `branch: plan-0019`
    - `FOUND   parseMoneyToCents`, `FOUND   listParties`, `FOUND   updateParty`, `FOUND   PeopleList`, `FOUND   PeopleForm`
    - `Tests run: 376, Failures: 0, Errors: 0, Skipped: 0` (`PASS  backend suite green`)
    - `PASS  lint`, `PASS  typecheck`, `Tests  104 passed (104)` (`PASS  frontend tests`), `PASS  build`, `PASS  api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan:
  - Extracted shared `formatPartyFieldValue` helper into `frontend/src/components/shared/party-field-format.ts` to avoid duplicating field formatting across list and detail pages.
- Follow-ups or new risks:
  - None. Ready for founder commit/merge on `plan-0019` and next plan `PLAN-0020` (charges and ledger screens).

---
## Decision references
- D-111: Forms metadata and field constraints
- D-118: Routes and navigation registry
- D-119: UI states, error mapping, money and date rules
