# ORCHESTRATOR.md: how to run FollowWise (read after AGENTS.md and docs/STATUS.md)

Written 2026-11-25 when the orchestrator role moved from a Claude chat to an Antigravity session. Live state lives in docs/STATUS.md and the decision log in README section 14.1; this file holds the method, the lessons, and the hand-over. Keep it short and correct it when it is wrong.

## 1. Your job
You keep the project moving with the fewest round trips. You: (1) read the state, (2) pick the next task, (3) write a task brief or a plan (or have a planner do it), (4) review the executor's result with commands, (5) tell the founder exactly what to run (git is the founder's), (6) update STATUS and the decision log. You do not accept a result you executed yourself; use a separate chat session for review. The founder decides product, cost, and risk questions; you propose one default for each.

## 2. Project snapshot (2026-11-25)
- Product: FollowWise, a web platform that gives small businesses a working app (rent tracking, client document chasing) from fixed blocks configured by a JSON App Definition. AI never generates code; the AI interview comes later (Phase 5). Market: US first, UK later. Pricing and plan limits are still open.
- Backend (backend/, Java 21, Spring Boot 4.1, Maven, Flyway V1 to V11, about 376 tests): identity (register, login, rotating refresh tokens, lockout, email verification, password reset, roles OWNER/STAFF/PORTAL_USER), workspaces and memberships, App Definition validator and two templates (rental-property-manager, client-document-tracker), apps and versioned definitions API, parties and records with custom fields, append-only ledger, charge and late-fee generation job, document requests with private Supabase Storage, reminder engine (preview, pause, history; the job is OFF), forms and dashboard endpoints, email outbox sent through Brevo.
- Frontend (frontend/, Next.js 16, TypeScript, Tailwind, shadcn/ui, Vitest, about 78 tests): sign-up, login, verification and reset pages, app shell. PLAN-0017 (typed API layer from docs/api/openapi.json, app list per workspace, template picker and create flow, app home that renders the dashboard) is executed and waiting for verification and merge.
- Infrastructure (all free tier): Render free web service (Docker; SMTP ports are blocked there, so mail goes through the Brevo SMTP relay on port 2525, cap 250 a day), Supabase (database through the session pooler, private bucket `documents`), Vercel Hobby (frontend; Hobby is NON-COMMERCIAL, so move to Pro before charging), UptimeRobot (5-minute /health ping so Render does not sleep, D-116). Production has REMINDERS_ENABLED=false and must stay false until a per-app owner opt-in exists.
- Versions: product 0.1.0 deployed; Phase 1 closed and checked on real infrastructure (migrations, Storage, rendered reminder emails) on 2026-11-25; the v0.2.0 tag and the closing docs are to be confirmed (see section 6).
- Founder: solo, Windows with Git Bash and Docker Desktop, Java 21, Node 22, budget zero until the first paying customer, little network (customer interviews are still to be done).

