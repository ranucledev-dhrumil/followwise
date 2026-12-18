# STATUS (single status log)

Update this file at the end of every task. It is the first thing every model and the founder reads.
Last updated: 2026-12-18 by Gemini 4 Hydrogen (PLAN-0046)

## Current
| Item | Value |
|---|---|
| Product version | **0.6.0** (Phase 5 complete; tag v0.6.0 to be created on main) |
| Docs baseline | README v1.2 (decision log D-01 to D-132) |
| Current phase | **Phase 6: Growth features** |
| Current step | Dark mode surface & contrast hotfix (PLAN-0046) complete |
| Next task | PLAN-0047: Phase 6 growth features |

## Version scheme
- 0.x while building: 0.1.0 = Phase 0 done, 0.2.0 = Phase 1 done, 0.3.0 = Phase 2 done.
- 1.0.0 = README section 16.3 (definition of done) is met.
- Patch versions (0.1.1) for fixes inside a phase.

## Phase tracker
| Phase | Target version | Status | Notes |
|---|---|---|---|
| 0. Foundations | 0.1.0 | DONE | All 5 steps built; live on Render, Supabase, Vercel |
| 1. Engine core | 0.2.0 | DONE | All 7 steps (1a through 1g) built; deploy rehearsal next |
| 2. The two templates | 0.3.0 | DONE | Rental Property Manager, Client Document Tracker |
| 3. Portal & v1 hardening | 0.4.0 | DONE | Tenant/Client Portal (`PORTAL_USER`), v1 hardening |
| 4. Third template + billing | 0.5.0 | DONE | Tutor / Class Manager + billing |
| 5. AI interview | 0.6.0 | DONE | Provider-agnostic AI interview (`D-130`) |
| 6. Growth features | 0.7.0 | NOT STARTED | UK, SMS/WhatsApp, payments, mobile |
| 7. Private beta & feedback | 1.0.0 | NOT STARTED | C1 support email, S5 custom Brevo domain, S6 error monitoring, Gate R, beta invites, user interviews, paid upgrades, legal review (D-127) |

## Phase 0 steps
- [x] 1. Accounts and repository
- [x] 2. Backend skeleton (built and verified on Spring Boot 3.3.5; to be upgraded to 4.1 in PLAN-0002)
- [x] 2b. Upgrade backend to Spring Boot 4.1 (PLAN-0002)
- [x] 3a. Identity core (PLAN-0003)
- [x] 3b. Email verification, password reset, email adapter (PLAN-0004)
- [x] 4. Frontend skeleton (Next.js, login pages, shell, /api forwarding)
- [x] 5. Deploy end to end (Render, Supabase, Vercel) and keep-alive repo; validate README 8.9

## Phase 1 steps
- [x] 1a. App Definition schema and validator (PLAN-0007)
- [x] 1b. Apps and definition versions API (PLAN-0008)
- [x] 1c. Parties and records with custom fields (PLAN-0009)
- [x] 1d-i. Ledger core (PLAN-0010)
- [x] 1d-ii. Charge generation (PLAN-0011)
- [x] 1e-i. Document storage and requests (PLAN-0012)
- [x] 1e-ii. Document workflow (PLAN-0013)
- [x] 1f. Reminder engine (PLAN-0014)
- [x] 1g. Forms and dashboard generation (PLAN-0015)

## Phase 2 steps
- [x] 2a. Frontend foundation (PLAN-0017)
- [x] 2b. People screens (PLAN-0019)
- [x] 2c. Charges and ledger screens (PLAN-0020)
- [x] 2d. Documents screens (PLAN-0021)
- [x] 2e. Reminders: per-app opt-in and screens (PLAN-0022)
- [x] 2f. Onboarding, polish, legal pages (PLAN-0023)

