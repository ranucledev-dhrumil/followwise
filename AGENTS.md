# AGENTS.md: rules for every AI model working on FollowWise

Read this file first in every session, then `docs/STATUS.md`. Open other docs only when this file or the task tells you to. Binding for all models.

## 1. Project in brief
FollowWise is a web platform that gives small businesses a working management app (rent tracking, client document chasing) built from fixed, tested blocks. **AI generates configuration, never code.**
Stack: Java 21 + Spring Boot 4.1 (`backend/`), PostgreSQL on Supabase, Next.js + TypeScript on Vercel (`frontend/`). Full brief and decision log: `README.md`. UI rules: `docs/DESIGN.md`. Progress: `docs/STATUS.md`.

## 2. Roles (by session, not by model)
Any model can fill any role; the founder chooses the model per task. A role is a separate chat session.

| Role | Does | Never does |
|---|---|---|
| **Orchestrator** | Keeps the state and the decisions, writes task briefs, reviews reports against the repository with commands, tells the founder what to run next | Accepts a report without evidence. Reviews work that its own session executed. |
| **Planner** | Reads the code and writes `docs/plans/PLAN-NNNN-*.md` (any model) | Changes any file outside `docs/plans/`. Changes decision text. |
| **Executor** | Executes plans whose header says `Status: APPROVED`, changes code, updates STATUS | Plans new scope. Executes an unapproved plan. Declares its own work accepted. |

Rules for every role and model:
- The session that executed a plan never accepts it; acceptance needs the evidence rules of section 8.
- Decisions live in `README.md` section 14.1 and in `docs/plans/decisions/`. A plan refers to them by ID and never rewrites or paraphrases them. If a decision looks wrong, write DECISION NEEDED and leave the text alone.
- Follow the plan exactly. If it is wrong or unclear, set `Status: BLOCKED`, write the reason, and stop. Do not improvise.
- When the work is simple (docs edits, renames, boilerplate), say so and use a cheaper model.

### No AI runs git (binding for every model)
The founder runs every git command. No model creates branches, commits, merges, tags, pushes, or runs any other git command, except read-only commands (git status, git diff, git log, git show, git branch --show-current). Use plain file reads and searches. The orchestrator gives the founder the exact commands to run before and after each task. (The founder may relax this to read-only commands by editing this paragraph; no model may change it.)

## 3. Workflow
1. The orchestrator writes a task brief (see `docs/ORCHESTRATOR.md`).
2. A planner writes `docs/plans/PLAN-NNNN-slug.md` from `docs/plans/TEMPLATE.md`, `Status: DRAFT`.
3. The orchestrator reviews the plan; the founder sets `Status: APPROVED`.
4. The founder creates branch `plan-NNNN`. The executor works on it without running git, fills the plan's Execution report, updates `docs/STATUS.md`, and sets `Status: DONE`.
5. The founder runs `scripts/verify.sh` and the plan's checks and gives the outputs to the orchestrator, who reviews them. Only then does the founder commit, push, and merge.
Plan numbers are sequential, four digits.

## 4. Token-saving rules (binding for planners and orchestrators, good practice for all)
- Read only this file, `docs/STATUS.md`, and the files or README sections the task names. Never read the whole README unless told to.
- No repository-wide scans. Never list or read `node_modules`, `target`, `build`, `.next`, lock files, or generated files.
- Do not re-read a file already in context. Do not paste large files or long code back into replies or plans.
- One plan per task, about 150 lines. File paths and short numbered steps. No restating of requirements.
- One recommendation with a one-line trade-off. Ask at most one batched clarification (up to 3 questions), only if it blocks the work.
- Finish with a summary of 5 lines or fewer plus any DECISION NEEDED items.