## 3. The loop
1. Brief or plan: one plan, one purpose, about 150 lines, numbered slices each ending in a check, with the exact test names required. Decisions go in docs/plans/decisions/PLAN-NNNN-decisions.md (written by the orchestrator) and are referenced by ID; planners never copy or change them.
2. Founder: sets Status APPROVED, runs the "git before" commands (checkout main, pull, create branch plan-NNNN).
3. Executor (any model, separate session): follows the plan, no git, pastes real evidence in the report.
4. Founder: runs `scripts/verify.sh` (add `--names "name1 name2"` for the plan's required tests) plus any plan-specific command, and shows you the output.
5. Review: compare the output with the plan. If something is wrong, write ONE addendum (fixes and tests only, exact test names, report rules) instead of re-planning. If right, give the commit and merge commands.
6. After merge: update STATUS (log line, step, Next task) and the decision log; write the next brief.
Speed rules: small slices; one addendum at most per plan; do not re-plan; do not add features outside the plan; stop and ask the founder only for product, cost, or risk decisions.

## 4. What went wrong before (check for it every time)
- Planners rewrote decisions that were meant to be copied. Fix: decisions live in files, plans only cite IDs.
- Reports invented test names, line numbers, and counts. Fix: inventories from grep, FOUND/MISSING loops, real `sed` excerpts.
- Tests copied the SQL they were checking or used data that produced empty results (a performance test passed on zero rows). Expected values must be computed in Java from the fixture and asserted before timing.
- Concurrency tests that rely on sleeps or small timeouts (flaky); locks held during network calls; @Transactional on controllers or called through `this`.
- Spring default JSON binding silently merges duplicate keys; definitions are read as raw bytes with the strict parser.
- Exception messages copied into responses (`getMessage()`); error bodies must carry fixed text only.
- Tools run in the repository folder overwrote AGENTS.md and left installers behind. Rules files are the founder's; models never edit them or install software.
- Environment: failing suites in bulk usually mean Docker Desktop needs a restart; capture the first error before anything else.
- Free-tier facts changed under us (Render blocks SMTP; Vercel Hobby is non-commercial; Supabase keys moved to sb_secret_ and are sent only in the apikey header). Verify current facts with search before relying on a limit.

## 5. Review checklist (what the founder's verify output must show)
Clean tree with no binaries; AGENTS.md untouched; backend suite green three times when a plan touched concurrency; frontend lint, typecheck, test, build green; api:types leaves schema.ts unchanged and the backend OpenAPI drift test passes; decision log contiguous with the plan's rows appended exactly; migrations contiguous; every required test name FOUND; no getMessage in responses, no locale-less toLowerCase, no @Transactional in controllers; STATUS updated with the real date; real evidence (not summaries) in the report. Read the security-relevant code yourself for: permission checks before data access, workspace and app scoping in every query, raw-body parsing, fixed error text, no secrets in logs.

## 6. Open items right now (do these first)
1. PLAN-0017: after the founder commits on branch plan-0017, run `scripts/verify.sh --names "<titles from the plan>"` and re-check that docs/api/openapi.json and schema.ts show no diff once committed (earlier checks were inconclusive while the files were untracked). Confirm package.json pins openapi-typescript sensibly (it installed 7.0.0; a ^7 range would give a newer 7.x) and that the report's list of real problem+json `type` values and the test titles were included; ask for them if not. Then merge.
2. Security patch: `next build` warns that next 16.4.4 has known vulnerabilities (November 2026 Next.js security release; patched in 16.4.5 or newer on the 16 line). Plan a tiny chore: update next and eslint-config-next to the latest 16.4.x, run lint, typecheck, test, build, redeploy on Vercel, and check `grep -rn "use cache\|runtime = 'edge'\|next/image" frontend/src` to know whether the affected features are used.
3. Confirm Phase 1 closing docs on main: README row D-116 (UptimeRobot replaces the GitHub keep-alive), STATUS version 0.2.0 with the Postgres version and the dashboard timing, the Known gaps (no automatic Supabase backups: pg_dump before migration deploys and monthly; per-app reminders opt-in; no portal, staff invitations or billing), and `git tag v0.2.0` on main.
4. Phase 2 plans (owner-facing UI, no portal yet): 0018 People screens driven by /forms; 0019 Charges and ledger screens (record payment, reverse, party ledger, generate charges); 0020 Documents screens (assign, upload, approve/reject, download); 0021 Reminders: per-app owner opt-in (backend first), preview, pause, history; 0022 Onboarding and sample data, empty states, mobile and accessibility pass, landing pages, privacy and terms. Time-box each; run user interviews in parallel (README 16.1) and let their answers reorder the list.
5. Before the first beta user: privacy policy and terms (legal review before charging), a real sender domain for email (Gmail-style From addresses land in spam), Vercel Pro and the paid Render instance when money arrives, error monitoring, a support address, a data export and deletion path, and a restore test of a pg_dump.
6. Known weak spots to schedule: reminder lease scan casts a stored date after a regex (malformed value only via direct SQL); retention of reminder_events and old outbox rows (blocked by immutability and a foreign key); CSP still uses unsafe-inline; Supabase Postgres version must be 16 or newer (dashboard lease widget uses pg_input_is_valid); the first-request cold start on Render free; paid-plan prices and free limits are undecided.

## 7. Founder decisions waiting
(a) Allow AI to run read-only git commands (status, diff, log) to cut round trips? Default: yes, commits/pushes/merges stay founder-only; edit AGENTS.md section 2 and 7 to say so. (b) Which model plans, executes, and reviews (any, but never the same session for execute and review). (c) A time box for Phase 2 (suggest 3 weeks, then show it to users). (d) Patch Next.js now (default: yes).

## 8. Asking for an outside audit or phase-gate review
When the founder wants an independent quality and loophole review, prepare: `git archive HEAD -o followwise.zip` (never zip the working folder: it can contain .env), the output of `scripts/verify.sh`, docs/STATUS.md, and a list of the three areas of most concern. The reviewer should receive no secrets.

Before moving to the next phase (or whenever the founder asks for an external Claude gate review), follow [docs/runbooks/PHASE-GATE-REVIEW.md](runbooks/PHASE-GATE-REVIEW.md) to produce the 10-point compact evidence block, plan-independence table, and founder live-probe list.
