# PLAN-0033: Tenant / Client Portal frontend

Status: DONE 
Phase / step: Phase 3, step 3b (Tenant / Client Portal frontend)
Author: Orchestrator   Executor: Gemini 4 Hydrogen
Branch: plan-0033 (created by the founder; AI models run no git)

## Goal
Build the frontend typed API wrappers, `/portal/accept` invite redemption page, `/portal` & `/portal/[partyId]` tracked-person portal (view own charges/balance, view own document requests, upload and download own documents), smart `/app` redirect for `PORTAL_USER` accounts, and the Owner-only "Portal access" invite/status/revoke card on Party detail.

## Out of scope
- Any backend/Flyway/OpenAPI changes (completed in `PLAN-0032`).
- Allowing `PORTAL_USER` to access `/app/w/...` owner/staff screens.
- Magic-link passwordless auth or self-registration for portal users.

## Inputs
- `AGENTS.md`, `docs/STATUS.md`, `docs/DESIGN.md`, `docs/plans/decisions/PLAN-0032-decisions.md` (`D-128`)
- `frontend/src/lib/api/{http.ts,index.ts,schema.ts,me.ts,documents.ts}`
- `frontend/src/app/app/page.tsx`
- `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx`
- `frontend/src/components/shared/{PartyDocumentsSection.tsx,PartyLedgerSection.tsx,DocumentStatusBadge.tsx,ChargeStatusBadge.tsx}`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `frontend/src/lib/api/portal.ts` | create | Typed wrappers for owner invite/status/revoke, public `inspectPortalInvite` & `acceptPortalInvite`, and `/api/portal/*` (`listPortalParties`, `getPortalPartySummary`, `uploadPortalDocument` with `X-Filename`, `downloadPortalDocument` via `requestRaw` + `Blob`) |
| `frontend/src/lib/api/index.ts` | update | Re-export `portal.ts` |
| `frontend/src/lib/api/wrappers.test.ts` | update | Unit tests for portal wrappers (`portalWrappersCallExpectedEndpointsAndHeaders`) |
| `frontend/src/components/shared/PartyPortalSection.tsx` | create | Owner-only portal status/invite/revoke card for Party detail |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx` | update | Render `PartyPortalSection` on Party detail |
| `frontend/src/app/app/page.tsx` | update | Redirect `OWNER`/`STAFF` to `/app/w/...` and `PORTAL_USER`-only accounts to `/portal` |
| `frontend/src/app/portal/accept/page.tsx` | create | Public `/portal/accept?token=...` page (inspect invite, set password + terms checkbox for new user or confirm link for existing user, redirect to `/portal`) |
| `frontend/src/app/portal/page.tsx` | create | Authenticated `/portal` home listing linked parties (or empty/error state) and linking to `/portal/[partyId]` |
| `frontend/src/app/portal/[partyId]/page.tsx` | create | Authenticated portal detail showing own charges/ledger summary and document requests with raw-body upload (4 MiB guard) and Blob download |
| `frontend/src/app/app/__tests__/{PortalAccept.test.tsx,PortalHome.test.tsx,PortalPartyDetail.test.tsx,PartyPortalSection.test.tsx}` | create | Component tests covering invite acceptance, portal isolation UI, upload/download, and owner invite/revoke |
| `docs/STATUS.md` | update | Record `PLAN-0033` completion, mark Portal step done, set `Next task` |

## Steps

### Slice 0: Portal API wrappers + `/app` redirect
1. Create `frontend/src/lib/api/portal.ts` with typed wrappers from `schema.ts` and `http.ts` (`requestJson`, `requestRaw`):
   - `getPartyPortalStatus(workspaceId, appId, partyId)`
   - `invitePartyToPortal(workspaceId, appId, partyId, email?)`
   - `revokePartyPortalAccess(workspaceId, appId, partyId)`
   - `inspectPortalInvite(token)`
   - `acceptPortalInvite(body)` (sends `X-FollowWise-Client: web` like `login`/`register`)
   - `listPortalParties()`
   - `getPortalPartySummary(partyId)`
   - `uploadPortalDocument(partyId, requestId, file)` (raw bytes + `Content-Type` + URL-encoded `X-Filename`)
   - `downloadPortalDocument(partyId, requestId, versionId)` (`requestRaw` returning `Blob` + parsed filename)
2. Re-export from `frontend/src/lib/api/index.ts`.
3. Update `frontend/src/app/app/page.tsx`: redirect to the first workspace where `role === "OWNER" || role === "STAFF"`; if the user only has `PORTAL_USER` memberships, `router.replace("/portal")`.
4. Add `portalWrappersCallExpectedEndpointsAndHeaders` in `frontend/src/lib/api/wrappers.test.ts`.
5. Run `cd frontend; npm.cmd run test -- wrappers; npm.cmd run typecheck`.
`SLICE 0 DONE — feat(portal): add typed portal API wrappers and PORTAL_USER /app redirect`

### Slice 1: Owner portal-access card on Party detail + `/portal/accept` page
1. Create `frontend/src/components/shared/PartyPortalSection.tsx`:
   - Shows current status (`Linked` / `Pending invite` with masked email / `Not invited`).
   - For `OWNER` (`workspaceRole === "OWNER"`): allows sending invite (optional email input, defaults to party email) and revoking access with confirmation; disables buttons while pending; handles `409 app_archived` / `party_archived`. Non-owners see read-only status.
2. Integrate `PartyPortalSection` into `parties/[partyType]/[partyId]/page.tsx` (passing `workspaceRole` from `getMe()` or workspace context).
3. Create `frontend/src/app/portal/accept/page.tsx`:
   - Reads `?token=` from `useSearchParams()` (wrapped in `<Suspense>`).
   - Calls `inspectPortalInvite(token)` on load; displays party display name, app name, masked email, and expired/invalid error state if rejected.
   - If `existingAccount === false`, requires password (min 12 chars) + Terms & Privacy checkbox (`/terms`, `/privacy`). If `existingAccount === true`, lets them confirm linking.
   - On submit calls `acceptPortalInvite(...)` and navigates to `/portal`.
4. Create `PartyPortalSection.test.tsx` (`ownerCanInviteAndRevokePortalAccessForParty`) and `PortalAccept.test.tsx` (`portalAcceptRequiresTermsForNewUserAndRedirects`).
5. Run `cd frontend; npm.cmd run test -- PartyPortalSection PortalAccept; npm.cmd run typecheck`.
`SLICE 1 DONE — feat(portal): add owner portal-access card and /portal/accept page`

### Slice 2: `/portal` and `/portal/[partyId]` pages + docs
1. Create `frontend/src/app/portal/page.tsx`:
   - Minimal portal header (FollowWise brand + Sign out button calling `logout()` -> `/login`).
   - Calls `listPortalParties()`; if 1+ parties, shows cards linking to `/portal/[partyId]` (app name, party display name, party type); if 0, shows clean empty state.
2. Create `frontend/src/app/portal/[partyId]/page.tsx`:
   - Calls `getPortalPartySummary(partyId)`.
   - Renders **Balance & Charges** summary (`totalChargedCents`, `totalPaidCents`, `balanceCents` via `formatMoney`) and charges list with `ChargeStatusBadge` (icon + text).
   - Renders **Document Requests** list with `DocumentStatusBadge`, due date / expiry, version download buttons (`downloadPortalDocument` -> Blob download), and file upload for `PENDING` / `REJECTED` requests (`uploadPortalDocument`, 4 MiB client guard, pending disable, refreshes summary on success).
3. Create `PortalHome.test.tsx` (`portalHomeListsLinkedPartiesAndSignOut`) and `PortalPartyDetail.test.tsx` (`portalDetailShowsChargesDocumentsAndUploadsFile`).
4. Update `docs/STATUS.md` (`PLAN-0033` log line, Phase 3 Portal step complete, `Next task: PLAN-0034: v1 hardening (CSP nonces / retention / sweeper)` or next Phase 3 step) and fill the Execution report below.
5. Run `bash scripts/verify.sh --names "portalWrappersCallExpectedEndpointsAndHeaders ownerCanInviteAndRevokePortalAccessForParty portalAcceptRequiresTermsForNewUserAndRedirects portalHomeListsLinkedPartiesAndSignOut portalDetailShowsChargesDocumentsAndUploadsFile"`.
`SLICE 2 DONE — feat(portal,docs): add /portal pages, upload/download UI, and update STATUS`

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "portalWrappersCallExpectedEndpointsAndHeaders ownerCanInviteAndRevokePortalAccessForParty portalAcceptRequiresTermsForNewUserAndRedirects portalHomeListsLinkedPartiesAndSignOut portalDetailShowsChargesDocumentsAndUploadsFile"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), all 5 test names `FOUND`, `lint`, `typecheck`, `vitest`, `next build`, and `api:types` green.

## Acceptance criteria
- [x] `PORTAL_USER`-only accounts landing on `/app` redirect to `/portal`, not `/app/w/...`.
- [x] `OWNER` can invite and revoke portal access from Party detail; `STAFF` sees read-only status.
- [x] `/portal/accept` handles new-user password + terms acceptance and existing-account linking.
- [x] `/portal/[partyId]` displays own charges/balance, downloads own document versions, and uploads documents for `PENDING`/`REJECTED` requests.

## Risks and assumptions
- `useSearchParams()` in `/portal/accept` must be wrapped in `<Suspense>` so `next build` static prerendering succeeds.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Add `PLAN-0033` task log line, keep Phase 3 `IN PROGRESS`, set `Next task: PLAN-0034: v1 hardening`.

---
## Execution report (executor fills)
- What was done:
  - **Slice 0:** Added typed portal API wrappers in `frontend/src/lib/api/portal.ts`, re-exported from `frontend/src/lib/api/index.ts`, updated `frontend/src/app/app/page.tsx` so `PORTAL_USER`-only accounts redirect to `/portal` while `OWNER`/`STAFF` accounts go to `/app/w/...`, and added `portalWrappersCallExpectedEndpointsAndHeaders` in `frontend/src/lib/api/wrappers.test.ts`.
  - **Slice 1:** Built `frontend/src/components/shared/PartyPortalSection.tsx` (icon+text status badges `Linked`, `Pending invite`, `Not invited`; `OWNER` invite/revoke with confirmation; `STAFF` read-only), wired it into `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx` (with non-blocking `getMe()` loading for `workspaceRole`), built `frontend/src/app/portal/accept/page.tsx` (`useSearchParams()` wrapped in `<Suspense>`, token inspection, >=12-char password + Terms checkbox for new user, existing-user linking, `setToken` + redirect to `/portal`), and added `PartyPortalSection.test.tsx` (`ownerCanInviteAndRevokePortalAccessForParty`) and `PortalAccept.test.tsx` (`portalAcceptRequiresTermsForNewUserAndRedirects`).
  - **Slice 2:** Built `frontend/src/app/portal/page.tsx` (minimal header with `Sign out` calling `logout()`, linked parties list linking to `/portal/[partyId]`, empty/error states), built `frontend/src/app/portal/[partyId]/page.tsx` (`Balance & Charges` with `formatMoney` + icon+text `ChargeBadge`, `Document Requests` with `DocumentStatusBadge`, Blob download via `downloadPortalDocument`, and 4 MiB-guarded raw-body upload for `PENDING`/`REJECTED` requests), added `PortalHome.test.tsx` (`portalHomeListsLinkedPartiesAndSignOut`), `PortalPartyDetail.test.tsx` (`portalDetailShowsChargesDocumentsAndUploadsFile`), and `/app` `PORTAL_USER` redirect test in `AppList.test.tsx`, and updated `docs/STATUS.md`.
- Files changed (grouped by slice):
  - **Slice 0:**
    - `frontend/src/lib/api/portal.ts`
    - `frontend/src/lib/api/index.ts`
    - `frontend/src/app/app/page.tsx`
    - `frontend/src/lib/api/wrappers.test.ts`
  - **Slice 1:**
    - `frontend/src/components/shared/PartyPortalSection.tsx`
    - `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page.tsx`
    - `frontend/src/app/portal/accept/page.tsx`
    - `frontend/src/app/app/__tests__/PartyPortalSection.test.tsx`
    - `frontend/src/app/app/__tests__/PortalAccept.test.tsx`
  - **Slice 2:**
    - `frontend/src/app/portal/page.tsx`
    - `frontend/src/app/portal/[partyId]/page.tsx`
    - `frontend/src/app/app/__tests__/PortalHome.test.tsx`
    - `frontend/src/app/app/__tests__/PortalPartyDetail.test.tsx`
    - `frontend/src/app/app/__tests__/AppList.test.tsx`
    - `docs/STATUS.md`
    - `docs/plans/PLAN-0033-portal-frontend.md`
- Commands run and results (no git commands):
  - `cd frontend; npm.cmd run test -- PartyReminders PartyDocuments PeopleForm PartyLedger --run` -> exited 0 (`Test Files 4 passed (4)`, `Tests 5 passed (5)`).
  - `bash scripts/verify.sh --names "portalWrappersCallExpectedEndpointsAndHeaders ownerCanInviteAndRevokePortalAccessForParty portalAcceptRequiresTermsForNewUserAndRedirects portalHomeListsLinkedPartiesAndSignOut portalDetailShowsChargesDocumentsAndUploadsFile"` -> exited 0:
    - `== static checks ==`: all `PASS` (`branch: plan-0033`)
    - `== required test names ==`: all 5 `FOUND` (`portalWrappersCallExpectedEndpointsAndHeaders`, `ownerCanInviteAndRevokePortalAccessForParty`, `portalAcceptRequiresTermsForNewUserAndRedirects`, `portalHomeListsLinkedPartiesAndSignOut`, `portalDetailShowsChargesDocumentsAndUploadsFile`)
    - `== backend tests ==`: `[INFO] Tests run: 430, Failures: 0, Errors: 0, Skipped: 0`, `PASS backend suite green`
    - `== frontend ==`: `PASS lint`, `PASS typecheck`, `Tests 135 passed (135)`, `PASS frontend tests`, `PASS build`, `PASS api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan: None.
- Follow-ups or new risks: None.
