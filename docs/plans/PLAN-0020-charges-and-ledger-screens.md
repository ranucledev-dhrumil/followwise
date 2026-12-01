# PLAN-0020: Charges and ledger screens

Status: DONE            <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Phase 2, step 2c
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: Gemini 4 Hydrogen
Branch: plan-0020 (created by the founder; AI models run no git)

## Goal
Build the typed ledger API wrappers, Charges list & owner-only charge generation screen, Charge detail screen (record payment and reverse entry with `Idempotency-Key`), and the Party ledger + manual charge section on the Party detail page.

## Out of scope
- Document requests & storage screens (`PLAN-0021`)
- Reminder opt-in & reminder screens (`PLAN-0022`)
- Backend API or schema changes (`ChargeResponse`, `EntryResponse`, `PartyLedgerResponse`, `ChargeGenerationResult` are already in `docs/api/openapi.json` and `frontend/src/lib/api/schema.ts`)
- New dependencies or changes to `AGENTS.md` / `.env.example`

## Inputs
- `README.md` §14.1: `D-81`–`D-91` (ledger/charges/generation rules), `D-118` (nav), `D-119` (UI states, errors, money/date rules)
- `docs/DESIGN.md`
- `frontend/src/lib/api/schema.ts`, `http.ts`, `errors.ts`, `me.ts`, `forms.ts`, `index.ts`
- `frontend/src/lib/format.ts`, `nav.ts`
- `frontend/src/components/ui/skeleton.tsx`, `frontend/src/components/shared/{EmptyState,ErrorState}.tsx`
- `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `frontend/src/lib/api/ledger.ts` | create | Typed wrappers: `listCharges`, `getCharge`, `createCharge`, `recordPayment`, `reverseEntry`, `getPartyLedger`, `generateCharges` |
| `frontend/src/lib/api/index.ts` | change | Re-export `ledger.ts` |
| `frontend/src/lib/api/wrappers.test.ts` | change | Tests for all 7 ledger wrappers (method, URL, body, `Idempotency-Key` header, 409 conflict mapping) |
| `frontend/src/lib/nav.ts` | change | Add `"charges"` to `DEFAULT_IMPLEMENTED_SCREENS`; include Charges nav item when `forms.chargeSchedules.length > 0` |
| `frontend/src/app/app/__tests__/AppShell.test.tsx` | change | Test Charges nav item appears when `chargeSchedules` is non-empty and is omitted when empty |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/charges/page.tsx` | create | Charges list (status filter, pagination, loading/empty/error/success) + owner-only Dry Run / Generate charges |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/charges/[chargeId]/page.tsx` | create | Charge detail: entries timeline, Record Payment form, Reverse Entry action (`Idempotency-Key`) |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx` | change | Add Party Ledger section (summary, paginated entries) and Add Manual Charge form |
| `frontend/src/app/app/__tests__/ChargesList.test.tsx` | create | List states, status filter, owner-only generate/dry-run visibility & result display |
| `frontend/src/app/app/__tests__/ChargeDetail.test.tsx` | create | Record payment (`parseMoneyToCents`, `Idempotency-Key`, 409 `payment_exceeds_outstanding`), reverse entry (`reason`, `Idempotency-Key`), pending disable |
| `frontend/src/app/app/__tests__/PartyLedger.test.tsx` | create | Party ledger summary/entries + create manual charge (`Idempotency-Key`, validation, pending disable) |

## Steps

### Slice 0 — Typed ledger API wrappers and nav
1. Create `frontend/src/lib/api/ledger.ts` using `requestJson` and types from `schema.ts`:
   - `listCharges(wsId, appId, { status?, partyId?, page?, size? })`
   - `getCharge(wsId, appId, chargeId)`
   - `createCharge(wsId, appId, partyId, { label, amountCents, dueDate, scheduleId? }, idempotencyKey?)`
   - `recordPayment(wsId, appId, chargeId, { amountCents, paidOn, note? }, idempotencyKey?)`
   - `reverseEntry(wsId, appId, entryId, { reason }, idempotencyKey?)`
   - `getPartyLedger(wsId, appId, partyId, { page?, size? })`
   - `generateCharges(wsId, appId, dryRun = false)`
   Pass `Idempotency-Key` header on `createCharge`, `recordPayment`, and `reverseEntry` when `idempotencyKey` is provided. Re-export from `frontend/src/lib/api/index.ts`.
2. Add tests in `wrappers.test.ts` for all 7 functions and `Idempotency-Key` header forwarding.
3. Update `frontend/src/lib/nav.ts`: add `"charges"` to `DEFAULT_IMPLEMENTED_SCREENS`; in `buildAppNavItems`, accept `chargeSchedules?: FormsResponse["chargeSchedules"]` and include `{ id: "charges", screen: "charges", label: "Charges", href: "/app/w/${workspaceId}/apps/${appId}/charges" }` when `(forms.chargeSchedules ?? []).length > 0`. Update `AppShell.test.tsx`.

**Check**: `cd frontend && npm.cmd run test -- wrappers AppShell` green; `npm.cmd run typecheck` exits 0.

