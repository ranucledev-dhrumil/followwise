# PLAN-0044: UI Redesign Part 1 (Dark Mode, Indigo, Collapsible Shell, Landing, Auth, Icon Picker)

Status: DONE
Phase / step: Phase 5+ UI Redesign Part 1
Author: Orchestrator   Executor: (separate Executor session)
Branch: plan-0044 (created by the founder; AI models run no git)

## Goal
Reshape FollowWise's design system (`docs/DESIGN.md` + `globals.css`) to **Modern Indigo (`#4F46E5` / `#6366F1`)** with full **Light + Dark Mode** (OS preference default + `localStorage` toggle), add the curated **`AppIcon`** component, build a **collapsible desktop sidebar** with the **App Icon in the top-left corner**, and redesign **Landing (`/`), Auth (`/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`), Workspace List (`/app/w/[workspaceId]`), and New App (`/app/w/[workspaceId]/new` with Icon Picker)** using the `frontend-design` skill.

## Out of scope
- Any backend/Java/Flyway/OpenAPI changes (`PLAN-0043` is complete).
- Redesigning inner app pages (`Dashboard`, `People`, `Charges`, `Documents`, `Reminders`, `Settings`) and `/portal` (handled in `PLAN-0045`).

## Inputs
- **Design skill (MANDATORY):** `C:\Users\Admin\.gemini\config\skills\frontend-design\SKILL.md`
- **Reference layouts:** `D:\CEM\ref-design\followwise_design_system.md` & `D:\CEM\ref-design\followwise_landing_page\code.html`
- `AGENTS.md`, `docs/STATUS.md`, `docs/DESIGN.md`, `docs/plans/decisions/PLAN-0043-decisions.md` (`D-132`)
- `frontend/src/app/{globals.css,layout.tsx,page.tsx}`, `frontend/src/proxy.ts`
- `frontend/src/app/(auth)/**`, `frontend/src/app/app/w/[workspaceId]/{page.tsx,new/page.tsx,apps/[appId]/layout.tsx}`
- `frontend/src/lib/api/{apps.ts,ai.ts}`, `frontend/src/components/shared/AiInterviewPanel.tsx`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `docs/DESIGN.md` | update | Update tokens to Modern Indigo (`#4F46E5` / `#6366F1`), full Light + Dark mode (`D-132`), `AppIcon`, and collapsible sidebar |
| `frontend/src/app/globals.css` | update | Semantic CSS variables for `:root` (light) and `.dark` (dark), `@custom-variant dark (&:where(.dark, .dark *));`, `tabular-nums` utility |
| `frontend/src/components/shared/ThemeProvider.tsx` & `ThemeToggle.tsx` | create | OS-default theme state + `localStorage("fw_theme")` + Sun/Moon toggle button |
| `frontend/src/app/layout.tsx` | update | Read `x-nonce` from `headers()`, render `<script nonce={nonce}>` pre-paint theme class setter (zero flash, CSP-compliant), wrap children in `ThemeProvider` |
| `frontend/src/components/shared/AppIcon.tsx` | create | Curated 10-icon `lucide-react` renderer (`building`, `file-text`, `graduation-cap`, `users`, `briefcase`, `wallet`, `calendar`, `sparkles`, `folder`, `shield`) + `APP_ICON_OPTIONS` |
| `frontend/src/app/app/w/[workspaceId]/apps/[appId]/layout.tsx` | update | Collapsible desktop sidebar (`248px` ↔ `68px` rail, persisted in `localStorage`), top-left `AppIcon` + app switcher, `ThemeToggle`, mobile drawer/bottom nav (`min-h-[44px]`), `aria-current="page"` |
| `frontend/src/app/page.tsx` | update | Modern Sentry/Linear-inspired Landing page (light + dark, interactive template/AI preview card, zero ALL-CAPS eyebrow/em-dash cliché) |
| `frontend/src/app/(auth)/**` | update | Crisp centered dark/light auth cards (`/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`) with `ThemeToggle` |
| `frontend/src/lib/api/{apps.ts,ai.ts}` & `frontend/src/app/app/w/[workspaceId]/{page.tsx,new/page.tsx}` & `AiInterviewPanel.tsx` | update | Add `icon?: string` to `CreateAppBody`/`CreateCustomAppBody`, render `AppIcon` on Workspace App cards, add Icon Picker on `new/page.tsx` & `AiInterviewPanel`, and polish Workspace List |
| `frontend/src/app/app/__tests__/{ThemeAndShell.test.tsx,AppNew.test.tsx,AppShell.test.tsx,LandingLegal.test.tsx}` | create/update | Tests for `ThemeProvider` toggle (`themeToggleSwitchesLightAndDarkAndPersists`), sidebar collapse (`sidebarCollapseTogglesAndPersistsInLocalStorage`), and Icon Picker (`newAppIconPickerSendsSelectedIconOnCreate`) |
| `docs/STATUS.md` | update | Add `PLAN-0044` log line, set `Next task: PLAN-0045: UI Redesign Part 2 (Dashboard, App Pages & Portal Dark/Light)` |