## Founder manual tasks (Phase 0)
- [x] Private GitHub repository `followwise` with the bootstrap files
- [x] Supabase project (session pooler connection)
- [x] Render account and service (free, Docker, root `backend/`)
- [x] Vercel account and project (Hobby, root `frontend/`)
- [x] Email: Brevo SMTP relay on port 2525 (Render free blocks 25/465/587); sender verified; first real email SENT
- [x] Revoke the old Gmail app password (no longer used; it was exposed in a shared archive on 2026-11-03)
- [x] Rotate JWT_SECRET (local, and on Render if the same value is used)
- [x] Public repo `followwise-keepalive` created with the ping workflow
- [x] Keep-alive: confirm a manual run shows HTTP 200 after the backend is awake (first run timed out on a cold start)
- [x] Store all secrets in a password manager (never in the repo or in shared archives)
- [x] Open the repo in Antigravity; confirm it reads `AGENTS.md`

## Live deploy checks
Phase 0 (`PLAN-0006`) and Phase 1 (`PLAN-0016`) live checks passed on Render, Supabase, and Vercel; UptimeRobot replaced `followwise-keepalive` (`D-116`).

## Task log
| Date | Task | Done by | Result |
|---|---|---|---|
| 2026-12-18 | PLAN-0046: Fix remaining dark-mode surfaces and contrast | Gemini 4 Hydrogen | Done |
| 2026-12-18 | PLAN-0045: UI Redesign Part 2 (Dashboard, App Pages, Settings AppIcon & Portal) | Gemini 4 Hydrogen | Done |
| 2026-12-18 | PLAN-0044: UI Redesign Part 1 (Dark Mode, Indigo, Collapsible Shell, Landing, Auth, Icon Picker) | Gemini 4 Hydrogen | Done |
| 2026-12-18 | PLAN-0043: App Icon backend support & OpenAPI (D-132) | Gemini 4 Hydrogen | Done |
| 2026-12-18 | PLAN-0042: Post-creation App Configurator (`/settings`) | Gemini 4 Hydrogen | Done |
| 2026-12-18 | PLAN-0041: Configurable ledgerMode and dynamic portal details (`D-131`) | Gemini 4 Hydrogen | Done |
| 2026-12-18 | PLAN-0040: Fix missing Content-Type JSON header in AI client | Gemini 4 Hydrogen | Done |
| 2026-12-17 | PLAN-0039: AI interview frontend wizard (closes Phase 5 / 0.6.0) | Gemini 4 Hydrogen | Done |
| 2026-12-17 | PLAN-0038: Provider-agnostic AI interview backend (D-130) | Gemini 4 Hydrogen | Done |
| 2026-12-17 | PLAN-0037: Billing & plan frontend UI (closes Phase 4 / 0.5.0) | Gemini 4 Hydrogen | Done |
| 2026-12-17 | PLAN-0036: Provider-agnostic billing backend (V19) | Gemini 4 Hydrogen | Done |
| 2026-12-17 | PLAN-0035: Tutor / Class Manager template (Phase 4, step 4a) | Gemini 4 Hydrogen | Done |
| 2026-12-17 | PLAN-0034: Phase 3 v1 hardening (retention, storage sweeper, CSP nonces) | Gemini 4 Hydrogen | Done |
| 2026-12-17 | PLAN-0033: Tenant/Client Portal frontend | Gemini 4 Hydrogen | Done |
| 2026-12-16 | PLAN-0032: Tenant/Client Portal backend (V17) | Gemini 4 Hydrogen | Done |
| 2026-12-16 | PLAN-0031: support contact config (C1) and Sentry error monitoring (S6) | Gemini 4 Hydrogen | Done |
| 2026-12-16 | D-127: sidelined Phase 3 beta invites/interviews to continue development first (C1+S6, Tenant/Client Portal, Phase 4–5) | Orchestrator | Done |
| 2026-12-16 | Phase 3 private beta approved (limited <=5 users, subject to C1–C5); added `docs/runbooks/PHASE-GATE-REVIEW.md` and scheduled S6 error monitoring by 2026-12-30 | Orchestrator | Done |
| 2026-12-15 | PLAN-0030: fix all Phase 3 gate gaps (G1-G3, G5-G7, G9, S1, S3, S4) | Gemini 4 Hydrogen | Done |
| 2026-12-15 | PLAN-0029: phase-3-gate-tests (tests only) | Gemini 4 Hydrogen | Done |
| 2026-12-15 | PLAN-0028: Audit PLAN-D workspace export/deletion and Privacy/Terms (M7) | Gemini 4 Hydrogen | Done |
| 2026-12-15 | PLAN-0027: Audit PLAN-C GitHub Actions CI, Dependabot fixes, STATUS cleanup (M4, L5) | Gemini 4 Hydrogen | Done |
| 2026-12-15 | PLAN-0026: Audit PLAN-B audit events, Brevo defaults, backup runbook (M5, L3, M6) | Gemini 4 Hydrogen | Done |
| 2026-12-14 | PLAN-0024: Supabase RLS and anon/authenticated lockdown (Audit H2) | Gemini 4 Hydrogen | Done |
| 2026-12-14 | PLAN-0025: Audit PLAN-A auth gate, rate/body limits, fixed error text (H1, M1, M2, M3) | Gemini 4 Hydrogen | Done |
| 2026-12-02 | PLAN-0023: onboarding, mobile/a11y polish, legal pages (Phase 2, step 2f) | Gemini 4 Hydrogen | Done |
| 2026-12-02 | PLAN-0022: reminders opt-in and screens (Phase 2, step 2e) | Gemini 4 Hydrogen | Done |
| 2026-12-01 | PLAN-0021: documents screens (Phase 2, step 2d) | Gemini 4 Hydrogen | Done |
| 2026-12-01 | PLAN-0020: charges and ledger screens (Phase 2, step 2c) | Gemini 4 Hydrogen | Done |
| 2026-12-01 | PLAN-0019: people screens (Phase 2, step 2b) | Gemini 4 Hydrogen | Done |
| 2026-12-01 | PLAN-0018: Next.js 16.4.6 patch, verify.sh fixes, Phase 1 closing docs | Gemini 4 Hydrogen | Done |
| 2026-11-26 | PLAN-0017: frontend foundation (Phase 2, step 2a) | Gemini 4 Hydrogen | Done |
| 2026-11-23 | PLAN-0015: forms and dashboard generation + Addenda 1-2 (Phase 1, step 1g) | Gemini 3.8 Flash | Done |
| 2026-11-18 | PLAN-0014: reminder engine + Addenda 1-4 (Phase 1, step 1f) | Gemini 3.8 Flash | Done |
| 2026-11-13 | PLAN-0013: document workflow (Phase 1, step 1e-ii) | Gemini 3.8 Flash | Done |
| 2026-11-12 | PLAN-0012: documents and storage (Phase 1, step 1e-i) | Gemini 3.8 Flash | Done |
| 2026-11-05 | PLAN-0011: charge generation & Addendum 1 (Phase 1, step 1d-ii) | Gemini 3.8 Flash | Done |
| 2026-11-04 | PLAN-0010: ledger core (Phase 1, step 1d-i) | Gemini 3.8 Flash | Done |
| 2026-11-04 | PLAN-0009: parties and records (Phase 1, step 1c) | Gemini 3.8 Flash | Done |
| 2026-11-04 | PLAN-0008: apps and definition versions API (Phase 1, step 1b) | Gemini 3.8 Flash | Done |
| 2026-11-04 | PLAN-0007: App Definition schema and validator (Phase 1, step 1a) | Gemini 3.8 Flash | Done |
| 2026-11-03 | Repo review before Phase 1: no secrets in git history; found .env in shared archive (rotate), v0.1.0 tag on wrong commit, last commit message mislabeled, docs missing Brevo (D-60), STATUS stale | Orchestrator | Done |
| 2026-11-03 | Email switched from Gmail SMTP to Brevo SMTP relay on port 2525 (Render free blocks 25/465/587); first real email SENT | Founder | Done |
| 2026-11-03 | PLAN-0006: deploy end to end (Phase 0, step 5) | Gemini 3.8 Flash | Done |
| 2026-11-02 | PLAN-0005: frontend skeleton (Next.js 16, auth forms, recovery, shell, /api proxy) | Gemini 3.8 Flash | Done |
| 2026-11-02 | PLAN-0004: email layer, verification, password reset | Gemini 3.8 Flash | Done |
| 2026-11-02 | PLAN-0003: identity core (users, workspaces, memberships, auth, tokens, tenant-isolation tests) | Gemini 3.8 Flash | Done |
| 2026-10-23 | PLAN-0002: upgraded backend to Spring Boot 4.1.1, fixed compose security | Gemini 3.8 Flash | Done |
| 2026-10-23 | PLAN-0001 reviewed by orchestrator. Accepted with conditions: Spring Boot 3.3.5 is end-of-life (all 3.x are), so upgrade to 4.1 (D-38); added D-39 (UTC), D-40 (Postgres host port); AGENTS.md rules 15 and 16 added | Orchestrator | Done |
| 2026-10-23 | PLAN-0001: backend skeleton created and verified | Gemini 3.8 Flash | Done |
| 2026-10-22 | PLAN-0001 drafted by Claude (planner), reviewed by orchestrator; decided Maven and Docker for Render (D-36, D-37); fixed .env.example inline comments | Orchestrator | Done |
| 2026-10-22 | Brief finalized (v1.2); docs bootstrap created: README, AGENTS, STATUS, DESIGN, plan template, .env.example, folder placeholders | Orchestrator | Done |