### Slice 1 — Charges list, generation, and charge detail screens
4. Create `frontend/src/app/app/w/[workspaceId]/apps/[appId]/charges/page.tsx`:
   - Status filter `<select>` (`all`, `open`, `overdue`, `paid`, `reversed`), pagination (`page`, `size: 20`), `Skeleton` loading, `EmptyState`, `ErrorState` with retry.
   - Render each charge with `label`, `dueDate` (`formatDate`), `amountCents` & `outstandingCents` (`formatMoney`), status badge (icon + text, never colour alone), and link to `/charges/${charge.id}`.
   - Check `getMe()` workspace role: only when `OWNER`, show "Preview generation (Dry run)" and "Generate charges" buttons (`generateCharges`), displaying `created`, `skippedExisting`, `skippedInvalid`, `skippedLocked`, `failed` counts and refreshing the list after a non-dry run.
5. Create `frontend/src/app/app/w/[workspaceId]/apps/[appId]/charges/[chargeId]/page.tsx`:
   - Load `getCharge(wsId, appId, chargeId)`. Show charge summary + entries timeline (`entryType`, `amountCents`, `paidOn`/`dueDate`, `note`, `reversesEntryId`).
   - Record Payment form (when `outstandingCents > 0` and `status !== "REVERSED"`): amount (`parseMoneyToCents`), `paidOn` (`yyyy-MM-dd`), optional `note`; generates one `Idempotency-Key` (`crypto.randomUUID()`) per submission attempt, disables submit while pending, refreshes charge on success, shows `mapApiError` on `409 payment_exceeds_outstanding`.
   - Reverse Entry action on non-reversed `CHARGE` or `PAYMENT` entries: requires `reason` (1–200 chars), sends `reverseEntry` with `Idempotency-Key`, disables submit while pending, refreshes charge on success.
6. Write `ChargesList.test.tsx` and `ChargeDetail.test.tsx`.

**Check**: `cd frontend && npm.cmd run test -- ChargesList ChargeDetail` green; `npm.cmd run typecheck` exits 0.

### Slice 2 — Party ledger & manual charge on Party detail
7. Update `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx`:
   - Add a Ledger section calling `getPartyLedger(wsId, appId, partyId, { page, size: 20 })`. Show summary cards (`totalChargedCents`, `totalPaidCents`, `balanceCents` via `formatMoney`), paginated entry rows (linking charge entries to `/charges/${entry.chargeId ?? entry.id}`), loading/empty/error states.
   - Add an "Add Charge" form (`label`, amount via `parseMoneyToCents`, `dueDate` `yyyy-MM-dd`) calling `createCharge` with `Idempotency-Key`, disabling submit while pending, and refreshing the ledger on success.
8. Write `PartyLedger.test.tsx` and update `docs/STATUS.md` (tick `2c`, fix `2c`–`2f` plan numbers if needed, set `Next task` to `PLAN-0021: documents screens (Phase 2, step 2d)`).

**Check**: `bash scripts/verify.sh --names "listCharges recordPayment reverseEntry generateCharges getPartyLedger ChargesList ChargeDetail PartyLedger"` exits 0 (`RESULT: ALL CHECKS PASSED`).

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "listCharges recordPayment reverseEntry generateCharges getPartyLedger ChargesList ChargeDetail PartyLedger"`
- `grep -rn "apiFetch" frontend/src/app` returns 0 hits outside tests
- `grep -rn "new Date(" frontend/src --include=*.ts --include=*.tsx` returns no date-only `new Date(...)` calls
- `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

### Required test list
| Suite | Key cases |
|---|---|
| `wrappers.test.ts` | `listCharges`, `getCharge`, `createCharge`, `recordPayment`, `reverseEntry`, `getPartyLedger`, `generateCharges`, `Idempotency-Key` header |
| `AppShell.test.tsx` | Charges nav item shown when `chargeSchedules` non-empty, hidden when empty |
| `ChargesList.test.tsx` | Loading/empty/error/success, status filter re-fetches, OWNER sees Dry Run & Generate, STAFF does not, counts rendered |
| `ChargeDetail.test.tsx` | Payment validation & `parseMoneyToCents`, `Idempotency-Key` sent, 409 `payment_exceeds_outstanding`, reverse entry with reason, pending disable |
| `PartyLedger.test.tsx` | Summary totals (`formatMoney`), paginated entries, add manual charge validation, `Idempotency-Key`, pending disable |