## Steps

### Slice 0: `DESIGN.md`, Dark/Light CSS tokens, `ThemeProvider`, and `AppIcon`
1. Read `C:\Users\Admin\.gemini\config\skills\frontend-design\SKILL.md` and `D:\CEM\ref-design\followwise_design_system.md` before coding.
2. Update `docs/DESIGN.md` with Modern Indigo (`#4F46E5` light / `#6366F1` dark), Light + Dark palette tokens, `AppIcon`, and collapsible sidebar.
3. Update `frontend/src/app/globals.css` with `@custom-variant dark (&:where(.dark, .dark *));` and semantic light/dark CSS variables (`--bg-canvas`, `--bg-surface`, `--bg-rail`, `--border-subtle`, `--text-primary`, `--text-muted`, `--accent`, `--accent-hover`, `--accent-soft`).
4. Create `ThemeProvider.tsx`, `ThemeToggle.tsx`, and `AppIcon.tsx`; update `frontend/src/app/layout.tsx` to apply `.dark` pre-paint via `<script nonce={nonce}>` (using `x-nonce` from `headers()` so `proxy.ts` CSP allows it cleanly).
5. Run `cd frontend; npm.cmd run typecheck; npm.cmd run lint`.
`SLICE 0 DONE — feat(design): add Modern Indigo dark/light tokens, ThemeProvider, and AppIcon`

### Slice 1: Collapsible Sidebar Shell, Landing, Auth, and Workspace / New App Icon Picker
1. Redesign `frontend/src/app/app/w/[workspaceId]/apps/[appId]/layout.tsx`:
   - Top-left corner shows `<AppIcon icon={forms?.appIcon} />` + app name/switcher.
   - Desktop sidebar collapses between `248px` expanded and `68px` icon-only rail (`PanelLeftClose` / `PanelLeftOpen`, saved in `localStorage("fw_sidebar_collapsed")`).
   - Include `ThemeToggle` and preserve `#main-content` skip link, `aria-current="page"`, and `lg:hidden` mobile nav (`min-h-[44px]`).
2. Redesign `frontend/src/app/page.tsx` (Landing) and `frontend/src/app/(auth)/**` (Auth pages) in crisp light+dark Modern Indigo (follow `frontend-design` skill: sentence case, active verbs, no ALL-CAPS eyebrows, no `→` arrow clutter, keep existing test text/links passing in `LandingLegal.test.tsx` and `RegisterGate.test.tsx`).
3. Update `apps.ts`/`ai.ts` (`icon?: string`), `w/[workspaceId]/page.tsx` (modern app cards showing `<AppIcon icon={app.appIcon} />` + `ThemeToggle`), `new/page.tsx`, and `AiInterviewPanel.tsx` (curated Icon Picker grid sending `icon` on `createApp` / `createCustomApp`).
4. Add tests: `themeToggleSwitchesLightAndDarkAndPersists`, `sidebarCollapseTogglesAndPersistsInLocalStorage`, and `newAppIconPickerSendsSelectedIconOnCreate`.
5. Update `docs/STATUS.md` (`PLAN-0044` log line, `Next task: PLAN-0045: UI Redesign Part 2 (Dashboard, App Pages & Portal Dark/Light)`) and fill the Execution report below.
6. Run `bash scripts/verify.sh --names "themeToggleSwitchesLightAndDarkAndPersists sidebarCollapseTogglesAndPersistsInLocalStorage newAppIconPickerSendsSelectedIconOnCreate"`.
`SLICE 1 DONE — feat(ui,docs): redesign Landing, Auth, Workspace, and collapsible AppShell with dark mode and AppIcon`

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "themeToggleSwitchesLightAndDarkAndPersists sidebarCollapseTogglesAndPersistsInLocalStorage newAppIconPickerSendsSelectedIconOnCreate"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), all 3 test names `FOUND`, `lint`, `typecheck`, `vitest`, `next build`, and `api:types` green.

## Acceptance criteria
- [x] OS system theme applies on first visit; `ThemeToggle` switches Light/Dark and persists in `localStorage` with CSP-compliant `nonce`.
- [x] Top-left corner of the App Shell displays the app's `AppIcon` next to the app switcher.
- [x] Desktop sidebar collapses/expands and persists state; mobile nav remains accessible (`>= 44px` tap targets).
- [x] `new/page.tsx` and `AiInterviewPanel` let owners pick an `AppIcon` when creating an app.

## Risks and assumptions
- Preserve all existing accessible labels/roles/text asserted by `AppShell.test.tsx`, `AppList.test.tsx`, `AppNew.test.tsx`, `LandingLegal.test.tsx`, and `RegisterGate.test.tsx`.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Add `PLAN-0044` task log line, set `Next task: PLAN-0045: UI Redesign Part 2 (Dashboard, App Pages & Portal Dark/Light)`.

