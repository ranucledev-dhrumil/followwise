# PLAN-0021: Documents screens

Status: DONE            <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Phase 2, step 2d
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: Gemini 4 Hydrogen
Branch: plan-0021 (created by the founder; AI models run no git)

## Goal
Build the typed document API wrappers (including raw-body upload with `X-Filename` and streamed blob download), Documents list screen, Document Request detail/workflow screen (upload, approve, reject, due date, owner-only cancel & purge, `stale_version` refresh), and Party Documents + Assign Checklist section on the Party detail page.

## Out of scope
- Reminder opt-in & reminder screens (`PLAN-0022`)
- Onboarding, sample data, legal pages (`PLAN-0023`)
- Backend API or schema changes (`DocumentRequestResponse`, `DocumentVersionResponse`, `AssignChecklistResponse` are already in `docs/api/openapi.json` and `frontend/src/lib/api/schema.ts`)
- New dependencies or changes to `AGENTS.md` / `.env.example`

## Inputs
- `README.md` §14.1: `D-96`–`D-100` (raw-body upload, workflow, permissions, download hygiene), `D-118` (nav), `D-119` (UI states, errors, date rules)
- `docs/DESIGN.md`
- `frontend/src/lib/api/schema.ts`, `http.ts`, `errors.ts`, `me.ts`, `forms.ts`, `index.ts`
- `frontend/src/lib/format.ts`, `nav.ts`
- `frontend/src/components/ui/skeleton.tsx`, `frontend/src/components/shared/{EmptyState,ErrorState}.tsx`
- `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `frontend/src/lib/api/http.ts` | change | Extract shared error handling and export `requestRaw(path, init)` for binary downloads |
| `frontend/src/lib/api/documents.ts` | create | Typed wrappers: `assignChecklist`, `listPartyDocumentRequests`, `listDocumentRequests`, `getDocumentRequest`, `uploadDocument`, `downloadDocument`, `approveDocumentRequest`, `rejectDocumentRequest`, `updateDocumentDueDate`, `cancelDocumentRequest`, `purgeDocumentVersion` |
| `frontend/src/lib/api/index.ts` | change | Re-export `documents.ts` |
| `frontend/src/lib/api/wrappers.test.ts` | change | Tests for document wrappers (`X-Filename` URL-encoding, raw body, blob download, `expectedVersion` mutations, 409 `stale_version`) |
| `frontend/src/lib/nav.ts` | change | Add `"documents"` to `DEFAULT_IMPLEMENTED_SCREENS`; include Documents nav item when `(forms.checklists ?? []).length > 0` |
| `frontend/src/app/app/__tests__/AppShell.test.tsx` | change | Test Documents nav item shown when `checklists` non-empty and omitted when empty |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/documents/page.tsx` | create | Document requests list (status, overdue, expiringWithinDays filters, pagination, loading/empty/error/success) |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/documents/[requestId]/page.tsx` | create | Request detail: raw-body upload, approve, reject, due date, owner-only cancel & purge, version history + download, `stale_version` refresh |
| `frontend/src/components/shared/PartyDocumentsSection.tsx` | create | Party's document requests list + Assign Checklist form (`forms.checklists` filtered by `partyType`) |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx` | change | Integrate `PartyDocumentsSection` |
| `frontend/src/app/app/__tests__/DocumentsList.test.tsx` | create | List states, status/overdue/expiring filters, status/overdue badges |
| `frontend/src/app/app/__tests__/DocumentDetail.test.tsx` | create | Upload (`X-Filename`, 4 MiB guard), approve/reject (`expectedVersion`), due date, owner-only cancel/purge, download, 409 `stale_version` |
| `frontend/src/app/app/__tests__/PartyDocuments.test.tsx` | create | Assign checklist (`created`/`skippedExisting` summary), party request list, pending disable |

## Steps

