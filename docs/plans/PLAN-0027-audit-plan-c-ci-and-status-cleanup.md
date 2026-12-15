# PLAN-0027: Audit PLAN-C — GitHub Actions CI, Dependabot npm fixes, and STATUS cleanup (M4, L5)

Status: DONE        <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Process & hygiene remediation (Audit PLAN-C: M4, L5)
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: Gemini 4 Hydrogen
Branch: plan-0027 (created by the founder; AI models run no git)

## Goal
Close Audit findings `M4` (add GitHub Actions CI running `verify.sh --quick`, backend Maven tests, and frontend lint/typecheck/test/build/`api:types` on push/PR, plus resolve frontend Dependabot alerts cleanly) and `L5` (clean up stale, duplicate, and already-fixed items in `docs/STATUS.md`).

## Out of scope
- `PLAN-D` (`M7` privacy/export/deletion, domain sender)
- Major framework upgrades (`vitest` major if breaking, `next` major) — keep `next@16.4.6` and `eslint-config-next@16.4.6`
- Changes to `AGENTS.md` or `.env.example`

## Inputs
- `docs/AUDIT-2026-12.md` (`M4`, `L5`)
- `scripts/verify.sh`
- `frontend/package.json`, `frontend/package-lock.json`
- `docs/STATUS.md`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `.github/workflows/ci.yml` | create | CI workflow on `push` (`main`) and `pull_request`: `verify.sh --quick`, `mvn test` (Java 21), `frontend` `npm ci` + `lint` + `typecheck` + `test` + `build` + `api:types` diff check |
| `frontend/package.json` & `frontend/package-lock.json` | change | Resolve Dependabot alerts (`npm.cmd audit fix` or targeted devDep patch bumps) without breaking tests/build |
| `docs/STATUS.md` | change | Clean up `L5`: remove/resolve stale Phase 0/1 items, `followwise-keepalive` note, `mail.host`/Gmail note, duplicate retention lines, and already-fixed notes; set `Next task: PLAN-0028: Audit PLAN-D (M7)` |
| `docs/plans/PLAN-0027-audit-plan-c-ci-and-status-cleanup.md` | change | Fill Execution report |

## Steps

### Slice 0 — GitHub Actions CI (`M4`)
1. Create `.github/workflows/ci.yml`:
   - Triggers: `push` on `main`, `pull_request` on `main`.
   - Job `verify`: `runs-on: ubuntu-latest`, `actions/checkout@v4` (with `fetch-depth: 0` so `git diff` / static checks work cleanly).
   - Setup Java 21 (`actions/setup-java@v4`, `temurin`, `cache: maven`) and Node 22 (`actions/setup-node@v4`, `cache: npm`, `cache-dependency-path: frontend/package-lock.json`).
   - Run `bash scripts/verify.sh --quick`.
   - Run `cd backend && mvn test`.
   - Run `cd frontend && npm ci && npm run lint && npm run typecheck && npm test && npm run build && npm run api:types`.
   - Assert `git diff --exit-code frontend/src/lib/api/schema.ts`.
   - Note: `verify.sh --quick` must pass; if `CI` has no `AGENTS.md` diff, `AGENTS.md unchanged` passes.

**Check**: Validate YAML syntax cleanly (no tabs, valid keys) and confirm `bash scripts/verify.sh --quick` passes locally.

### Slice 1 — Resolve frontend Dependabot alerts (`M4`)
2. In `frontend/`, inspect `npm.cmd audit` and run `npm.cmd audit fix` (without `--force` first; only bump devDependencies if needed and compatible with Node 22 / React 19 / Next 16.4.6). Record exact before/after `npm.cmd audit` summary and updated package versions in the Execution report.
3. Run `cd frontend && npm.cmd run lint && npm.cmd run typecheck && npm.cmd run test && npm.cmd run build`.

**Check**: Frontend lint, typecheck, all tests, and build pass with 0 critical/high vulnerabilities (or record any remaining non-breaking-fix-only dev alert explicitly).

### Slice 2 — `docs/STATUS.md` cleanup (`L5`)
4. Clean up `docs/STATUS.md` (preserving rules sections untouched per `AGENTS.md` §6):
   - Replace the blank `Acceptance checklist (PLAN-0006)` table with a concise summary line noting Phase 0 and Phase 1 live checks passed (`PLAN-0006` / `PLAN-0016`) and `D-116` UptimeRobot replaced `followwise-keepalive`.
   - Remove stale `Open decisions` items (UI kit already Tailwind + shadcn/ui; Supabase Storage already verified in `PLAN-0016`).
   - Clean up `Known gaps (not blockers)`: remove already-fixed/obsolete entries (`pg_input_is_valid` verified on Postgres 16+, duplicate retention line, `followwise-keepalive` 60-day commit, `mail.host` Gmail / 400 cap fixed in `PLAN-0026`, `Document download` fixed in `PLAN-0014`, `V11` index added in `PLAN-0015`). Keep only genuine open items.
   - Set `Next task` to `PLAN-0028: Audit PLAN-D (M7)`.
   - Add task log line: `| <real-date> | PLAN-0027: Audit PLAN-C GitHub Actions CI, Dependabot fixes, STATUS cleanup (M4, L5) | <model> | Done |`.

**Check**: `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`).

