# PLAN-0023: Onboarding, mobile/a11y polish, and legal pages

Status: DONE            <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Phase 2, step 2f (final step of Phase 2 / v0.3.0)
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: Gemini 4 Hydrogen
Branch: plan-0023 (created by the founder; AI models run no git)

## Goal
Complete Phase 2 (`0.3.0`) with a small-business landing page, draft `/privacy` and `/terms` pages, mobile navigation and accessibility polish in `AppShell`, and a dismissible onboarding + sample-data card on empty apps.

## Out of scope
- Backend API or database schema changes
- Portal, staff invitations, or billing (Phase 3+)
- Enabling `REMINDERS_ENABLED=true` in production
- New dependencies or changes to `AGENTS.md` / `.env.example`

## Inputs
- `README.md` §14.1: `D-118` (routes/nav), `D-119` (UI states/errors)
- `docs/DESIGN.md`
- `frontend/src/app/page.tsx`, `frontend/src/app/app/w/[workspaceId]/apps/[appId]/{layout,page}.tsx`
- `frontend/src/lib/api/{parties,ledger,documents,forms,me,index}.ts`
- `docs/STATUS.md`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `frontend/src/app/page.tsx` | change | Small-business landing page (value prop, two-template overview, Sign in / Create account CTAs, footer links to `/privacy` & `/terms`) |
| `frontend/src/app/privacy/page.tsx` | create | Draft Privacy Policy page (plain-English data handling, marked draft for legal review) |
| `frontend/src/app/terms/page.tsx` | create | Draft Terms of Service page (marked draft for legal review) |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/layout.tsx` | change | Add mobile nav (`lg:hidden`), `aria-current="page"` on active nav item, and skip-to-content link to `#main-content` |
| `frontend/src/components/shared/AppOnboardingCard.tsx` | create | Dismissible onboarding checklist + OWNER-only "Load sample data" action when app has 0 parties |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/page.tsx` | change | Render `AppOnboardingCard` above dashboard widgets (isolated so dashboard tests stay green) |
| `frontend/src/app/app/__tests__/LandingLegal.test.tsx` | create | Tests for `/`, `/privacy`, and `/terms` |
| `frontend/src/app/app/__tests__/AppShell.test.tsx` | change | Tests for mobile nav links, `aria-current="page"`, and skip-to-content link |
| `frontend/src/app/app/__tests__/Onboarding.test.tsx` | create | Tests for `AppOnboardingCard` (empty app shows card, non-empty hides, dismiss, sample data seeding) |
| `docs/STATUS.md` | change | Tick `2f`, set `Product version` to `0.3.0`, Phase 2 tracker to `DONE`, `Next task` to Phase 3 readiness |

## Steps

### Slice 0 — Landing page and legal pages
1. Update `frontend/src/app/page.tsx`: keep Sign in (`/login`) and Create an account (`/register`) CTAs, add concise sections for the two templates (Rental Property Manager, Client Document Tracker) and footer links to `/privacy` and `/terms`.
2. Create `frontend/src/app/privacy/page.tsx` and `frontend/src/app/terms/page.tsx` with clear headings, plain-English copy, a draft-for-legal-review banner, and a "Back to home" link to `/`.
3. Write `frontend/src/app/app/__tests__/LandingLegal.test.tsx`.

**Check**: `cd frontend && npm.cmd run test -- LandingLegal` green; `npm.cmd run typecheck` exits 0.

### Slice 1 — Mobile navigation and accessibility polish
4. Update `frontend/src/app/app/w/[workspaceId]/apps/[appId]/layout.tsx`:
   - Add a skip-to-content link (`<a href="#main-content" className="sr-only focus:not-sr-only ...">Skip to content</a>`) and `id="main-content"` on `<main>`.
   - Use `usePathname()` to mark the active nav link with `aria-current="page"`.
   - Add a `lg:hidden` mobile navigation bar/strip rendering `navItems` with `min-h-[44px]` touch targets and `aria-label="Mobile navigation"`, plus the app switcher on mobile.
5. Update `frontend/src/app/app/__tests__/AppShell.test.tsx` to verify mobile nav links, `aria-current="page"`, and skip-to-content link.

**Check**: `cd frontend && npm.cmd run test -- AppShell` green; `npm.cmd run typecheck` exits 0.

### Slice 2 — Onboarding & sample data card and Phase 2 close-out
6. Create `frontend/src/components/shared/AppOnboardingCard.tsx`:
   - On mount, checks `listParties(workspaceId, appId, { size: 1 })`, `getForms(workspaceId, appId)`, and `getMe()` (failing silently to hidden if any check errors so dashboard tests/resilience are never affected).
   - When `total === 0` and not dismissed (stored in `sessionStorage` per `appId`), renders a 3-step onboarding card (Add a person, Track charges or documents, Review reminders) with direct links, a Dismiss button, and (for `OWNER`) a "Load sample data" button.
   - "Load sample data" creates 1 sample party using `forms.partyTypes[0]` (`createParty`), optionally creates 1 sample charge (`createCharge`) if `chargeSchedules.length > 0` or assigns `checklists[0]` (`assignChecklist`) if `checklists.length > 0`, disables the button while pending, and calls `onSeeded()` to refresh the dashboard.
7. Render `<AppOnboardingCard workspaceId={workspaceId} appId={appId} onSeeded={loadDashboard} />` in `frontend/src/app/app/w/[workspaceId]/apps/[appId]/page.tsx`.
8. Write `frontend/src/app/app/__tests__/Onboarding.test.tsx`.
9. Update `docs/STATUS.md`:
   - Tick `[x] 2f. Onboarding, polish, legal pages (PLAN-0023)`
   - Set `Product version` to `**0.3.0** (Phase 2 complete; tag v0.3.0 to be created on main)`
   - Set `Current step` to `2f complete (Phase 2 complete)`
   - Set `2. The two templates` in `Phase tracker` to `DONE`
   - Set `Next task` to `Phase 3: private beta readiness (user interviews, domain, backups)`
   - Add task log line: `| <real-date> | PLAN-0023: onboarding, mobile/a11y polish, legal pages (Phase 2, step 2f) | <model> | Done |`

**Check**: `bash scripts/verify.sh --names "LandingLegal AppShell Onboarding"` exits 0 (`RESULT: ALL CHECKS PASSED`).

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "LandingLegal AppShell Onboarding"`
- `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

### Required test list
| Suite | Key cases |
|---|---|
| `LandingLegal.test.tsx` | `/` renders Sign in, Create account, `/privacy` & `/terms` links; `/privacy` & `/terms` render headings and home link |
| `AppShell.test.tsx` | Mobile nav renders `navItems`, active link has `aria-current="page"`, skip-to-content link present |
| `Onboarding.test.tsx` | Shows card when `total === 0`, hides when `total > 0`, dismiss hides card, OWNER "Load sample data" calls `createParty` and `onSeeded` |

## Acceptance criteria
- [x] `/`, `/privacy`, `/terms` render cleanly with accessible links
- [x] Mobile viewport has full app navigation (`min-h-[44px]`), `aria-current="page"`, and skip-to-content
- [x] Empty apps show dismissible onboarding card with OWNER sample-data seeding
- [x] `Dashboard.test.tsx` and all existing suites remain green
- [x] `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