### Slice 0 — `requestRaw`, document API wrappers, and nav
1. In `frontend/src/lib/api/http.ts`, extract `handleErrorResponse(response)` and export `requestRaw(path, init): Promise<Response>` alongside `requestJson`.
2. Create `frontend/src/lib/api/documents.ts` using `requestJson`, `requestRaw`, and `schema.ts` types:
   - `assignChecklist(wsId, appId, partyId, checklistId)`
   - `listPartyDocumentRequests(wsId, appId, partyId)`
   - `listDocumentRequests(wsId, appId, { status?, overdue?, expiringWithinDays?, partyId?, page?, size? })`
   - `getDocumentRequest(wsId, appId, requestId)`
   - `uploadDocument(wsId, appId, requestId, file: Blob, filename: string)` (`POST` with raw `body: file` and header `X-Filename: encodeURIComponent(filename)`)
   - `downloadDocument(wsId, appId, documentId): Promise<Blob>` (uses `requestRaw` + `res.blob()`)
   - `approveDocumentRequest(wsId, appId, requestId, { expectedVersion, expiresOn? })`
   - `rejectDocumentRequest(wsId, appId, requestId, { expectedVersion, reason })`
   - `updateDocumentDueDate(wsId, appId, requestId, { expectedVersion, dueDate })`
   - `cancelDocumentRequest(wsId, appId, requestId, { expectedVersion })`
   - `purgeDocumentVersion(wsId, appId, documentId)`
   Re-export from `frontend/src/lib/api/index.ts`. Add tests in `wrappers.test.ts`.
3. Update `frontend/src/lib/nav.ts`: add `"documents"` to `DEFAULT_IMPLEMENTED_SCREENS`; include `{ id: "documents", screen: "documents", label: "Documents", href: "/app/w/${workspaceId}/apps/${appId}/documents" }` when `(forms.checklists ?? []).length > 0`. Update `AppShell.test.tsx`.

**Check**: `cd frontend && npm.cmd run test -- wrappers AppShell` green; `npm.cmd run typecheck` exits 0.

### Slice 1 — Documents list and Document Request detail/workflow screens
4. Create `frontend/src/app/app/w/[workspaceId]/apps/[appId]/documents/page.tsx`:
   - Filters: `status` (`""`, `PENDING`, `RECEIVED`, `APPROVED`, `REJECTED`), `overdue` checkbox, `expiringWithinDays` select (`""`, `30`), pagination (`page`, `size: 20`).
   - Render `label`, status badge + overdue/expired indicators (icon + text, never colour alone), `dueDate` & `expiresOn` (`formatDate`), and link to `/documents/${req.id}`.
   - `Skeleton` loading, `EmptyState`, `ErrorState` with retry.
5. Create `frontend/src/app/app/w/[workspaceId]/apps/[appId]/documents/[requestId]/page.tsx`:
   - Load `getDocumentRequest(wsId, appId, requestId)` and `getMe()` (to check `OWNER` role for cancel/purge).
   - **Upload**: file input (`accept="application/pdf,image/png,image/jpeg"`), client-side 4 MiB (`4 * 1024 * 1024` bytes) check, calls `uploadDocument` with raw bytes + `X-Filename`, disables submit while pending, refreshes request.
   - **Workflow actions** (each sends `expectedVersion: request.version`, disables while pending, handles `409 stale_version` with a "Refresh" button):
     - Approve (when `status === "RECEIVED"`, optional `expiresOn` `yyyy-MM-dd`)
     - Reject (when `status === "RECEIVED"`, required `reason` 1–200 chars)
     - Update due date (`dueDate` `yyyy-MM-dd` or null)
     - Cancel (OWNER only, when not `CANCELLED`)
   - **Versions list**: `versionNo`, `originalFilename`, `contentType`, `sizeBytes`, `uploadedAt`, `purgedAt`; Download button (`downloadDocument` -> Blob download, no storage URLs); Purge button (OWNER only, non-current non-purged versions).
6. Write `DocumentsList.test.tsx` and `DocumentDetail.test.tsx`.

**Check**: `cd frontend && npm.cmd run test -- DocumentsList DocumentDetail` green; `npm.cmd run typecheck` exits 0.

