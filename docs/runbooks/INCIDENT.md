# Incident & Kill-Switch Runbook (G9)

This runbook documents immediate containment actions, kill switches, rollbacks, and secret rotation for FollowWise production (Render + Supabase + Vercel + Brevo).

## 1. Kill Switches (no code deploy required)
All operational switches are controlled via Render environment variables (triggering an automatic service restart):

1. **Close public/beta sign-ups immediately:**
   - Set `SIGNUP_INVITE_REQUIRED=true` and clear `SIGNUP_INVITE_CODES=` (empty) — or set `MAX_USERS=0`.
   - Every `POST /api/auth/register` immediately returns `403`.
2. **Disable reminder emails globally:**
   - Set `REMINDERS_ENABLED=false` on Render.
   - Stops all scheduled and manual non-dry-run reminder processing across all workspaces.
3. **Disable reminder emails for a single app:**
   - Owner (or admin via API) calls `POST /api/workspaces/{wid}/apps/{aid}/reminders/disable` (recorded in `audit_events`).
4. **Prevent abuse from a single tenant or IP:**
   - Lower `AUTH_RATE_LIMIT_PER_MINUTE` (default `60`) or `MAX_REGISTRATIONS_PER_IP_PER_HOUR` (default `20`).
   - Block abusive IPs at Cloudflare/Vercel/Render edge if needed.

## 2. Application Rollback
- **Backend (Render):** Open Render Dashboard → FollowWise backend service → **Events / Deploys** → click **Rollback to this deploy** on the last known-good commit.
- **Frontend (Vercel):** Open Vercel Dashboard → FollowWise frontend project → **Deployments** → **Promote to Production** on the previous healthy deployment.
- **Database (Flyway):** Never edit deployed migrations. Only roll back schema changes using a forward-fix migration or a documented SQL rollback runbook (e.g. `docs/runbooks/V13-rollback.sql`).

## 3. Secret Rotation
If any secret is suspected compromised:
1. **`JWT_SECRET`:** Generate a new 256-bit+ random secret, update on Render, and redeploy. All active 15-minute access tokens are invalidated immediately; users re-authenticate.
2. **`DATABASE_PASSWORD`:** Rotate the `postgres` role password in Supabase Database Settings, update `DATABASE_PASSWORD` on Render, and redeploy.
3. **`SUPABASE_SERVICE_KEY`:** Rotate the service role key in Supabase API Settings, update `SUPABASE_SERVICE_KEY` on Render, and redeploy.
4. **`MAIL_PASSWORD` (Brevo SMTP key):** Revoke the SMTP key in Brevo → SMTP & API, generate a new key, update `MAIL_PASSWORD` on Render, and redeploy.

## 4. Database Restore
Follow `docs/runbooks/BACKUP.md` to restore the latest verified `pg_dump` archive into a scratch database first, verify `flyway_schema_history` and row counts, and then restore or promote as needed.

## 5. Support & Escalation
- Support contact: configured via `NEXT_PUBLIC_SUPPORT_EMAIL` on Vercel (defaults to `support@followwise.app` when unset).
- Check `audit_events` (`workspace_id`, `app_id`, `actor_user_id`, `action`, `created_at`) to attribute sensitive changes (`REMINDERS_ENABLED`, `APP_ARCHIVED`, `DEFINITION_UPDATED`).
