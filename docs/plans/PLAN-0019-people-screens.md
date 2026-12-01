# PLAN-0019: People screens driven by /forms

Status: APPROVED        <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Phase 2, step 2b
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: (model that executed)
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
- [ ] All People routes (`/parties/[partyType]`, `/new`, `/[partyId]`) work from `/forms` with no hard-coded party types or field limits
- [ ] Nav displays `forms.partyTypes` labels and links to `/parties/[partyType]`
- [ ] Archived fields are omitted from create/edit inputs and shown read-only in detail view
- [ ] `409 stale_version` on edit prompts refresh and reloads latest `version`
- [ ] `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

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
- Files changed (grouped by slice):
- Commands run and results (no git commands):
- Deviations from the plan:
- Follow-ups or new risks:

---
## Decision references
- D-111: Forms metadata and field constraints
- D-118: Routes and navigation registry
- D-119: UI states, error mapping, money and date rules