## 5. Engineering rules
1. Never generate or execute code on behalf of end customers. Per-customer variation is configuration.
2. Validate every App Definition against its JSON schema on every write. Keep the schema versioned.
3. Add capabilities as reusable blocks, not template-specific code.
4. Backend is independent of the frontend. Everything is available through documented REST endpoints (OpenAPI).
5. Scope every query by workspace and app through the shared data-access layer. Write tests that try to cross tenant boundaries.
6. Money: integer minor units plus a currency code. The ledger is append-only. Corrections are reversing entries.
7. Every schema change is a Flyway migration. Never edit a deployed migration.
8. External services (email, storage, AI, billing) sit behind interfaces so providers can be swapped.
9. Read every external setting from environment variables. Never hard-code credentials, sender addresses, or hostnames. Env names live in `.env.example`.
10. Reminders are idempotent and observable. Enforce the daily email cap in code and queue the overflow. Never send from a request handler.
11. Never write to local disk for anything that must survive. The free host restarts at any time.
12. The health endpoint is lightweight with no database call. The scheduler touches the database at least once a day.
13. Build the permission layer first: roles Owner, Staff, Portal user. Staff invitation screens are not in v1.
14. Build thin vertical slices before breadth. Tests for permissions and ledger math come before the features that depend on them.
15. Time: JVM default time zone UTC; store all timestamps in UTC; convert only for display and reminder scheduling.
16. Dependencies: before adding or pinning any framework or library version, check that it is currently supported (not end-of-life) and compatible with Spring Boot 4.1. Record exact versions in the plan report.
17. Stay inside v1 scope (README section 7). Anything else needs a decision from the orchestrator.

## 6. Security and data
- Never commit secrets or `.env` files. Add new variables to `.env.example` with no values.
- Do not collect highly sensitive identifiers (full SSNs, bank logins, health data) in v1.
- Do not log personal data or document contents.
- Rules files are the founder's: no model edits `AGENTS.md`, `docs/STATUS.md` rules sections, or any tool configuration, and no tool command that generates or rewrites rules files (for example an "init" command of any AI tool) may run in this repository.
- Executors never download, install, or run software, installers, or binaries, and never save downloaded files anywhere in the repository. If a task seems to need a tool that is not installed, set `Status: BLOCKED` and say which one. Report every network access made.
- Never leave binaries or archives in the repository folders. The founder keeps `*.exe`, `*.msi`, and `*.zip` out of git.

## 7. Git (founder only)
- The founder runs every git command. AI models may run read-only git commands only; all writes stay founder-only (see section 2).
- Branch per plan: `plan-NNNN`, created by the founder from an up-to-date `main`. Never stack one plan branch on another.
- Commit messages use `feat:`, `fix:`, `docs:`, `chore:`, `test:` and describe the real content. Plans say "commit:" per slice; the executor ignores those lines, prints `SLICE n DONE` with the intended message, and lists the files for each slice so the founder can commit once or per slice.
- Merge to `main` only after the orchestrator has reviewed the Execution report and the founder has run the checks. Delete the branch after merging.
- Docs-only updates from the orchestrator (README, STATUS, AGENTS, plan files) are committed directly to `main` by the founder.
- Never force-push. Never rewrite shared history. Never commit generated or build output, `.env` files, or archives of the repo that include them. Share code with `git archive HEAD -o followwise.zip`.

## 8. Evidence rules (a report is a claim, not proof)
- Every number, test name, line number, and command result in a report is pasted from real command output the executor ran. Never write a name or number that was not seen. Paste real code or SQL with `sed -n` and line numbers, never a summary or a comment standing in for code.
- Test inventories come from `grep -rhoE "void [a-zA-Z0-9_]+\(" <dir>` (Java) or the test-title grep for the frontend, plus a FOUND/MISSING loop for the names the plan requires (`scripts/verify.sh --names "n1 n2"`).
- Tests must not copy the SQL or logic they check, must not use sleeps to order threads, and must not pass on empty data; expected values are computed independently from the fixture.
- Plan checks pass, `docs/STATUS.md` is updated (log line with the real date, step checkbox, version, Next task), and the README decision log changes only when the plan changes a decision.

## 9. Stop and write DECISION NEEDED when
- The task conflicts with the README decision log.
- It needs a new paid service or a heavy new dependency.
- It changes money, ledger, or tenant-scoping rules.
- It needs something outside v1 scope.
Put the question in the plan under "Decisions needed" and stop. The founder takes it to the orchestrator.