### Slice 2 — Party Documents & Assign Checklist on Party detail
7. Create `frontend/src/components/shared/PartyDocumentsSection.tsx` and integrate it into `parties/[partyType]/[partyId]/page.tsx`:
   - Loads `listPartyDocumentRequests(wsId, appId, partyId)`.
   - Filters `forms.checklists` to `c.partyType === party.type`; renders Assign Checklist `<select>` + "Assign" button (`assignChecklist`), showing `created` / `skippedExisting` summary and refreshing the list.
   - Renders party document requests with status badge (icon + text) and link to `/documents/${req.id}`.
8. Write `PartyDocuments.test.tsx` and update `docs/STATUS.md` (tick `2d`, set `Current step` to `2d complete`, `Next task` to `PLAN-0022: reminders opt-in and screens (Phase 2, step 2e)`).

**Check**: `bash scripts/verify.sh --names "uploadDocument downloadDocument assignChecklist DocumentsList DocumentDetail PartyDocuments"` exits 0 (`RESULT: ALL CHECKS PASSED`).

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "uploadDocument downloadDocument assignChecklist DocumentsList DocumentDetail PartyDocuments"`
- `grep -rn "apiFetch" frontend/src/app` returns 0 hits outside tests
- `grep -rn "new Date(" frontend/src --include=*.ts --include=*.tsx` returns no date-only `new Date(...)` calls
- `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

### Required test list
| Suite | Key cases |
|---|---|
| `wrappers.test.ts` | `assignChecklist`, `listPartyDocumentRequests`, `listDocumentRequests`, `getDocumentRequest`, `uploadDocument` (`X-Filename` URL-encoded, raw body), `downloadDocument` (blob), `approveDocumentRequest`, `rejectDocumentRequest`, `updateDocumentDueDate`, `cancelDocumentRequest`, `purgeDocumentVersion` |
| `AppShell.test.tsx` | Documents nav item shown when `checklists` non-empty, hidden when empty |
| `DocumentsList.test.tsx` | Loading/empty/error/success, `status`/`overdue`/`expiringWithinDays` filters, overdue & status badges |
| `DocumentDetail.test.tsx` | Upload (`X-Filename`, 4 MiB limit), approve & reject (`expectedVersion`, reason validation), due date, owner-only cancel & purge, download, 409 `stale_version` refresh |
| `PartyDocuments.test.tsx` | Assign checklist filtered by `partyType`, `created`/`skippedExisting` summary, party request list, pending disable |