## Open decisions
- Plan prices and free-tier user limits: open on purpose (README 13.3).
- AI provider: open until Phase 5 (README 10.5).
- Email sender: Brevo with a Gmail address as From will often land in spam (DMARC). Buy a domain and verify it in Brevo before public launch (no code change).

## Blockers
None.

## Rules for updating this file
- The executor adds one task-log line per finished plan, ticks the step, updates "Current" and "Next task".
- Only the orchestrator changes the phase tracker and version scheme.
- Keep it short. Details live in the plan files.

## Known gaps (not blockers)
- No caching or materialized totals for dashboard; all metrics computed on demand (D-113, D-115).
- Reminders and dashboard lease logic read the party JSON date with a cast after a regex check (D-112).
- Reminder emails contain no portal links since the portal is not built yet (D-105).
- Retention of reminder_events and old email_outbox rows needs a controlled purge design because reminder_events is immutable and references email_outbox (Amendment M).
- Antivirus scanning of uploaded documents is not in v1 (D-100).
- Orphan storage object sweeper is needed for aborted uploads/failures (D-100).
- Portal document uploads are deferred to portal phase.
- Document retention and deletion policies to be addressed with privacy work.
- Access tokens stay valid up to 15 minutes after a password reset.
- Outbox worker holds its DB transaction while sending (claim, release, send, update later).
- Frontend must serve /verify-email and /reset-password with Referrer-Policy: no-referrer (D-57).
- Duplicate registration returns 409 (enumeration trade-off, D-52).
- Tailwind is wired through a custom Turbopack rule (`@tailwindcss/turbopack`) with no PostCSS config. It works, but verify it against the official Tailwind v4 setup before upgrading Next.js or Tailwind.
- Line endings are CRLF in the repo; add `.gitattributes` with `* text=auto eol=lf`.
- The CSP uses 'unsafe-inline' for scripts; move to nonces later.
- Commit 31b527b is labeled "feat: frontend skeleton (PLAN-0005)" but contains the PLAN-0006 changes. Not rewritten; use correct messages from now on.
- Tests need a healthy Docker. If a run fails in bulk (many errors after about 100 tests), restart Docker Desktop and capture the first error line before anything else.
- Lease reminders cast a party date field with ::date after a regex filter; a malformed stored value (only possible through direct SQL edits) could fail that query. Reminder scans are capped at 5000 candidates per rule per run.
- Dashboard charge widgets aggregate the app's whole ledger once per widget (bounded by the 20000-entry cap; 20 to 30 ms on a laptop for 20000 rows). Re-measure on Supabase in PLAN-0016.
- Forms and dashboard no-store header is set by NoStoreFilter by path; new endpoints under those paths inherit it automatically.