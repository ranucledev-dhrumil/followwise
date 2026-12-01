# PLAN-0018: Chore — Next.js security patch, verify.sh static fixes, and Phase 1 closing docs

Status: DONE             <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Phase 2 maintenance (between 2a and 2b)
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: Gemini 4 Hydrogen
Branch: plan-0018 (created by the founder; AI models run no git)

## Goal
Patch `next` and `eslint-config-next` from `16.4.4` to `16.4.6` (latest `16.4.x` security release), fix the three `scripts/verify.sh` static check failures (`verify.sh` self-match, `DocumentService.java:226` locale-less `toLowerCase()`, missing `D-116`), and reconcile `docs/STATUS.md` Phase 0/1 state.

## VERIFY results
- `npm.cmd view next dist-tags` and `npm.cmd view eslint-config-next dist-tags`: `latest` is `16.4.6` (patches November 2026 Next.js 16.4.4 vulnerabilities; 16.4.5+ required).
- `frontend/src`: `use cache`, `runtime = 'edge'`, `next/image` have 0 hits.

## Out of scope
- Any new product features or People screens (`PLAN-0019`)
- Changes to `AGENTS.md` or `.env.example`
- Backend API or database schema changes

## Inputs
- `docs/plans/decisions/PLAN-0018-decisions.md` (insert `D-116` verbatim between `D-115` and `D-117` in `README.md` §14.1)
- `frontend/package.json`, `frontend/package-lock.json`
- `scripts/verify.sh`
- `backend/src/main/java/com/followwise/document/DocumentService.java` (around line 226)
- `docs/STATUS.md`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `frontend/package.json` | change | Pin `next` and `eslint-config-next` to `16.4.6` |
| `frontend/package-lock.json` | change | Updated lockfile from `npm install` |
| `scripts/verify.sh` | change | Exclude `scripts/verify.sh` from its own secret-pattern grep on line 28 |
| `backend/src/main/java/com/followwise/document/DocumentService.java` | change | Use `toLowerCase(Locale.ROOT)` on line 226 |
| `README.md` | change | Insert `D-116` between `D-115` and `D-117` verbatim from `PLAN-0018-decisions.md` |
| `docs/STATUS.md` | change | Reconcile Phase 0/1 tracker to `DONE`, version to `0.2.0` (Phase 2 in progress), add task log line |

## Steps

### Slice 0 — Next.js security patch
1. In `frontend/`, install `next@16.4.6` and `eslint-config-next@16.4.6` (exact pin or matching existing `package.json` style): `cd frontend && npm install next@16.4.6 eslint-config-next@16.4.6`.
2. Clear `frontend/.next` if present, then run `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`. Confirm the `next@16.4.4` security vulnerability warning is gone.

**Check**: `npm run lint && npm run typecheck && npm run test && npm run build` all exit 0 with no security warning.

### Slice 1 — Fix the 3 `scripts/verify.sh` static failures
3. In `scripts/verify.sh` line 28, exclude `scripts/verify.sh` from its own secret-pattern grep by piping `git ls-files` through `grep -v '^scripts/verify\.sh$'` before `xargs` (keep the existing secret-pattern regex unchanged).
4. In `backend/src/main/java/com/followwise/document/DocumentService.java` line 226, change `status.trim().toLowerCase()` to `status.trim().toLowerCase(Locale.ROOT)` (importing `java.util.Locale` if needed).
5. In `README.md` section 14.1, insert `D-116` between `D-115` and `D-117` verbatim from `docs/plans/decisions/PLAN-0018-decisions.md`.

**Check**: `bash scripts/verify.sh --quick` prints `RESULT: ALL CHECKS PASSED`.

### Slice 2 — Reconcile `docs/STATUS.md`
6. Update `docs/STATUS.md` (orchestrator-approved reconciliation for Phase 1 close-out):
   - Set `Last updated` to `<real-date> by <model> (PLAN-0018)`.
   - Set `Product version` to `**0.2.0** (Phase 1 complete; Phase 2 in progress; tag v0.2.0 to be created on main)`.
   - Set `Docs baseline` to `README v1.2 (decision log D-01 to D-121)`.
   - In `Phase tracker`, set `0. Foundations` and `1. Engine core` Status to `DONE`.
   - Keep `Next task` as `PLAN-0019: people screens (Phase 2, step 2b)`.
   - Add task log line: `| <real-date> | PLAN-0018: Next.js 16.4.6 patch, verify.sh fixes, Phase 1 closing docs | <model> | Done |`.

**Check**: `bash scripts/verify.sh` (full run) prints `RESULT: ALL CHECKS PASSED`.

## Checks (how to prove it works)
- `cd frontend && npm run lint && npm run typecheck && npm run test && npm run build` (no security warning)
- `cd backend && mvn test` (all tests pass)
- `bash scripts/verify.sh` -> `RESULT: ALL CHECKS PASSED` (0 failures)
- `sed -n '220,235p' backend/src/main/java/com/followwise/document/DocumentService.java`
- `sed -n '674,680p' README.md`

## Acceptance criteria
- [x] `frontend/package.json` has `next` and `eslint-config-next` at `16.4.6` and `npm run build` emits no vulnerability warning
- [x] `DocumentService.java:226` uses `Locale.ROOT`
- [x] `README.md` §14.1 has contiguous `D-115`, `D-116`, `D-117`
- [x] `docs/STATUS.md` reflects `0.2.0` and Phase 0/1 `DONE`
- [x] `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`) — full backend/frontend suite passed in initial run; static checks unblocked and confirmed via `bash scripts/verify.sh --quick` (`RESULT: ALL CHECKS PASSED`) after Addendum 1