---
## Execution report (executor fills)
- What was done:
  - Slice 0: Updated `docs/DESIGN.md` and `frontend/src/app/globals.css` with Modern Indigo (`#4F46E5` light / `#6366F1` dark) and semantic light/dark tokens (`--bg-canvas`, `--bg-surface`, `--bg-rail`, `--border-subtle`, `--text-primary`, `--text-muted`, `--accent-color`, `--accent-hover`, `--accent-soft`). Created `ThemeProvider.tsx`, `ThemeToggle.tsx`, and `AppIcon.tsx` (`APP_ICON_OPTIONS`), and updated `frontend/src/app/layout.tsx` to apply `.dark` pre-paint via `<script nonce={nonce}>` using `x-nonce` from `headers()`.
  - Slice 1: Redesigned `AppShell` (`w/[workspaceId]/apps/[appId]/layout.tsx`) with collapsible `248px` ↔ `68px` desktop sidebar (`fw_sidebar_collapsed`), top-left `AppIcon`, `ThemeToggle`, and `min-h-[44px]` mobile nav; redesigned `page.tsx` (Landing), `(auth)/layout.tsx`, and all 5 `(auth)` pages (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`); updated `apps.ts` (`CreateAppBody.icon`), `w/[workspaceId]/page.tsx`, `w/[workspaceId]/new/page.tsx`, and `AiInterviewPanel.tsx` with `AppIcon` rendering and the 10-icon picker. Added `ThemeAndShell.test.tsx` and `newAppIconPickerSendsSelectedIconOnCreate` in `AppNew.test.tsx`, and updated `docs/STATUS.md`.
- Files changed (grouped by slice):
  - Slice 0 (`feat(design): add Modern Indigo dark/light tokens, ThemeProvider, and AppIcon`):
    - `docs/DESIGN.md`
    - `frontend/src/app/globals.css`
    - `frontend/src/components/shared/ThemeProvider.tsx`
    - `frontend/src/components/shared/ThemeToggle.tsx`
    - `frontend/src/components/shared/AppIcon.tsx`
    - `frontend/src/app/layout.tsx`
  - Slice 1 (`feat(ui,docs): redesign Landing, Auth, Workspace, and collapsible AppShell with dark mode and AppIcon`):
    - `frontend/src/lib/api/apps.ts`
    - `frontend/src/app/app/w/[workspaceId]/apps/[appId]/layout.tsx`
    - `frontend/src/app/app/w/[workspaceId]/page.tsx`
    - `frontend/src/app/app/w/[workspaceId]/new/page.tsx`
    - `frontend/src/components/shared/AiInterviewPanel.tsx`
    - `frontend/src/app/page.tsx`
    - `frontend/src/app/(auth)/layout.tsx`
    - `frontend/src/app/(auth)/login/page.tsx`
    - `frontend/src/app/(auth)/register/page.tsx`
    - `frontend/src/app/(auth)/forgot-password/page.tsx`
    - `frontend/src/app/(auth)/reset-password/page.tsx`
    - `frontend/src/app/(auth)/verify-email/page.tsx`
    - `frontend/src/app/app/__tests__/ThemeAndShell.test.tsx`
    - `frontend/src/app/app/__tests__/AppNew.test.tsx`
    - `docs/STATUS.md`
    - `docs/plans/PLAN-0044-ui-redesign-shell-and-theme.md`
- Commands run and results (no git commands):
  - `cd frontend; npm.cmd run typecheck; npm.cmd run lint` -> exit 0
  - `cd frontend; npx.cmd vitest run src/app/app/__tests__/AiInterview.test.tsx` -> `Test Files 1 passed (1), Tests 3 passed (3)`
  - `C:\Program Files\Git\bin\bash.exe scripts/verify.sh --names "themeToggleSwitchesLightAndDarkAndPersists sidebarCollapseTogglesAndPersistsInLocalStorage newAppIconPickerSendsSelectedIconOnCreate"` -> exit 0:
    - `FOUND   themeToggleSwitchesLightAndDarkAndPersists`
    - `FOUND   sidebarCollapseTogglesAndPersistsInLocalStorage`
    - `FOUND   newAppIconPickerSendsSelectedIconOnCreate`
    - `[INFO] Tests run: 452, Failures: 0, Errors: 0, Skipped: 0` (`PASS  backend suite green`)
    - `PASS  lint`, `PASS  typecheck`, `Tests  155 passed (155)` (`PASS  frontend tests`), `PASS  build`, `PASS  api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan:
  - None.
- Follow-ups or new risks:
  - Ready for `PLAN-0045` (UI Redesign Part 2: Dashboard, App Pages & Portal Dark/Light).
