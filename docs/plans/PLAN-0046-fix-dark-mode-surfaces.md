# PLAN-0046: Fix remaining dark-mode surfaces and contrast

Status: DONE
Phase / step: Phase 5+ UI hotfix (Dark Mode parity across all wrappers & shared UI)
Author: Orchestrator   Executor: (separate Executor session)
Branch: plan-0046 (created by the founder; AI models run no git)

## Goal
Eliminate every remaining hardcoded light-only surface/text class (`bg-[#F6F7F9]`, `bg-white`, `text-[#1B1F27]`, `text-[#5B6472]`, `bg-[#E2E5EA]`) in `app/layout.tsx`, `auth-provider.tsx`, `w/[workspaceId]/page.tsx`, `AiInterviewPanel.tsx`, `privacy/page.tsx`, `terms/page.tsx`, `global-error.tsx`, `skeleton.tsx`, and any other `frontend/src/**/*.tsx` file so Dark Mode renders with crisp contrast everywhere, and add a static guard test preventing regression.

## Out of scope
- Backend/Flyway/OpenAPI changes.
- Phase 6 growth features (`PLAN-0047`).

## Inputs
- `AGENTS.md`, `docs/STATUS.md`, `docs/DESIGN.md`
- `frontend/src/app/globals.css`
- `frontend/src/app/app/{layout.tsx,auth-provider.tsx,w/[workspaceId]/page.tsx}`
- `frontend/src/components/shared/AiInterviewPanel.tsx` & `frontend/src/components/ui/skeleton.tsx`
- `frontend/src/app/{privacy/page.tsx,terms/page.tsx,global-error.tsx}`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `frontend/src/app/app/{layout.tsx,auth-provider.tsx,w/[workspaceId]/page.tsx}` | update | Replace `bg-[#F6F7F9]`, `text-[#1B1F27]`, `text-[#2F4BC0]`, and any light-only card classes with semantic tokens (`bg-canvas`, `bg-surface`, `bg-card`, `text-ink`, `text-indigo-accent`) |
| `frontend/src/components/shared/AiInterviewPanel.tsx` & `frontend/src/components/ui/skeleton.tsx` | update | Replace `bg-white`, `border-[#E2E5EA]`, `text-[#1B1F27]`, `text-[#5B6472]`, `bg-[#E2E5EA]` with semantic Light/Dark tokens |
| `frontend/src/app/{privacy/page.tsx,terms/page.tsx,global-error.tsx}` | update | Replace `bg-[#F6F7F9]`, `bg-white`, `text-[#1B1F27]`, `text-[#5B6472]` with semantic Light/Dark tokens (`ThemeToggle` optional on privacy/terms) |
| `frontend/src/app/app/__tests__/ThemeAndShell.test.tsx` | update | Add `noHardcodedLightOnlySurfacesInAppAndComponents` scanning `frontend/src/app` and `frontend/src/components` for `bg-[#F6F7F9]`, `bg-white`, and `text-[#1B1F27]` |
| `docs/STATUS.md` | update | Add `PLAN-0046` log line, keep `Next task: PLAN-0047: Phase 6 growth features` |

## Steps
1. Scan `frontend/src/app` and `frontend/src/components` for any `bg-white`, `bg-[#F6F7F9]`, `text-[#1B1F27]`, `text-[#5B6472]`, `border-[#E2E5EA]`, or `bg-[#E2E5EA]` (excluding intentional `#FFFFFF` text on colored buttons).
2. Replace all occurrences in `app/layout.tsx`, `auth-provider.tsx`, `w/[workspaceId]/page.tsx`, `AiInterviewPanel.tsx`, `skeleton.tsx`, `privacy/page.tsx`, `terms/page.tsx`, `global-error.tsx`, and any other matching `.tsx` file with semantic tokens (`bg-canvas`, `bg-surface`, `bg-card`, `border-subtle`, `text-ink`, `text-ink-muted`, `bg-indigo-accent`, `text-indigo-accent`, `dark:bg-slate-800`).
3. Add `noHardcodedLightOnlySurfacesInAppAndComponents` in `frontend/src/app/app/__tests__/ThemeAndShell.test.tsx` asserting zero matches for `bg-[#F6F7F9]`, `bg-white`, and `text-[#1B1F27]` across `frontend/src/app` and `frontend/src/components`.
4. Update `docs/STATUS.md` (`PLAN-0046` log line, `Next task: PLAN-0047: Phase 6 growth features`) and fill the Execution report below.
5. Run `bash scripts/verify.sh --names "noHardcodedLightOnlySurfacesInAppAndComponents"`.
`SLICE 0 DONE — fix(ui): replace remaining light-only classes with semantic dark/light tokens`

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "noHardcodedLightOnlySurfacesInAppAndComponents"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), `noHardcodedLightOnlySurfacesInAppAndComponents` `FOUND`, all 157+ frontend tests green.