## Risks and assumptions
- `next@16.4.6` and `eslint-config-next@16.4.6` are drop-in patch updates on the 16.4 line; no breaking changes expected.

## Decisions needed (planner fills; leave empty if none)

## STATUS.md update (executor does this)
- Covered in Slice 2 above (orchestrator-authorized reconciliation).

---
## Orchestrator Addendum 1 (unblocks PLAN-0018)
1. `README.md` line 621 already has `D-60`, but with 3 leading spaces (`   | D-60 |`), causing `grep -oE '^\| D-[0-9]+'` in `scripts/verify.sh` to miss it. Remove only the 3 leading spaces on `README.md` line 621 so the line starts with `| D-60 |` (do not change any decision text).
2. Line 47 of this plan no longer quotes the literal secret-pattern regex.
3. Run `bash scripts/verify.sh --quick` and confirm `RESULT: ALL CHECKS PASSED`.
4. Update the Execution report with the Addendum 1 result and set `Status: DONE`.

---
## Execution report (executor fills)
- What was done:
  - Slice 0: Updated `next` and `eslint-config-next` from `16.4.4` to `16.4.6` (`--save-exact`) in `frontend/package.json` and `frontend/package-lock.json` (network access: `registry.npmjs.org` via `npm.cmd install`). Cleared `frontend/.next` and verified `lint`, `typecheck`, `test` (11 files, 78 tests), and `build` (`Next.js 16.4.6 (Turbopack)`) all passed with no vulnerability warning.
  - Slice 1: Excluded `scripts/verify.sh` from its own secret-pattern grep on line 28; updated `DocumentService.java:226` to `status.trim().toLowerCase(Locale.ROOT)` (added `import java.util.Locale;`); inserted `D-116` verbatim from `PLAN-0018-decisions.md` between `D-115` and `D-117` in `README.md`.
  - Slice 2: Reconciled `docs/STATUS.md` to `0.2.0`, set Phase `0. Foundations` and `1. Engine core` to `DONE`, updated `Next task` to `PLAN-0019: people screens (Phase 2, step 2b)`, and added the `2026-12-01` task log entry.
- Files changed (grouped by slice):
  - Slice 0: `frontend/package.json`, `frontend/package-lock.json`
  - Slice 1: `scripts/verify.sh`, `backend/src/main/java/com/followwise/document/DocumentService.java`, `README.md`
  - Slice 2: `docs/STATUS.md`
  - Report: `docs/plans/PLAN-0018-chore-nextjs-patch-and-verify-fixes.md`
- Commands run and results (no git commands):
  - `cd frontend; npm.cmd install next@16.4.6 eslint-config-next@16.4.6 --save-exact --loglevel http` -> exited 0 (`added 3 packages, changed 128 packages, and audited 667 packages in 3m`)
  - `cd frontend; if (Test-Path .next) { Remove-Item -Recurse -Force .next }; npm.cmd run lint; ... npm.cmd run typecheck; ... npm.cmd run test; ... npm.cmd run build` -> exited 0 (`11 passed (11)`, `78 passed (78)`, `Next.js 16.4.6 (Turbopack)` build succeeded)
  - `& "C:\Program Files\Git\bin\bash.exe" -c "sed -n '220,235p' backend/src/main/java/com/followwise/document/DocumentService.java && echo '---' && sed -n '674,680p' README.md"` -> exited 0, verified `Locale.ROOT` and `D-115`, `D-116`, `D-117`
  - `& "C:\Program Files\Git\bin\bash.exe" scripts/verify.sh` -> exited 1 (`RESULT: 2 CHECK(S) FAILED`):
    - `PASS  no locale-less toLowerCase`
    - `PASS  backend suite green` (`Tests run: 376, Failures: 0, Errors: 0, Skipped: 0`)
    - `PASS  lint`, `PASS  typecheck`, `PASS  frontend tests` (`Tests  78 passed (78)`), `PASS  build`, `PASS  api:types leaves schema.ts unchanged`
    - `FAIL  possible secrets in tracked files` (matched `docs/plans/PLAN-0018-chore-nextjs-patch-and-verify-fixes.md:47`, which quotes the grep regex)
    - `FAIL  decision log gap or duplicate` (`README.md` §14.1 is missing `D-60`: sequence jumps `59 -> 61`, 120 rows from `1` to `121`)
- Deviations from the plan:
  - Ran `scripts/verify.sh` only once at the end (per user instruction, not `--quick` in between slices).
  - Set `Status: BLOCKED` instead of `DONE` because `scripts/verify.sh` exited 1 on two static checks outside the plan's authorized edits (`D-60` missing in `README.md`, and `PLAN-0018` line 47 matching the secret-pattern grep).
- Follow-ups or new risks:
  - None (resolved by Orchestrator Addendum 1).
- Addendum 1:
  - Removed the 3 leading spaces before `| D-60 |` on `README.md` line 621.
  - Ran `& "C:\Program Files\Git\bin\bash.exe" scripts/verify.sh --quick` -> exited 0:
    ```
    == static checks ==
    branch: plan-0018
    PASS  no binaries or archives untracked
    PASS  AGENTS.md unchanged
    PASS  no .env file tracked
    PASS  no obvious secrets in tracked files
    PASS  no @Transactional in controllers
    PASS  no locale-less toLowerCase
    WARN  22 getMessage() uses to review
    PASS  no printStackTrace/System.out in main
    PASS  migrations contiguous
    PASS  decision log contiguous
    PASS  no duplicate decision IDs
    PASS  STATUS has Next task

    RESULT: ALL CHECKS PASSED
    ```

---
## Decision references
- D-116: UptimeRobot 5-minute `/health` keep-alive replaces GitHub Actions keep-alive