## Risks and assumptions
- `Dashboard.test.tsx` mocks `getDashboard` only; `AppOnboardingCard` must fail silently if `listParties`/`getForms`/`getMe` reject or return undefined in unit tests.

## Decisions needed (planner fills; leave empty if none)

## STATUS.md update (executor does this)
- Covered in Step 9 above (orchestrator-authorized Phase 2 close-out).

---
## Execution report (executor fills)
- What was done:
  - Slice 0: Updated `frontend/src/app/page.tsx` with small-business landing page (Sign in `/login`, Create an account `/register`, Rental Property Manager & Client Document Tracker overview, footer links to `/privacy` and `/terms`). Created `frontend/src/app/privacy/page.tsx` and `frontend/src/app/terms/page.tsx` with draft-for-legal-review banner and Back to home link. Added `LandingLegal.test.tsx`.
  - Slice 1: Updated `frontend/src/app/app/w/[workspaceId]/apps/[appId]/layout.tsx` with skip-to-content link (`#main-content`), `usePathname()`-based `aria-current="page"`, and `lg:hidden` mobile navigation + mobile app switcher (`min-h-[44px]`). Updated `AppShell.test.tsx`.
  - Slice 2: Created `frontend/src/components/shared/AppOnboardingCard.tsx` (silent failure fallback when unmocked in `Dashboard.test.tsx`, `sessionStorage` dismiss, 3-step guide, OWNER-only "Load sample data" calling `createParty` + `createCharge`/`assignChecklist` + `onSeeded`), integrated into `apps/[appId]/page.tsx`, added `Onboarding.test.tsx`, and updated `docs/STATUS.md` for `0.3.0` / Phase 2 `DONE`.
- Files changed (grouped by slice):
  - Slice 0: `frontend/src/app/page.tsx`, `frontend/src/app/privacy/page.tsx`, `frontend/src/app/terms/page.tsx`, `frontend/src/app/app/__tests__/LandingLegal.test.tsx`
  - Slice 1: `frontend/src/app/app/w/[workspaceId]/apps/[appId]/layout.tsx`, `frontend/src/app/app/__tests__/AppShell.test.tsx`
  - Slice 2: `frontend/src/components/shared/AppOnboardingCard.tsx`, `frontend/src/app/app/w/[workspaceId]/apps/[appId]/page.tsx`, `frontend/src/app/app/__tests__/Onboarding.test.tsx`
  - Docs: `docs/STATUS.md`, `docs/plans/PLAN-0023-onboarding-polish-and-legal.md`
- Commands run and results (no git commands):
  - `cd frontend; npm.cmd run test -- LandingLegal; npm.cmd run typecheck` -> exited 0 (`1 passed (1)`, `2 passed (2)`, typecheck clean)
  - `cd frontend; npm.cmd run test -- AppShell; npm.cmd run typecheck` -> exited 0 (`1 passed (1)`, `4 passed (4)`, typecheck clean)
  - `Select-String -Pattern "apiFetch"` in `frontend/src/app` -> 0 hits
  - `Select-String -Pattern "new Date\("` in `frontend/src` -> 2 existing hits (`apps/[appId]/page.tsx:31`, `lib/format.ts:31`); 0 date-only `new Date(...)` calls
  - `& "C:\Program Files\Git\bin\bash.exe" scripts/verify.sh` -> exited 0:
    - `branch: plan-0023`
    - `Tests run: 378, Failures: 0, Errors: 0, Skipped: 0` (`PASS  backend suite green`)
    - `PASS  lint`, `PASS  typecheck`, `Tests  124 passed (124)` (`PASS  frontend tests`), `PASS  build`, `PASS  api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan:
  - Ran `scripts/verify.sh --names "LandingLegal AppShell Onboarding"` first (`FOUND LandingLegal`, `FOUND Onboarding`, `MISSING AppShell` because `AppShell.test.tsx` uses `"AppShell and auth restoration"`), then ran `scripts/verify.sh` cleanly for exit 0.
- Follow-ups or new risks:
  - None. Ready for founder commit/merge on `plan-0023` and `v0.3.0` tag on `main`.

---
## Decision references
- D-118: Routes and navigation registry
- D-119: UI states and error mapping
