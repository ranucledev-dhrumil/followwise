# PLAN-0045: UI Redesign Part 2 (Dashboard, App Pages, Settings AppIcon & Portal)

Status: DONE
Phase / step: Phase 5+ UI Redesign Part 2
Author: Orchestrator   Executor: (separate Executor session)
Branch: plan-0045 (created by the founder; AI models run no git)

## Goal
Complete the Modern Indigo (`#4F46E5` / `#6366F1`) Light + Dark UI redesign across all remaining screens — Shared Components, App Dashboard, People, Charges, Documents, Reminders, Settings (adding an **App Icon editor**), and the Tracked-Person Portal (`/portal`, `/portal/[partyId]`, `/portal/accept`) — using the `frontend-design` skill and `D:\CEM\ref-design`.

## Out of scope
- Any backend/Java/Flyway/OpenAPI changes.
- Phase 6 growth features (`PLAN-0046`).

## Inputs
- **Design skill (MANDATORY):** `C:\Users\Admin\.gemini\config\skills\frontend-design\SKILL.md`
- **Reference layouts:** `D:\CEM\ref-design\followwise_design_system.md`, `D:\CEM\ref-design\followwise_dashboard\code.html`, `D:\CEM\ref-design\followwise_tenant_portal\code.html`
- `AGENTS.md`, `docs/STATUS.md`, `docs/DESIGN.md`
- `frontend/src/app/globals.css`, `frontend/src/components/shared/**`
- `frontend/src/app/app/w/[workspaceId]/apps/[appId]/**`
- `frontend/src/app/portal/**`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `frontend/src/components/shared/{EmptyState.tsx,ErrorState.tsx,ChargeStatusBadge.tsx,DocumentStatusBadge.tsx,AppOnboardingCard.tsx,DynamicPartyForm.tsx,PartyLedgerSection.tsx,PartyDocumentsSection.tsx,PartyPortalSection.tsx,WorkspaceBillingCard.tsx}` | update | Replace hardcoded light-only hex classes with semantic Light/Dark tokens (`bg-card`, `bg-surface`, `border-subtle`, `text-ink`, `text-ink-muted`, `dark:` semantic badge pills) |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/page.tsx` | update | Redesign App Dashboard (KPI strip with `tabular-nums`, scannable list cards with initials badges, clean month selector, dark/light polish) |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/{parties/**,charges/**,documents/**,reminders/page.tsx}` | update | Apply semantic dark/light tokens, `tabular-nums` on money/date tables, and crisp `1px` borders |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/settings/page.tsx` | update | Apply semantic dark/light tokens and add `OWNER` **App Icon** picker saving `definition.icon` via `updateAppDefinition` |
| `frontend/src/app/portal/{page.tsx,accept/page.tsx,[partyId]/page.tsx}` | update | Redesign Portal with `<AppIcon icon={...} />`, `ThemeToggle`, 2-column `Your Details` grid, `ledgerMode`-aware financial card, and prominent upload/download rows |
| `frontend/src/app/app/__tests__/{AppSettings.test.tsx,PortalHome.test.tsx}` | update | Add `ownerCanUpdateAppIconViaSettings` and `portalShowsAppIconAndThemeToggle` |
| `docs/STATUS.md` | update | Add `PLAN-0045` log line, set `Next task: PLAN-0046: Phase 6 growth features` |

## Steps

### Slice 0: Shared components, semantic dark/light badges, and App Dashboard
1. Read `C:\Users\Admin\.gemini\config\skills\frontend-design\SKILL.md`, `D:\CEM\ref-design\followwise_dashboard\code.html`, and `D:\CEM\ref-design\followwise_tenant_portal\code.html`.
2. Update all shared components (`EmptyState`, `ErrorState`, `ChargeStatusBadge`, `DocumentStatusBadge`, `AppOnboardingCard`, `DynamicPartyForm`, `PartyLedgerSection`, `PartyDocumentsSection`, `PartyPortalSection`, `WorkspaceBillingCard`) to use semantic Light/Dark tokens (`bg-card`, `bg-surface`, `border-subtle`, `text-ink`, `text-ink-muted`, `tabular-nums`, and accessible `dark:` status pill colors with icon + label).
3. Redesign `frontend/src/app/app/w/[workspaceId]/apps/[appId]/page.tsx` (App Dashboard) with clean KPI cards, list cards, and dark/light contrast while preserving all existing `Dashboard.test.tsx` and `Onboarding.test.tsx` assertions.
4. Run `cd frontend; npm.cmd run test -- Dashboard Onboarding PartyLedger PartyDocuments PartyPortalSection WorkspaceBilling; npm.cmd run typecheck`.
`SLICE 0 DONE — feat(ui): redesign shared components and App Dashboard with dark/light tokens`

### Slice 1: People, Charges, Documents, Reminders, Settings AppIcon Editor, Portal, and `STATUS.md`
1. Apply semantic Light/Dark tokens and `tabular-nums` polish to `parties/**`, `charges/**`, `documents/**`, and `reminders/page.tsx`.
2. Update `settings/page.tsx` with semantic Light/Dark tokens and add an **App Icon** selector (`APP_ICON_OPTIONS` + `<AppIcon />`) so `OWNER` can change `definition.icon` and save via `updateAppDefinition`.
3. Redesign `frontend/src/app/portal/page.tsx`, `portal/accept/page.tsx`, and `portal/[partyId]/page.tsx` (top bar with `<AppIcon icon={party.appIcon} />`, `ThemeToggle`, Sign out, 2-column `Your Details` grid, `ledgerMode`-aware financial card, and clean upload/download rows).
4. Add tests: `ownerCanUpdateAppIconViaSettings` (`AppSettings.test.tsx`) and `portalShowsAppIconAndThemeToggle` (`PortalHome.test.tsx`).
5. Update `docs/STATUS.md` (`PLAN-0045` log line, `Next task: PLAN-0046: Phase 6 growth features`) and fill the Execution report below.
6. Run `bash scripts/verify.sh --names "ownerCanUpdateAppIconViaSettings portalShowsAppIconAndThemeToggle"`.
`SLICE 1 DONE — feat(ui,portal,docs): complete dark/light redesign across app pages, Settings AppIcon, and Portal`

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "ownerCanUpdateAppIconViaSettings portalShowsAppIconAndThemeToggle"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), both test names `FOUND`, `lint`, `typecheck`, `vitest`, `next build`, and `api:types` green.

## Acceptance criteria
- [x] All inner app pages, shared components, and `/portal` screens support both Light and Dark mode with WCAG AA contrast and `tabular-nums`.
- [x] `OWNER` can update an app's `AppIcon` in Settings.
- [x] Portal screens display `AppIcon` and `ThemeToggle` while preserving `Your Details`, `ledgerMode`, and upload/download flows.
- [x] All existing 155+ frontend tests remain green.

## Risks and assumptions
- Preserve existing accessible labels/roles/text in `PeopleList`, `PeopleForm`, `ChargesList`, `ChargeDetail`, `DocumentsList`, `DocumentDetail`, `RemindersPage`, `AppSettings`, `PortalHome`, `PortalAccept`, and `PortalPartyDetail`.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Add `PLAN-0045` task log line, set `Next task: PLAN-0046: Phase 6 growth features`.

---
## Execution report (executor fills)
- What was done:
  - Slice 0: Updated all shared components (`EmptyState`, `ErrorState`, `DocumentStatusBadge`, `AppOnboardingCard`, `DynamicPartyForm`, `PartyLedgerSection`, `PartyDocumentsSection`, `PartyPortalSection`, `WorkspaceBillingCard`) and the App Dashboard (`apps/[appId]/page.tsx`) to use semantic Light/Dark tokens (`bg-card`, `bg-surface`, `border-subtle`, `divide-subtle`, `text-ink`, `text-ink-muted`, `tabular-nums`, and accessible `dark:` status pills with icon + label).
  - Slice 1: Updated `parties/**`, `charges/**`, `documents/**`, and `reminders/page.tsx` with semantic Light/Dark tokens; added the `OWNER` **App Icon** selector (`APP_ICON_OPTIONS` + `<AppIcon />`) in `settings/page.tsx` saving `definition.icon` via `updateAppDefinition`; redesigned `/portal`, `/portal/accept`, and `/portal/[partyId]` with `<AppIcon />`, `<ThemeToggle />`, and semantic Light/Dark tokens. Added `ownerCanUpdateAppIconViaSettings` (`AppSettings.test.tsx`) and `portalShowsAppIconAndThemeToggle` (`PortalHome.test.tsx`), and updated `docs/STATUS.md`.
- Files changed (grouped by slice):
  - Slice 0 (`feat(ui): redesign shared components and App Dashboard with dark/light tokens`):
    - `frontend/src/components/shared/{EmptyState.tsx,ErrorState.tsx,DocumentStatusBadge.tsx,AppOnboardingCard.tsx,DynamicPartyForm.tsx,PartyLedgerSection.tsx,PartyDocumentsSection.tsx,PartyPortalSection.tsx,WorkspaceBillingCard.tsx}`
    - `frontend/src/app/app/w/[workspaceId]/apps/[appId]/page.tsx`
  - Slice 1 (`feat(ui,portal,docs): complete dark/light redesign across app pages, Settings AppIcon, and Portal`):
    - `frontend/src/app/app/w/[workspaceId]/apps/[appId]/parties/{[partyType]/page.tsx,[partyType]/new/page.tsx,[partyType]/[partyId]/page.tsx}`
    - `frontend/src/app/app/w/[workspaceId]/apps/[appId]/charges/{page.tsx,[chargeId]/page.tsx}`
    - `frontend/src/app/app/w/[workspaceId]/apps/[appId]/documents/{page.tsx,[requestId]/page.tsx}`
    - `frontend/src/app/app/w/[workspaceId]/apps/[appId]/reminders/page.tsx`
    - `frontend/src/app/app/w/[workspaceId]/apps/[appId]/settings/page.tsx`
    - `frontend/src/app/portal/{page.tsx,accept/page.tsx,[partyId]/page.tsx}`
    - `frontend/src/app/app/__tests__/{AppSettings.test.tsx,PortalHome.test.tsx}`
    - `docs/STATUS.md`
    - `docs/plans/PLAN-0045-ui-redesign-pages-and-portal.md`
- Commands run and results (no git commands):
  - `cd frontend; npx.cmd vitest run Dashboard Onboarding PartyLedger PartyDocuments PartyPortalSection WorkspaceBilling; npm.cmd run typecheck` -> `Test Files 6 passed (6), Tests 23 passed (23)` + `tsc --noEmit` exit 0
  - `cd frontend; npx.cmd vitest run src/app/app/__tests__/AppSettings.test.tsx src/app/app/__tests__/PortalHome.test.tsx` -> `Test Files 2 passed (2), Tests 7 passed (7)`
  - `C:\Program Files\Git\bin\bash.exe scripts/verify.sh --names "ownerCanUpdateAppIconViaSettings portalShowsAppIconAndThemeToggle"` -> exit 0:
    - `FOUND   ownerCanUpdateAppIconViaSettings`
    - `FOUND   portalShowsAppIconAndThemeToggle`
    - `[INFO] Tests run: 452, Failures: 0, Errors: 0, Skipped: 0` (`PASS  backend suite green`)
    - `PASS  lint`, `PASS  typecheck`, `Tests  157 passed (157)` (`PASS  frontend tests`), `PASS  build`, `PASS  api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan:
  - `ChargeStatusBadge.tsx` did not exist as a standalone file; charge status pills in `PartyLedgerSection.tsx` and `portal/[partyId]/page.tsx` were updated directly.
- Follow-ups or new risks:
  - Ready for `PLAN-0046` (Phase 6 growth features).