## Acceptance criteria
- [x] All 7 ledger wrappers typed from `schema.ts` and tested
- [x] Charges list filters by status and shows owner-only Dry Run / Generate
- [x] Charge detail records payments and reverses entries with `Idempotency-Key` and integer cents
- [x] Party detail shows ledger summary, entries, and Add Charge form
- [x] `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

## Risks and assumptions
- `FORMS` response includes `chargeSchedules` (empty for `client-document-tracker`); hiding Charges nav when `chargeSchedules.length === 0` matches template capability.

## Decisions needed (planner fills; leave empty if none)

## STATUS.md update (executor does this)
- Tick `[x] 2c. Charges and ledger screens (PLAN-0020)`
- Fix `[ ] 2d. Documents screens (PLAN-0021)`, `[ ] 2e. Reminders: per-app opt-in and screens (PLAN-0022)`, `[ ] 2f. Onboarding, polish, legal pages (PLAN-0023)`
- Set `Current step` to `2c complete`
- Set `Next task` to `PLAN-0021: documents screens (Phase 2, step 2d)`
- Add task log line: `| <real-date> | PLAN-0020: charges and ledger screens (Phase 2, step 2c) | <model> | Done |`

---
## Execution report (executor fills)
- What was done:
  - Slice 0: Created `frontend/src/lib/api/ledger.ts` with all 7 typed wrappers (`listCharges`, `getCharge`, `createCharge`, `recordPayment`, `reverseEntry`, `getPartyLedger`, `generateCharges`), `Idempotency-Key` header support, and re-exports in `frontend/src/lib/api/index.ts`; added tests in `wrappers.test.ts`. Updated `frontend/src/lib/nav.ts` to enable `"charges"` and show the Charges nav item only when `(forms.chargeSchedules ?? []).length > 0`; updated `AppShell.test.tsx`.
  - Slice 1: Built `charges/page.tsx` (status filter, pagination, loading/empty/error/success, `ChargeStatusBadge` with icon + text, owner-only Dry Run / Generate charges with result counts) and `charges/[chargeId]/page.tsx` (entries timeline, Record Payment form with `parseMoneyToCents` and `Idempotency-Key`, Reverse Entry form with reason and `Idempotency-Key`, pending submit disable, 409 `payment_exceeds_outstanding` handling). Added `ChargesList.test.tsx` and `ChargeDetail.test.tsx`.
  - Slice 2: Created `frontend/src/components/shared/PartyLedgerSection.tsx` and integrated it into `parties/[partyType]/[partyId]/page.tsx` (summary totals, paginated ledger entries linking to `/charges/[chargeId]`, Add Charge form with `parseMoneyToCents` and `Idempotency-Key`). Added `PartyLedger.test.tsx` and updated `docs/STATUS.md` (`2c complete`, fixed `2d`–`2f` plan numbers, `Next task: PLAN-0021`).
- Files changed (grouped by slice):
  - Slice 0: `frontend/src/lib/api/ledger.ts`, `frontend/src/lib/api/index.ts`, `frontend/src/lib/api/wrappers.test.ts`, `frontend/src/lib/nav.ts`, `frontend/src/app/app/__tests__/AppShell.test.tsx`
  - Slice 1: `frontend/src/app/app/w/[workspaceId]/apps/[appId]/charges/page.tsx`, `frontend/src/app/app/w/[workspaceId]/apps/[appId]/charges/[chargeId]/page.tsx`, `frontend/src/app/app/__tests__/ChargesList.test.tsx`, `frontend/src/app/app/__tests__/ChargeDetail.test.tsx`
  - Slice 2: `frontend/src/components/shared/PartyLedgerSection.tsx`, `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx`, `frontend/src/app/app/__tests__/PartyLedger.test.tsx`
  - Docs: `docs/STATUS.md`, `docs/plans/PLAN-0020-charges-and-ledger-screens.md`
- Commands run and results (no git commands):
  - `cd frontend; npm.cmd run test -- wrappers AppShell; npm.cmd run typecheck` -> exited 0 (`2 passed (2)`, `11 passed (11)`, typecheck clean)
  - `cd frontend; npm.cmd run test -- ChargesList ChargeDetail; npm.cmd run typecheck` -> exited 0 (`2 passed (2)`, `4 passed (4)`, typecheck clean)
  - `Select-String -Pattern "apiFetch"` in `frontend/src/app` -> 0 hits
  - `Select-String -Pattern "new Date\("` in `frontend/src` -> 2 existing hits (`apps/[appId]/page.tsx:30`, `lib/format.ts:31`); 0 date-only `new Date(...)` calls
  - `& "C:\Program Files\Git\bin\bash.exe" scripts/verify.sh --names "listCharges recordPayment reverseEntry generateCharges getPartyLedger ChargesList ChargeDetail PartyLedger"` -> exited 0:
    - `branch: plan-0020`
    - `FOUND` for all 8 names (`listCharges`, `recordPayment`, `reverseEntry`, `generateCharges`, `getPartyLedger`, `ChargesList`, `ChargeDetail`, `PartyLedger`)
    - `Tests run: 376, Failures: 0, Errors: 0, Skipped: 0` (`PASS  backend suite green`)
    - `PASS  lint`, `PASS  typecheck`, `Tests  111 passed (111)` (`PASS  frontend tests`), `PASS  build`, `PASS  api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan:
  - Extracted the party ledger + manual charge UI into `frontend/src/components/shared/PartyLedgerSection.tsx` so it manages its own data fetching independently of `PartyDetailPage`.
- Follow-ups or new risks:
  - None. Ready for founder commit/merge on `plan-0020` and next plan `PLAN-0021` (documents screens).

---
## Decision references
- D-81 to D-91: Append-only ledger, payments, reversals, charge generation
- D-118: Routes and navigation registry
- D-119: UI states, error mapping, money and date rules
