# PLAN-0018: Chore — Next.js security patch, verify.sh static fixes, and Phase 1 closing docs

Status: DRAFT        <!-- DRAFT -> APPROVED (founder) -> IN PROGRESS -> DONE | BLOCKED -->
Phase / step: Phase 2 maintenance (between 2a and 2b)
Author: Gemini 4 Hydrogen (Orchestrator)   Executor: (model that executed)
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
3. In `scripts/verify.sh` line 28, exclude `scripts/verify.sh` from the secret-pattern grep:
   `n=$(git ls-files | grep -v '^scripts/verify\.sh$' | xargs grep -l -E 'BEGIN (RSA |EC )?PRIVATE KEY|xkeysib-|AKIA[0-9A-Z]{16}' 2>/dev/null | wc -l)`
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
- [ ] `frontend/package.json` has `next` and `eslint-config-next` at `16.4.6` and `npm run build` emits no vulnerability warning
- [ ] `DocumentService.java:226` uses `Locale.ROOT`
- [ ] `README.md` §14.1 has contiguous `D-115`, `D-116`, `D-117`
- [ ] `docs/STATUS.md` reflects `0.2.0` and Phase 0/1 `DONE`
- [ ] `bash scripts/verify.sh` exits 0 (`RESULT: ALL CHECKS PASSED`)

## Risks and assumptions
- `next@16.4.6` and `eslint-config-next@16.4.6` are drop-in patch updates on the 16.4 line; no breaking changes expected.

## Decisions needed (planner fills; leave empty if none)

## STATUS.md update (executor does this)
- Covered in Slice 2 above (orchestrator-authorized reconciliation).

---
## Execution report (executor fills)
- What was done:
- Files changed (grouped by slice):
- Commands run and results (no git commands):
- Deviations from the plan:
- Follow-ups or new risks:

---
## Decision references
- D-116: UptimeRobot 5-minute `/health` keep-alive replaces GitHub Actions keep-alive
