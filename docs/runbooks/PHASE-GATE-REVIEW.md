# Phase-Gate Review Pack (for External Reviewer)

Use this checklist whenever the founder asks for an external Claude reviewer sign-off before entering a new phase (e.g., Phase 3 private beta, Phase 4, or public launch).

## Rules for producing the pack
1. **Evidence only — no summaries standing in for proof:**
   - Paste verbatim command output, `sed -n 'A,Bp' file` excerpts with line numbers (max 15 lines each), or real test names verified via `grep` and a passing `scripts/verify.sh --names "..."` run.
   - Never fabricate or edit numbers, test counts, or live probe results. Live probes and SQL checks are run by the founder and pasted verbatim (`FOUNDER TO PASTE` until supplied).
   - Never print secrets, API keys, tokens, passwords, or raw invite codes.
2. **Independence check:**
   - Record every plan in the phase/window: plan number, title, executor chat/model, reviewing chat/model, whether they were separate chat sessions (`yes`/`no`), and any addenda.

## Compact 10-Point Evidence Block (at most 70 lines)
When asked for a compact review block, produce verbatim command outputs for:
1. **Auth / Invite Gate & Caps:** `sed -n` of invite-code comparison (state whether constant-time, e.g., `MessageDigest.isEqual`) + global & hourly cap checks.
2. **Rate Limiting & Proxy Trust:** client-IP derivation in `AuthRateLimiter`, `server.forward-headers-strategy` / trusted-proxy settings, and multi-address `X-Forwarded-For` behavior.
3. **Database RLS & Migrations:** full text of RLS migration(s) (`V13__enable_rls_lockdown.sql` and any new table `ENABLE ROW LEVEL SECURITY` statements).
4. **Error Text Hygiene:** `grep -rn "getMessage()" backend/src/main/java` with a one-line justification per remaining use (0 allowed in exception handlers).
5. **Config Guard & Prod Env Names:** assertion lines of `ConfigGuardTest` (`grep -n "assert" ...`) and the **names** (never values) of env vars read in `application*.properties`.
6. **Incident Runbook:** `grep -n "^#" docs/runbooks/INCIDENT.md`.
7. **Privacy & Legal:** headings of `frontend/src/app/privacy/page.tsx`, named sub-processors, retention periods, deletion path, and monitored contact address.
8. **Plan Independence Table:** for each plan since the last gate: number, title, executor chat, reviewer chat, separate sessions (`yes`/`no`), addenda.
9. **Ops Readiness:** error monitoring plan/status (`S6`) and current Brevo `From` address / domain verification status (`S5`).
10. **Full Verification:** last 12 lines of `bash scripts/verify.sh` on the current commit.

## Founder Live Probes & SQL Checks (run on production, paste raw output)
- **Live HTTP probes (PowerShell `Invoke-WebRequest` on Windows):**
  - `P1` `/v3/api-docs` -> `401`
  - `P2` `/swagger-ui/index.html` -> `401`
  - `P3` `POST /api/auth/register` (no invite code) -> `403`
  - `P4` `POST /api/auth/login` (>4 KB body) -> `413`
  - `P5a` / `P5b` 15-attempt login loop (normal + spoofed `X-Forwarded-For`) -> includes `429`
  - `P6` `GET /api/me` (unauthenticated) -> `401`
  - `P7` Frontend `/login` security headers (`Content-Security-Policy`, `X-Frame-Options`, `Referrer-Policy`, `X-Content-Type-Options`)
  - `P8` Supabase Data API probe (`/rest/v1/users?select=id`) -> `503` / blocked
  - `P9` CORS preflight (`Origin: https://evil.example`) -> no `Access-Control-Allow-Origin`
  - `P10` `POST /api/auth/login` `Set-Cookie` redacted only for `refreshToken=<redacted>` so `Path=/api/auth`, `Secure`, `HttpOnly`, and `SameSite=Strict` are visible
  - `P12` Email deliverability test (Gmail + Outlook inbox check, DKIM/SPF/DMARC headers)
- **Supabase SQL checks:**
  - `pg_class` RLS + `has_table_privilege` for `anon` and `authenticated` across all `public` tables
  - `select version();` (confirm Postgres >= 16)
  - `select count(*) as users, min(created_at), max(created_at) from users;`
  - `select pg_size_pretty(pg_database_size(current_database())) as db_size;`
  - `select max(installed_rank) as last_rank, bool_and(success) as all_ok from flyway_schema_history;`
- **Git & CI:** `git log --oneline -25` and confirmation that GitHub Actions CI is green on `main`.