## Acceptance criteria
- [x] All 11 document wrappers typed from `schema.ts` and tested
- [x] Upload sends raw file bytes + URL-encoded `X-Filename` (no multipart) and enforces 4 MiB client guard
- [x] Download streams Blob through backend proxy with no storage URLs
- [x] Approve, reject, due date, cancel (OWNER), and purge (OWNER) enforce `expectedVersion` and handle `stale_version`
- [x] `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

## Risks and assumptions
- `forms.checklists` is populated for templates with checklists; hiding Documents nav when `checklists.length === 0` matches template capability.

## Decisions needed (planner fills; leave empty if none)

## STATUS.md update (executor does this)
- Tick `[x] 2d. Documents screens (PLAN-0021)`
- Set `Current step` to `2d complete`
- Set `Next task` to `PLAN-0022: reminders opt-in and screens (Phase 2, step 2e)`
- Add task log line: `| <real-date> | PLAN-0021: documents screens (Phase 2, step 2d) | <model> | Done |`

---
## Execution report (executor fills)
- What was done:
  - Slice 0: Extracted `handleErrorResponse` and exported `requestRaw` in `frontend/src/lib/api/http.ts`; created `frontend/src/lib/api/documents.ts` with all 11 typed wrappers (`assignChecklist`, `listPartyDocumentRequests`, `listDocumentRequests`, `getDocumentRequest`, `uploadDocument` with raw bytes + URL-encoded `X-Filename`, `downloadDocument` via `requestRaw` + `Blob`, `approveDocumentRequest`, `rejectDocumentRequest`, `updateDocumentDueDate`, `cancelDocumentRequest`, `purgeDocumentVersion`), re-exported from `index.ts`, and tested in `wrappers.test.ts`. Enabled `"documents"` in `frontend/src/lib/nav.ts` (shown when `(forms.checklists ?? []).length > 0`) and updated `AppShell.test.tsx`.
  - Slice 1: Created `DocumentStatusBadge.tsx`, `documents/page.tsx` (status, overdue, expiringWithinDays filters, pagination, loading/empty/error/success), and `documents/[requestId]/page.tsx` (raw-body upload with 4 MiB guard, approve/reject/dueDate/owner-only cancel with `expectedVersion` + `409 stale_version` refresh, version history with Blob download and owner-only purge). Added `DocumentsList.test.tsx` and `DocumentDetail.test.tsx`.
  - Slice 2: Created `frontend/src/components/shared/PartyDocumentsSection.tsx` (filtered checklists by `partyType`, assign checklist with `created`/`skippedExisting` summary, party request list) and integrated it into `parties/[partyType]/[partyId]/page.tsx`. Added `PartyDocuments.test.tsx` and updated `docs/STATUS.md` (`2d complete`, `Next task: PLAN-0022`).
- Files changed (grouped by slice):
  - Slice 0: `frontend/src/lib/api/http.ts`, `frontend/src/lib/api/documents.ts`, `frontend/src/lib/api/index.ts`, `frontend/src/lib/api/wrappers.test.ts`, `frontend/src/lib/nav.ts`, `frontend/src/app/app/__tests__/AppShell.test.tsx`
  - Slice 1: `frontend/src/components/shared/DocumentStatusBadge.tsx`, `frontend/src/app/app/w/[workspaceId]/apps/[appId]/documents/page.tsx`, `frontend/src/app/app/w/[workspaceId]/apps/[appId]/documents/[requestId]/page.tsx`, `frontend/src/app/app/__tests__/DocumentsList.test.tsx`, `frontend/src/app/app/__tests__/DocumentDetail.test.tsx`
  - Slice 2: `frontend/src/components/shared/PartyDocumentsSection.tsx`, `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx`, `frontend/src/app/app/__tests__/PartyDocuments.test.tsx`
  - Docs: `docs/STATUS.md`, `docs/plans/PLAN-0021-documents-screens.md`
- Commands run and results (no git commands):
  - `cd frontend; npm.cmd run test -- wrappers AppShell; npm.cmd run typecheck` -> exited 0 (`2 passed (2)`, `12 passed (12)`, typecheck clean)
  - `cd frontend; npm.cmd run test -- DocumentsList DocumentDetail; npm.cmd run typecheck` -> exited 0 (`2 passed (2)`, `4 passed (4)`, typecheck clean)
  - `Select-String -Pattern "apiFetch"` in `frontend/src/app` -> 0 hits
  - `Select-String -Pattern "new Date\("` in `frontend/src` -> 2 existing hits (`apps/[appId]/page.tsx:30`, `lib/format.ts:31`); 0 date-only `new Date(...)` calls
  - `& "C:\Program Files\Git\bin\bash.exe" scripts/verify.sh --names "uploadDocument downloadDocument assignChecklist DocumentsList DocumentDetail PartyDocuments"` -> exited 0:
    - `branch: plan-0021`
    - `FOUND` for all 6 names (`uploadDocument`, `downloadDocument`, `assignChecklist`, `DocumentsList`, `DocumentDetail`, `PartyDocuments`)
    - `Tests run: 376, Failures: 0, Errors: 0, Skipped: 0` (`PASS  backend suite green`)
    - `PASS  lint`, `PASS  typecheck`, `Tests  117 passed (117)` (`PASS  frontend tests`), `PASS  build`, `PASS  api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan:
  - Extracted `DocumentStatusBadge.tsx` under `frontend/src/components/shared/` so `documents/page.tsx`, `documents/[requestId]/page.tsx`, and `PartyDocumentsSection.tsx` share one status/overdue/expired badge component.
- Follow-ups or new risks:
  - None. Ready for founder commit/merge on `plan-0021` and next plan `PLAN-0022` (reminders opt-in and screens).

---
## Decision references
- D-96 to D-100: Raw-body upload, workflow transitions, free-tier limits, download hygiene
- D-118: Routes and navigation registry
- D-119: UI states, error mapping, date rules