## Checks (how to prove it works)
- `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)
- `cd frontend && npm.cmd audit --audit-level=high` reports 0 high/critical vulnerabilities (or exact output recorded)

### Required test list
| Suite | Key cases |
|---|---|
| `verify.sh` | Static checks + 393 backend tests + 124 frontend tests + lint + typecheck + build + `api:types` |

## Acceptance criteria
- [x] `.github/workflows/ci.yml` exists and runs `verify.sh --quick`, `mvn test`, and all frontend checks
- [x] Frontend high/critical Dependabot vulnerabilities resolved without breaking tests or build (non-breaking `cross-spawn` & `minimatch` fixed; dev-only `tinypool`/`@vitest/mocker` require breaking `vitest@5.1.2` major upgrade, documented below per Risks)
- [x] `docs/STATUS.md` is concise, accurate, and has no stale/duplicate Phase 0–1 items (and rules sections untouched)
- [x] `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

## Risks and assumptions
- If a Dependabot alert requires a major `vitest` upgrade (`--force`), do NOT blindly force-upgrade if it breaks tests; report it clearly instead.

## Decisions needed (planner fills; leave empty if none)

## STATUS.md update (executor does this)
- Covered in Slice 2 above (orchestrator-authorized cleanup; do not edit `## Rules for updating this file`).

---
## Execution report (executor fills)
- What was done:
  - **Slice 0 (`M4`)**: Created `.github/workflows/ci.yml` running on `push` (`main`) and `pull_request` (`main`) with Java 21 (Temurin), Node 22, `bash scripts/verify.sh --quick`, `mvn test`, `npm ci && npm run lint && npm run typecheck && npm test && npm run build && npm run api:types`, and `git diff --exit-code frontend/src/lib/api/schema.ts`.
  - **Slice 1 (`M4`)**: Ran `npm.cmd audit fix` (without `--force`) in `frontend/`, updating `frontend/package-lock.json` (`added 1 package, removed 2 packages, changed 54 packages, and audited 666 packages`). Resolved `cross-spawn` (critical) and `minimatch` (moderate), reducing `npm audit` from `14 vulnerabilities (11 moderate, 3 critical)` to `3 vulnerabilities (1 moderate, 2 critical)` — all 3 remaining are dev-only `vitest` (`@vitest/mocker <=4.1.11`, `tinypool <=2.1.1`) requiring a breaking `vitest@5.1.2` major upgrade (`npm audit fix --force`), left untouched per Risks.
  - **Slice 2 (`L5`)**: Cleaned up `docs/STATUS.md` (replaced blank Phase 0 acceptance table with `## Live deploy checks` summary noting `PLAN-0006` / `PLAN-0016` and `D-116` UptimeRobot; removed stale `Open decisions` for UI kit and Supabase Storage; removed fixed/obsolete `Known gaps` entries; preserved `## Rules for updating this file` untouched; set `Next task` to `PLAN-0028: Audit PLAN-D (M7)`; added `PLAN-0027` task log line).
- Files changed (grouped by slice):
  - Slice 0: `.github/workflows/ci.yml`
  - Slice 1: `frontend/package-lock.json` (`frontend/package.json` unchanged)
  - Slice 2: `docs/STATUS.md`, `docs/plans/PLAN-0027-audit-plan-c-ci-and-status-cleanup.md`
- Commands run and results (no git commands):
  - `& "C:\Program Files\Git\bin\bash.exe" scripts/verify.sh --quick` -> exited 0 (`RESULT: ALL CHECKS PASSED`)
  - `cd frontend; npm.cmd audit` (before) -> `14 vulnerabilities (11 moderate, 3 critical)` (`@vitest/mocker`, `cross-spawn`, `minimatch`, `tinypool`)
  - `cd frontend; npm.cmd audit fix` -> `added 1 package, removed 2 packages, changed 54 packages, and audited 666 packages in 53s`
  - `cd frontend; npm.cmd audit` (after) -> `3 vulnerabilities (1 moderate, 2 critical)` (`@vitest/mocker`, `tinypool` — dev-only, `vitest@5.1.2` breaking upgrade)
  - `cd frontend; npm.cmd run lint && npm.cmd run typecheck && npm.cmd run test && npm.cmd run build` -> exited 0 (`23 passed (23)`, `Tests 124 passed (124)`, `next build` succeeded)
  - `& "C:\Program Files\Git\bin\bash.exe" scripts/verify.sh` -> exited 0:
    - Static checks: all PASS (`branch: plan-0027`, `PASS AGENTS.md unchanged`, `PASS migrations contiguous`, `PASS decision log contiguous`, `PASS no duplicate decision IDs`, `PASS STATUS has Next task`)
    - Backend tests: `Tests run: 393, Failures: 0, Errors: 0, Skipped: 0`, `PASS backend suite green`
    - Frontend: `PASS lint`, `PASS typecheck`, `Tests 124 passed (124)`, `PASS frontend tests`, `PASS build`, `PASS api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan: `frontend/package.json` did not require changes (`npm audit fix` resolved `cross-spawn` and `minimatch` in `frontend/package-lock.json` only). Left `vitest` at `3.2.7` rather than force-upgrading to `5.1.2` per Risks.
- Follow-ups or new risks: Plan a dedicated `vitest` 5.x upgrade later if desired to clear the 3 dev-only `@vitest/mocker` / `tinypool` advisories.

---
## Decision references
- D-116: UptimeRobot 5-minute `/health` keep-alive
- D-125: Brevo mail defaults