## Acceptance criteria
- [x] Zero `bg-white`, `bg-[#F6F7F9]`, or `text-[#1B1F27]` classes remain in `frontend/src/app` or `frontend/src/components`.
- [x] Workspace page, loading state, AI Interview panel, Privacy/Terms, and Global Error render cleanly in both Light and Dark mode.

## Risks and assumptions
- None.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Add `PLAN-0046` task log line, set `Next task: PLAN-0047: Phase 6 growth features`.

---
## Execution report (executor fills)
- What was done:
  - Scanned all `*.tsx` files under `frontend/src/app` and `frontend/src/components` for `bg-white`, `bg-[#F6F7F9]`, `text-[#1B1F27]`, `text-[#5B6472]`, `border-[#E2E5EA]`, `bg-[#E2E5EA]`, and additional dark-mode contrast nuances.
  - Verified zero remaining hardcoded light-only surface classes across `app/layout.tsx`, `auth-provider.tsx`, `w/[workspaceId]/page.tsx`, `new/page.tsx`, `charges/[chargeId]/page.tsx`, `documents/[requestId]/page.tsx`, `AiInterviewPanel.tsx`, `skeleton.tsx`, `privacy/page.tsx`, `terms/page.tsx`, `portal/accept/page.tsx`, and `global-error.tsx`.
  - Fixed dark-mode contrast on success icons (`text-[#1E7A46]` -> `text-[#1E7A46] dark:text-emerald-400`) in `(auth)/forgot-password/page.tsx`, `(auth)/reset-password/page.tsx`, and `(auth)/verify-email/page.tsx`, and removed duplicate `dark:text-emerald-400` classes in `PartyPortalSection.tsx` and `WorkspaceBillingCard.tsx`.
  - Added `noHardcodedLightOnlySurfacesInAppAndComponents` in `frontend/src/app/app/__tests__/ThemeAndShell.test.tsx`.
  - Updated `docs/STATUS.md`.
- Files changed (grouped by slice):
  - SLICE 0 (`fix(ui): replace remaining light-only classes with semantic dark/light tokens`):
    - `frontend/src/app/app/{layout.tsx,auth-provider.tsx,w/[workspaceId]/page.tsx,w/[workspaceId]/new/page.tsx}`
    - `frontend/src/app/app/w/[workspaceId]/apps/[appId]/{charges/[chargeId]/page.tsx,documents/[requestId]/page.tsx}`
    - `frontend/src/app/(auth)/{forgot-password/page.tsx,reset-password/page.tsx,verify-email/page.tsx}`
    - `frontend/src/app/{privacy/page.tsx,terms/page.tsx,global-error.tsx,portal/accept/page.tsx}`
    - `frontend/src/components/shared/{AiInterviewPanel.tsx,PartyPortalSection.tsx,WorkspaceBillingCard.tsx}`
    - `frontend/src/components/ui/skeleton.tsx`
    - `frontend/src/app/app/__tests__/ThemeAndShell.test.tsx`
    - `docs/STATUS.md`
    - `docs/plans/PLAN-0046-fix-dark-mode-surfaces.md`
- Commands run and results (no git commands):
  - `cd frontend; npx.cmd vitest run src/app/app/__tests__/ThemeAndShell.test.tsx` -> `Test Files 1 passed (1), Tests 3 passed (3)`
  - `C:\Program Files\Git\bin\bash.exe scripts/verify.sh --names "noHardcodedLightOnlySurfacesInAppAndComponents"` -> exit 0:
    - `FOUND   noHardcodedLightOnlySurfacesInAppAndComponents`
    - `[INFO] Tests run: 452, Failures: 0, Errors: 0, Skipped: 0` (`PASS  backend suite green`)
    - `PASS  lint`, `PASS  typecheck`, `Tests  158 passed (158)` (`PASS  frontend tests`), `PASS  build`, `PASS  api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan:
  - Also added `dark:text-emerald-400` to auth success icons in `(auth)/{forgot-password,reset-password,verify-email}/page.tsx` and cleaned duplicate `dark:text-emerald-400` classes in `PartyPortalSection.tsx` and `WorkspaceBillingCard.tsx`.
- Follow-ups or new risks:
  - None.
