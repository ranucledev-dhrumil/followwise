<!-- Living source of truth for project knowledge. Progress lives in docs/STATUS.md. -->

# FollowWise

Powered by the Configurable Engine for Management: a configuration-driven platform that turns a short interview into a working management app

**Version:** 1.2 (build-ready baseline for v1)

**Date:** October 22, 2026

**Status:** Pre-build. Current progress is tracked in `docs/STATUS.md`.

**Audience:** The founder, and any AI coding assistant (for example Antigravity) that will help build the product. Section 14 is written specifically as standing context for AI tools.

**Product name:** FollowWise (confirmed). The shared core behind every FollowWise template is called the Configurable Engine for Management (CEM) in this document.

## Docs map and working agreement
| File | Purpose |
|---|---|
| `README.md` | This document. Project knowledge, architecture, decision log. |
| `AGENTS.md` | Rules for every AI model: roles, workflow, token-saving rules, engineering rules. |
| `docs/STATUS.md` | Single status log: current version, phase, task log, open decisions. |
| `docs/DESIGN.md` | UI/UX design system. |
| `docs/plans/` | One plan per task. Claude plans, a Gemini model executes. |

This chat is the orchestrator. Claude models in Antigravity plan only and never change code. Gemini models execute approved plans. See `AGENTS.md`.

## Version history

**Version 1.2 (this version):**

- Frontend hosting decided: Next.js on Vercel. The free Hobby plan is for non-commercial use only, so Pro is required before charging anyone (Section 8.7 and 8.8).

- Email stays on Gmail SMTP using the founder Gmail account at first. All email settings are environment variables so the sender can be switched at any time (Section 8.7).

- Confirmed: exactly two templates in v1, Rental Property Manager and Client Document Tracker.

- New: first-revenue cost plan (Section 8.8), frontend to backend connection (Section 8.9), and the build plan with next steps (Section 16).

- Open items closed or deliberately left open (Section 13.3). Decision log extended to D-30 (D-31 to D-40 added after v1.2 in this file).

**Version 1.1:** product named FollowWise; Render, Supabase, and Gmail chosen; staff roles, currency, and minimum template specifications settled. **Version 1.0:** initial brief.

## 1. Summary

FollowWise is a web platform that lets a non-technical person get a custom management app for their small business by answering a short set of questions. Examples are a rental property manager, a tutor or class manager, and a client document tracker for bookkeepers and consultants. Each app is used day to day to track people, money owed, documents, and deadlines, and it automatically reminds the people who are late.

The central technical decision is this:

> **AI generates configuration, never code.** The platform ships a fixed set of well-tested building blocks (people, records, recurring charges, ledger, documents, reminders, dashboards, forms). The AI interview only chooses and configures those blocks. Every app is therefore reliable, easy to change, and tested once at the block level instead of once per generated app.

The business model is a free tier for one small app, with paid plans for more apps, more people tracked, and extra features. The first market is the United States. The United Kingdom follows as version 2. The founder is currently working alone, with a zero-cost infrastructure budget.

## 2. The problem

Small businesses and independent professionals constantly wait on other people for something: rent, fees, signed forms, receipts, insurance certificates. Today they manage this with notebooks, spreadsheets, and ad-hoc messages. The consequences are predictable:

- They forget who has been chased and who has not.

- Money arrives late, or never.

- Documents or licences expire without anyone noticing.

- Hours every week go to manual follow-up.

- There is no clean record when a dispute or audit happens.

Existing tools fall into two camps. Vertical products (for example landlord software) are built for one niche. General no-code builders (Airtable, Glide, Zoho Creator, Notion) are flexible but expect the user to design their own system, which most small business owners will not do.

#### Core pattern

> Someone needs things from other people (documents, data, money), by a deadline, and those people tend to ignore them.

Every template FollowWise ships is an instance of this pattern. The two families are **collect-money-from-people** (ledger-based) and **collect-documents-from-people** (request and expiry based).

## 3. The solution

### 3.1 What the user experiences

1.  The owner signs up and either picks a template (version 1) or answers a short interview (later phase).

2.  The platform produces a working app: people list, forms, dashboard, reminder rules, all named for their business.

3.  The owner adds the people they track (tenants, students, clients).

4.  The system tracks what is due, received, overdue, or about to expire, and sends escalating email reminders automatically.

5.  The tracked person logs in to a simple portal to see what they owe or must provide, and to upload documents.

6.  The owner sees an automatically generated dashboard and a complete history of activity.

### 3.2 One account, many apps

A single customer can create several apps (for example a rental manager and a tutoring manager). This is both a natural upsell and a retention advantage, because the more of a person's routine runs on the platform, the less likely they are to leave.

### 3.3 What FollowWise is not

- It is not a general no-code builder. Customers never design tables or workflows from scratch.

- It is not a payment processor in version 1. It tracks payments but does not collect them.

- It is not a hospital, clinical, point-of-sale, or inventory system. These are poor fits for the engine.

- It does not let AI write or run code for a customer's app.

## 4. Guiding principles

| **Principle**                  | **What it means in practice**                                                                                                                                   |
|--------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Configuration, not code        | AI output is a validated configuration document (JSON) that references known block types. No generated code is ever executed.                                   |
| Templates first, AI second     | Hand-crafted templates ship first and prove the engine. The AI interview is layered on top later and produces the same configuration format that templates use. |
| Sell verticals, not the engine | Customers see "Rental Property Manager," not "a configurable engine." Each template gets its own name, landing page, and wording.                               |
| Daily use over setup           | Revenue depends on people using the product every week. Reminders, notifications, and a good phone experience matter more than the builder.                     |
| API-first                      | The backend is a standalone service. The web app and a future mobile app use the same APIs.                                                                     |
| Zero cost to start             | Every infrastructure choice must have a usable free tier. Spend only once revenue exists.                                                                       |
| Trust by default               | Documents and money records are sensitive. Encryption, permissions, backups, and an audit log are required from day one.                                        |
| Prove before expanding         | Launch with a small number of templates, get real paying users, then add more.                                                                                  |

## 5. Target market and launch templates

### 5.1 Market

**Version 1: United States.** Customers there are used to paying monthly for software, pay in dollars, and can be reached entirely online (Reddit communities, LinkedIn, Facebook groups, X, cold email). **Version 2: United Kingdom**, which adds GBP, UK-specific wording, and GDPR handling. India-focused ideas, including a Splitwise-style chat bot and templates such as PG or society management, are parked until the product has proven itself abroad.

### 5.2 Launch templates

| **Template**                  | **Audience**                             | **Why this one**                                                                                                                   |
|-------------------------------|------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------|
| Rental Property Manager       | Small landlords with 1 to 20 units       | Large market, monthly use, exercises the money half of the engine: recurring charges, ledger, late fees, reminders.                |
| Client Document Tracker       | Bookkeepers, small agencies, consultants | Highest willingness to pay. Exercises the document half: requests, expiry, reminders, client portal.                               |
| Tutor / Class Manager (third) | Independent tutors, small classes        | Same ledger logic as rentals with different wording. Added right after launch to prove that a new template takes days, not months. |

*Version 1 launches with the first two templates. The third is the first post-launch addition and serves as proof of the modularity claim.*

### 5.3 Where the engine fits and where it does not

- **Strong fit:** document collection from clients, expiry and compliance tracking, recurring payment tracking, trader and job-work receivables.

- **Partial fit (extra work needed):** property management beyond rent (maintenance, leases, deposits), appointment-based businesses (needs scheduling), accounting-adjacent products (needs integrations).

- **Poor fit (avoid on this engine):** hospital and clinical systems, inventory or point-of-sale, complex custom workflows and CRM pipelines, real-time collaboration tools.

## 6. The engine: building blocks

Every app is assembled from the following fixed blocks. Each block is implemented, tested, and secured once.

| **Block**        | **Purpose**                                                                         | **Example configuration**                                            |
|------------------|-------------------------------------------------------------------------------------|----------------------------------------------------------------------|
| Party            | A person or organization being tracked, with custom fields.                         | Label "Tenant"; fields: name, email, phone, unit, lease start.       |
| Record           | A structured item attached to a party or to the app (for example a unit or a case). | Label "Unit"; fields: address, rent amount, status.                  |
| Charge schedule  | Recurring, variable, or one-time amounts owed.                                      | Monthly rent on the 1st; one-time late fee after day 5.              |
| Ledger           | Charges, payments, balances, and history. In v1, payments are recorded manually.    | Running balance per tenant.                                          |
| Document request | A checklist of items a party must provide, with optional expiry.                    | W-9, insurance certificate (expires yearly).                         |
| Document store   | Uploaded files with versions, approval status, and expiry date.                     | Approve or reject a submitted lease copy.                            |
| Reminder rule    | Escalating notifications tied to due dates or expiries.                             | Email 3 days before, on the day, 3 days after, then alert the owner. |
| Form             | Data entry screens generated from field definitions.                                | Add-tenant form, record-payment form.                                |
| Dashboard        | Auto-generated widgets driven by the other blocks.                                  | Total overdue, overdue by person, expiring in 30 days.               |
| Audit log        | Immutable record of who did what and when.                                          | Payment recorded by user X at time Y.                                |

### 6.1 The App Definition

An app is stored as a single versioned **App Definition**: a JSON document that lists which blocks the app uses and how each is configured. Templates are App Definitions written by hand. The AI interview (later phase) produces App Definitions in exactly the same format. Conceptually:

```json
{
  "name": "Maple Street Rentals",
  "template": "rental-property-manager",
  "parties": [{ "type": "tenant", "label": "Tenant", "fields": [ ... ] }],
  "records": [{ "type": "unit", "label": "Unit", "fields": [ ... ] }],
  "chargeSchedules": [{ "name": "Monthly rent", "frequency": "monthly", "dueDay": 1 }],
  "reminderRules": [{ "trigger": "charge.due", "offsetDays": -3, "channel": "email" }],
  "dashboard": { "widgets": ["totalOverdue", "overdueByParty", "collectedThisMonth"] }
}
```

}

Every App Definition is validated against a strict schema before it is saved. Anything that does not validate is rejected. This is what makes AI output safe.

### 6.2 Handling changes after launch

Owners will ask for changes such as "also track security deposits." Because apps are configuration, a change is a new version of the App Definition. Rules for safe changes:

- App Definitions are versioned. Old versions are kept so a change can be previewed and rolled back.

- Adding a field never breaks existing data. Custom field values are stored in a flexible JSONB column, so existing rows simply have an empty value.

- Removing or renaming a field hides or relabels it instead of deleting data. Data is only deleted by an explicit, confirmed action.

- Changes are applied by a migration step that checks the new definition against existing data first.

## 7. Version 1 scope

### 7.1 Included

- Web application, responsive so that it works well on phones.

- Standalone backend exposing REST APIs (reusable later by a mobile app).

- Owner accounts with email and password sign-up and secure login.

- Tracked-person accounts (tenants, clients) with a simple portal. See Section 9 for the access design.

- Exactly two launch templates: Rental Property Manager and Client Document Tracker. Tutor / Class Manager is the first addition after launch, not part of v1.

- The engine blocks listed in Section 6, as needed by those two templates.

- Manual payment tracking: the owner marks charges as paid. No money moves through the platform.

- Email reminders with escalation rules, sent through a dedicated Gmail account (Section 8.7).

- Document upload, approval or rejection, and expiry tracking.

- Auto-generated dashboard and activity history.

- Multiple apps per account.

- Role-based permission system (Owner, Staff, Portal user) built into every endpoint from the start.

- Free tier (one small app) and the structure for paid plans. Billing can be turned on once the first paying customers appear.

- Privacy policy, terms of service, and basic data export and deletion.

### 7.2 Explicitly excluded from v1

| **Excluded**                                                    | **Reason / when**                                                                                                                         |
|-----------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|
| Collecting payments (Stripe or similar)                         | Adds fees, compliance, and risk. Planned after v1 once tracking is proven.                                                                |
| SMS and WhatsApp reminders                                      | Costs money per message. Planned as paid features after v1.                                                                               |
| Native mobile app                                               | Web first. Backend is already API-first so the app can reuse it.                                                                          |
| AI setup interview and AI chat-based edits                      | Templates first. Added in the next phase on top of the working engine.                                                                    |
| UK market, GBP, and GDPR specifics                              | Version 2.                                                                                                                                |
| Bank, QuickBooks, and calendar integrations                     | Later, driven by customer demand.                                                                                                         |
| E-signature                                                     | Later, mainly for the document tracker and lease use cases.                                                                               |
| Staff invitation and seat-management screens                    | The permission system exists from day one. The screens are added when the first team-based customer asks.                                 |
| Multi-currency in the interface                                 | A currency code is stored on every amount now. The UI shows USD only until the UK launch.                                                 |
| India-focused templates and the chat-bot expense splitter       | Parked until the product is proven abroad.                                                                                                |
| Collecting highly sensitive identifiers (for example full SSNs) | Not needed for v1 templates. Avoiding them greatly reduces risk. Owners are warned not to upload such data until stronger controls exist. |

### 7.3 Minimum template specifications

These are the smallest useful versions of the two launch templates. They are starting hypotheses to refine after the first user conversations. Reminder timings are defaults that an owner can change.

#### Rental Property Manager

| **Element**         | **Minimum v1 content**                                                                                                                                                                          |
|---------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Tenant (Party)      | Required: name, email. Optional: phone. Lease: monthly rent, due day of month, lease start date, lease end date. Linked to one unit.                                                            |
| Unit (Record)       | Label or address (required), default rent amount, status (occupied or vacant).                                                                                                                  |
| Charges             | Monthly rent, generated automatically on the due day. Optional late fee: a flat amount applied after a grace period. Off by default because US late-fee rules vary by state; the owner sets it. |
| Payments            | Recorded manually by the owner: amount (full or partial), date, and a short method note.                                                                                                        |
| Reminders to tenant | 3 days before due, on the due date, 3 days after, and 7 days after (firmer wording).                                                                                                            |
| Reminders to owner  | Alert when a tenant is 7 days overdue. Alert 60 days before a lease ends.                                                                                                                       |
| Dashboard           | Expected this month, collected this month, total overdue, list of overdue tenants, leases ending within 60 days.                                                                                |
| Not in v1           | Security deposits, maintenance requests, receipts, utility splitting.                                                                                                                           |

#### Client Document Tracker

| **Element**         | **Minimum v1 content**                                                                                                             |
|---------------------|------------------------------------------------------------------------------------------------------------------------------------|
| Client (Party)      | Required: name, email. Optional: company.                                                                                          |
| Checklist template  | A reusable list of requested items. Each item has a name, required or optional, a due date, and an optional expiry period.         |
| Documents           | Upload by the client or the owner. Status: pending, received, approved, or rejected (with a reason). Expiry date entered manually. |
| Reminders to client | Only while an item is missing: 7 days before due, 3 days before, on the due date, and 3 days after.                                |
| Expiry reminders    | 30 days and 7 days before a document expires.                                                                                      |
| Reminders to owner  | Alert when an item is 7 days overdue.                                                                                              |
| Dashboard           | Clients with missing items, overdue items, items expiring within 30 days, completion percentage per client.                        |
| Not in v1           | AI extraction of expiry dates, e-signature, third-party integrations.                                                              |

## 8. Technical architecture

### 8.1 Overview

The system has three layers: a web frontend, a standalone REST backend, and managed services (database, file storage, email, AI provider). The frontend never talks to the database directly.

### 8.2 Chosen stack

| **Layer**          | **Choice**                                                                                                              | **Notes**                                                                                                                                                                                                                                                                 |
|--------------------|-------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Backend            | Java 21 with Spring Boot 4.1                                                                                              | Founder's preference. Spring Security for authentication, Spring Data JPA, Bean Validation. Separate service so it can serve web and mobile.                                                                                                                              |
| Hosting (backend)  | Render free web service                                                                                                 | Free plan with 750 instance hours per month. Sleeps after 15 minutes without traffic, so a keep-alive ping is required (Section 8.7). Moves to a paid always-on instance when the first customer pays.                                                                    |
| Hosting (frontend) | Vercel (Hobby plan while free)                                                                                          | Hobby is for personal, non-commercial use only. Move to the Pro plan before charging anyone (Section 8.8). The browser talks to Vercel only; Next.js forwards API calls to the backend (Section 8.9).                                                                     |
| API style          | REST with JSON, documented by OpenAPI                                                                                   | Clear contract for the web app, a future mobile app, and AI assistants.                                                                                                                                                                                                   |
| Database           | PostgreSQL on Supabase (free plan), used as plain Postgres only                                                         | JSONB for custom fields, strong transactions for the ledger, tenant isolation, Flyway migrations. Only the Spring Boot service talks to it; Supabase auth and auto-generated APIs are not used.                                                                           |
| Frontend           | Next.js (React, TypeScript)                                                                                             | Responsive web app. Chosen for template landing pages (SEO) plus the app itself.                                                                                                                                                                                          |
| File storage       | Supabase Storage (free plan)                                                                                            | Private bucket and signed URLs. Free plan is 1 GB total with a 50 MB per-file limit. Behind a storage interface; Cloudflare R2 is the planned replacement when space runs low.                                                                                            |
| Email              | Gmail SMTP, fully configurable                                                                                          | Uses the founder Gmail account at first. Needs 2-step verification and an app password. All settings come from environment variables and sit behind a notification interface, so switching sender or provider is a configuration change. Limits and risks in Section 8.7. |
| Background jobs    | Spring scheduling with a database-backed job table (and a lock so only one instance runs a job)                         | Used for reminders, recurring charge generation, and expiry checks. Quartz is an alternative if needs grow.                                                                                                                                                               |
| AI provider        | Decided in phase 5                                                                                                      | Provider-neutral interface; selected by benchmark (Section 10.5). Used only in the later interview phase.                                                                                                                                                                 |
| Authentication     | Own implementation with Spring Security: hashed passwords (Argon2 or BCrypt), short-lived access tokens, refresh tokens | Includes email verification and password reset. Social login is not in v1. Keeps cost at zero and avoids vendor lock-in.                                                                                                                                                  |

**Important:** free tiers and their limits change frequently. Before committing to specific hosts for the database, backend, storage, email, and AI calls, verify current free-tier terms and limits. Known trade-offs to check: free backend hosts may sleep when idle (slow first request), and free databases may have storage caps or pause inactive projects. The architecture is deliberately provider-neutral so that moving hosts is a configuration change, not a rewrite.

### 8.3 Multi-tenancy and isolation

- Every row that belongs to a customer carries a workspace identifier and an app identifier.

- All queries are scoped by these identifiers in a single shared data-access layer, so that individual features cannot forget to filter.

- PostgreSQL row-level security can be added as a second line of defense.

- Files are stored under workspace-scoped paths and only served through short-lived signed URLs after a permission check.

### 8.4 Core data model (conceptual)

| **Entity**                   | **Description**                                                                                                                       |
|------------------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| User                         | A login identity (owner, staff, or tracked person). Email, password hash, role.                                                       |
| Workspace                    | The customer account. Owns apps, users, billing plan.                                                                                 |
| App                          | One management app inside a workspace. Points to a current App Definition version.                                                    |
| AppDefinitionVersion         | Immutable JSON configuration with a version number and validation status.                                                             |
| Party                        | A tracked person or organization in an app. Standard columns plus JSONB custom fields. Optionally linked to a User for portal access. |
| Record                       | A configurable item such as a unit or a case. JSONB custom fields.                                                                    |
| ChargeSchedule / Charge      | The recurring rule, and each generated amount owed.                                                                                   |
| LedgerEntry                  | Append-only entries for charges, payments, adjustments. Balances are derived, never edited directly.                                  |
| DocumentRequest / Document   | What must be provided, and the uploaded files with status and expiry date.                                                            |
| ReminderRule / ReminderEvent | The rule, and each scheduled or sent notification with delivery status.                                                               |
| AuditLog                     | Append-only record of significant actions.                                                                                            |
| Plan / Subscription          | Free versus paid limits, ready to connect to billing later.                                                                           |

Money handling rule: the ledger is append-only. A mistake is corrected by a reversing entry, not by editing history. Amounts are stored as integer minor units (cents) with a currency code, never as floating-point numbers. The interface shows USD only in v1, but every amount carries its currency code from day one so that the UK launch needs no data migration.

### 8.5 Reminders and scheduling

- A scheduler scans for upcoming due dates and expiries, creates ReminderEvents, and sends them through the notification interface.

- Reminders are idempotent: a retry never sends the same reminder twice.

- Each reminder stores its outcome (queued, sent, failed) so the owner can see what happened. With Gmail SMTP, sent means the mail server accepted it; bounce and open tracking are not available.

- The scheduler enforces a daily sending cap below the Gmail limit (for example 400 per rolling 24 hours) and queues the overflow for the next window, oldest and most overdue first.

- Time zones are stored per app; due dates are evaluated in the app's time zone.

- Unsubscribe and sending-limit handling are required for email compliance and to protect sender reputation.

### 8.6 Future channels

Notifications use a channel interface (email now; SMS and WhatsApp later). Adding a channel means writing one adapter, not changing reminder logic.

### 8.7 Free-tier infrastructure plan

Limits below were checked on October 22, 2026 against provider documentation and recent reports. They change often, so re-verify before relying on a specific number.

| **Component** | **Choice**                                           | **Free limits**                                                                                                                                            | **Watch-outs and upgrade trigger**                                                                                                                                                                                                                                                        |
|---------------|------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Backend host  | Render free web service                              | 750 instance hours per month per workspace. 512 MB RAM, 0.1 CPU. Sleeps after 15 minutes without inbound traffic.                                          | Slow Spring Boot startup. May restart at any time. Local disk is lost on restart. Upgrade to the roughly \$7 per month always-on instance when the first customer pays.                                                                                                                   |
| Database      | Supabase free (Postgres)                             | 500 MB database. Project is paused after 7 days of inactivity.                                                                                             | Scheduler activity keeps it from pausing. Upgrade near 400 MB, or when a paying customer needs a no-pause guarantee (Pro plan is about \$25 per month per organization).                                                                                                                  |
| File storage  | Supabase Storage free                                | 1 GB total, 50 MB per file.                                                                                                                                | Documents fill 1 GB quickly. Migrate to Cloudflare R2 (reported 10 GB free) when about 700 MB is used. Keep behind the storage interface.                                                                                                                                                 |
| Email         | Gmail SMTP, configurable                             | Personal Gmail: 500 recipients per rolling 24 hours (Google Workspace: 2,000). Requires 2-step verification and an app password.                           | Sender is always the Gmail address and replies go to that inbox. No bounce or delivery analytics. If Google restricts the account, all reminders stop. No migration trigger is set for now (founder decision); because settings are environment variables, switching later takes minutes. |
| Frontend host | Vercel Hobby                                         | Roughly 100 GB data transfer, 1 million edge requests, 1 million function invocations, and 4 hours of active CPU per month. Commercial use is not allowed. | Fine for development and a free beta. Upgrade to Pro (\$20 per user per month) before charging anyone.                                                                                                                                                                                    |
| Keep-alive    | GitHub Actions scheduled ping to the health endpoint | Minimum interval 5 minutes. Runs can be delayed by 15 to 30 minutes or more under load. Disabled after 60 days without commits in a public repository.     | Founder decision: one pinger is enough for now. A delay longer than 15 minutes lets Render sleep, so push a commit at least every 60 days to keep the schedule active.                                                                                                                    |

#### Design rules that follow from these limits

- The health endpoint is lightweight and does not require a database call.

- The scheduler touches the database at least once a day so the Supabase project is never idle for 7 days.

- Nothing is stored on the local disk. Render can restart the service at any time, so all state lives in Postgres or Supabase Storage.

- Every background job is idempotent and safe to retry after a restart or a missed run.

- Email settings (SMTP host, port, username, app password, sender name, reply-to address, daily cap) are read only from environment variables, never from code. Switching to another Gmail account, a domain-based sender, or a transactional provider must not require a code change.

- The founder Gmail account is used at first. A dedicated FollowWise account is recommended, because a restriction on a personal account would also affect personal mail. Swapping is only a change of the variables.

### 8.8 What the first revenue pays for

Everything runs free until someone pays. These are the upgrades, in the order they become necessary, with approximate prices at the time of checking:

| **Upgrade**                         | **Approx. cost**                      | **When it becomes necessary**                                                               |
|-------------------------------------|---------------------------------------|---------------------------------------------------------------------------------------------|
| Vercel Pro (frontend hosting)       | \$20 per user per month               | Before charging anyone. The Hobby plan is restricted to personal, non-commercial use.       |
| Render always-on instance (backend) | From about \$7 per month              | When the first customer pays, so the service stops sleeping and reminders send reliably.    |
| Supabase Pro (database and storage) | About \$25 per month per organization | When the database nears 400 MB, storage nears the limit, or a no-pause guarantee is needed. |
| Domain name                         | Roughly \$10 to \$15 per year         | When ready for landing pages and a branded sender address.                                  |

Planning note: the first two upgrades total about \$27 per month, and about \$52 with Supabase Pro. Pricing should be set so that the first few paying customers cover this. The exact prices of FollowWise plans remain open (Section 13.3).

### 8.9 Frontend to backend connection

The web app (Vercel) and the API (Render) live on different domains. Calling the API directly from the browser would require cross-origin settings and would run into browser restrictions on cross-site cookies. The planned design avoids both:

- The browser only ever talks to the Next.js site. Next.js forwards requests under /api to the Spring Boot backend, so the browser sees a single origin.

- The login uses a short-lived access token plus a refresh token stored in an HttpOnly cookie issued through the same origin.

- Because the free backend can be asleep, the frontend shows a friendly loading state and retries on the first request.

- This design is to be validated in the walking skeleton at the start of the build (Section 16, step 5). If it fails, the fallback is direct API calls with explicit cross-origin rules.

## 9. Identity and the tracked person's access

**Decision:** tracked people (tenants, clients) get accounts by default in v1. The design must not break anything that is being built, and should leave room for lighter-weight access later.

To keep that flexibility, identity and access are separated:

- A **Party** (the tenant or client as the owner sees them) exists independently of a **User** (a login). An owner can add a Party and track them before they ever sign in.

- When the owner invites a Party, they receive an email invitation to create an account, which links their User to that Party.

- All access checks go through one permission layer that answers "which parties and data may this identity see." Portal screens depend only on that layer, never on how the person logged in.

- Because of this, a passwordless magic-link option can be added later as another way to authenticate into the same Party, with no changes to data or portal screens.

- Reminder emails link to the portal. If the person is not logged in, they sign in first and then land on the right item.

Roles: **Owner** (full control), **Staff** (a team member of the owner with limited permissions, for example recording payments but not deleting the app or seeing billing), and **Portal user** (sees only their own items). Decision: the role field and a single central permission check exist from day one, but the screens to invite staff and manage seats are deferred until the first team-based customer (for example a bookkeeping firm) asks. Staff seats are also a natural paid-plan limit later.

## 10. The AI layer (phase 5)

### 10.1 Role of AI

AI is the engine's interface, not its core. It has three jobs, all of which produce or modify configuration:

1.  **Interview:** ask a short, adaptive set of questions (about 5 to 8) about the business and what needs to be tracked.

2.  **Generate:** produce an App Definition from the answers.

3.  **Refine:** convert chat requests such as "also track security deposits" into a proposed change to the App Definition.

Later, AI can also extract expiry dates and document types from uploads, and draft reminder wording in a suitable tone. These are optional enhancements.

### 10.2 Safety rules

- The model must return JSON that conforms to the App Definition schema. Output that fails validation is rejected and retried or falls back to the closest template.

- The model can only reference block types that exist. It cannot invent new block types or write code.

- Every AI-proposed change is shown to the owner as a preview and applied only after confirmation.

- Customer data is not used to train models. The chosen provider's data-handling terms must be reviewed before launch.

- AI usage is rate-limited per account to control cost.

### 10.3 If the AI is unavailable

Templates continue to work with no AI at all. The AI interview can fail without affecting existing apps. This is another benefit of keeping AI out of the runtime path.

### 10.4 Competition note

Many general AI app builders (Lovable, Base44 and others) and no-code tools (Airtable, Glide, Softr, Zoho Creator) overlap with this idea. "AI builds your app" alone is not a defensible message. The advantage must come from reliability, domain-specific interviews per business type, built-in reminders and portals, and a much simpler experience for one kind of user.

### 10.5 Choosing the AI provider (decided in phase 5)

No provider is chosen yet. Candidates are the free tiers of commercial models (for example Google Gemini Flash models) and open-weight models (for example Gemma) used through a hosted provider or a separate host. The free backend (512 MB RAM) cannot run a model itself. Free commercial tiers may allow the provider to use inputs to improve its models, so only business descriptions from the interview may be sent there, never customer data.

An open-weight model is not assumed to be better or worse than a commercial one. The choice will be made by a benchmark:

- A fixed set of 20 to 30 sample business interviews for the launch templates.

- Measure the share of outputs that pass App Definition schema validation on the first try, the quality of the follow-up questions, speed, cost, and the provider data-handling terms.

- Because the AI sits behind a provider-neutral interface, switching later is a configuration change.

## 11. Security, privacy, and compliance

- Encryption in transit (HTTPS everywhere) and at rest (database and file storage).

- Passwords hashed with a modern algorithm; rate limiting and lockout on login; secure session handling.

- Strict permission checks on every endpoint, with tests that try to read another workspace's data.

- Private file storage; documents served only by short-lived signed links; file type and size validation; malware scanning when budget allows.

- Audit log for sensitive actions.

- Automated daily database backups and a tested restore procedure.

- Privacy policy, terms of service, and data export and deletion on request. A data-retention policy for deleted accounts.

- Do not collect or request highly sensitive identifiers in v1 (full SSNs, bank logins, health data).

- US landlord and tenant rules vary by state (late fees, notices, deposits). The product tracks and reminds but must not present itself as legal advice. A visible disclaimer and conservative defaults are required, and legal review before charging is recommended.

- UK GDPR requirements apply when the UK is added in v2. Designing for data export, deletion, and consent now makes that easier.

This section is engineering guidance, not legal advice. Get qualified review of the terms and privacy policy before accepting paying customers.

## 12. Business model

### 12.1 Pricing structure

- **Free:** one small app with a limit on the number of tracked people. Email reminders included.

- **Paid:** more apps, higher or unlimited tracked people, staff logins, exports, and priority features.

- **Later add-ons:** SMS and WhatsApp reminders, online payment collection (with a possible small fee), e-signature, integrations.

Exact limits and prices are not decided. Treat any numbers as hypotheses to test with real users. A reasonable starting hypothesis is a low monthly price per app for small owners, and a higher price for professionals such as bookkeepers, who manage more clients and lose more money from missed deadlines.

### 12.2 Why people pay

The product recovers late money, prevents lapsed documents and licences, and saves recurring hours of manual follow-up. Multi-app accounts increase switching costs and lifetime value.

### 12.3 Getting the first customers without a network

- One search-friendly landing page per template (for example "rent collection tracker for small landlords").

- Join and observe online communities where the target users complain (landlord, bookkeeping, and freelancing communities), then invite a handful of people for short interviews and free early access. Follow each community's rules on self-promotion.

- Offer the first users free access in exchange for feedback and a testimonial.

- Use their requests to decide the next template.

## 13. Roadmap, risks, and open items

### 13.1 Phases (no dates, by order only)

| **Phase**                    | **Outcome**                                                                                                                                   |
|------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------|
| 0\. Foundations              | Repository structure, Spring Boot service, Postgres with migrations, Next.js shell, authentication, workspaces, CI, deployment on free tiers. |
| 1\. Engine core              | App Definition schema and validator; Party, Record, Ledger, Document, Reminder blocks; audit log; dashboard generator.                        |
| 2\. Templates                | Rental Property Manager and Client Document Tracker built as App Definitions; portal; email reminders. Internal testing.                      |
| 3\. Private beta             | First few real users, free. Fix issues, tune reminders, collect requests. Privacy policy and terms in place.                                  |
| 4\. Third template + billing | Tutor/Class Manager to prove modularity. Plans and billing turned on.                                                                         |
| 5\. AI interview             | Interview, generation, and chat-based refinement producing App Definitions with validation and preview.                                       |
| 6\. Growth                   | UK launch, SMS and WhatsApp channels, payment collection, mobile app, more templates.                                                         |

### 13.2 Key risks and mitigations

| **Risk**                                       | **Mitigation**                                                                                                                                                                                                                                                                                                 |
|------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Heavy competition in every vertical            | Narrow focus per template, very low entry price, simple setup, strong reminders and portal.                                                                                                                                                                                                                    |
| Users set up the app and then abandon it       | Prioritize reminders, dashboards, and onboarding that reaches first value fast. Track weekly active use.                                                                                                                                                                                                       |
| Unreliable AI output                           | Config-only output, strict schema validation, preview and confirm, template fallback.                                                                                                                                                                                                                          |
| Schema changes breaking data                   | Versioned definitions, JSONB custom fields, no destructive changes by default.                                                                                                                                                                                                                                 |
| Handling money records and sensitive documents | Append-only ledger, integer amounts, encryption, permissions tests, backups, audit log.                                                                                                                                                                                                                        |
| Free-tier limits and instability               | Provider-neutral interfaces, monitor usage, upgrade when revenue starts.                                                                                                                                                                                                                                       |
| Solo founder bandwidth                         | Small v1 scope, strong reuse via the engine, AI-assisted development, avoid building features nobody asked for.                                                                                                                                                                                                |
| Email via a Gmail account                      | App password, daily cap enforced in code, queueing of overflow, a clear sender name, and fully configurable settings so the sender can be switched quickly if the account is restricted or volume grows. A dedicated account is recommended over a personal one. Bounce tracking stays limited while on Gmail. |
| Service sleeps or restarts on the free host    | Keep-alive pings, idempotent jobs, no local state, and the upgrade to a paid always-on instance with the first paying customer.                                                                                                                                                                                |
| Free storage fills up                          | Storage interface from the start; migrate to Cloudflare R2 at about 700 MB used.                                                                                                                                                                                                                               |

### 13.3 Status of open items

**Resolved:** product name, backend hosting, database, file storage, email setup, frontend hosting, staff roles, currency, minimum template specifications, and the v1 template list (exactly two).

**Intentionally left open (founder decision):**

1.  Exact free-tier user limits and paid prices. To be decided after talking to real users. Section 8.8 gives the cost floor to price against.

2.  AI provider. To be decided in phase 5 by the benchmark in Section 10.5.

**Deferred, with no blocker for the build:**

- Domain purchase, trademark check, and social handles for FollowWise.

- Trigger for moving email off Gmail (none set).

- A second keep-alive pinger (decided against for now).

## 14. Context for AI coding assistants

This section is written as standing instructions for any AI tool used to build the project. Read it before making design or code decisions.

### 14.1 Decision log

| **ID** | **Decision**                                                                                                                          | **Rationale / consequence**                                                                                                                                                 |
|--------|---------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| D-01   | AI generates configuration, not code.                                                                                                 | Reliability and testability. All apps are built from fixed blocks.                                                                                                          |
| D-02   | Templates ship first; AI interview comes later.                                                                                       | Prove the engine with fewer moving parts.                                                                                                                                   |
| D-03   | Launch templates: Rental Property Manager and Client Document Tracker; Tutor/Class Manager third.                                     | Covers both halves of the engine for the US market.                                                                                                                         |
| D-04   | Market: US first, UK as v2.                                                                                                           | Dollar-paying, SaaS-friendly customers reachable online.                                                                                                                    |
| D-05   | Web only in v1; backend separate and API-first.                                                                                       | Same APIs reused by a mobile app later.                                                                                                                                     |
| D-06   | Backend: Java with Spring Boot. Database: PostgreSQL. Frontend: Next.js with TypeScript.                                              | Founder preference and comfort; strong fit for money data and JSONB custom fields.                                                                                          |
| D-07   | Payments are tracked, not collected, in v1.                                                                                           | Avoids fees, compliance, and risk early.                                                                                                                                    |
| D-08   | Email is the only reminder channel in v1.                                                                                             | Free. SMS and WhatsApp become paid add-ons later.                                                                                                                           |
| D-09   | Tracked people get accounts by default; identity is separated from Party so magic links can be added later without breaking anything. | Founder preference; keeps flexibility.                                                                                                                                      |
| D-10   | Sensitive-data protections are required from day one.                                                                                 | Trust is essential for documents and money records.                                                                                                                         |
| D-11   | Free tier of one small app; paid plans beyond that.                                                                                   | Growth through free usage, revenue through multiple apps and larger usage.                                                                                                  |
| D-12   | Zero infrastructure spend initially.                                                                                                  | All services must have usable free tiers and be replaceable.                                                                                                                |
| D-13   | India-focused ideas and the Splitwise-style chat bot are parked.                                                                      | Revisit after the product is proven in the US.                                                                                                                              |
| D-14   | Sell verticals, not the generic engine.                                                                                               | Each template has its own name, page, and wording.                                                                                                                          |
| D-15   | Product name is FollowWise. The engine is called CEM internally.                                                                      | Confirmed by the founder. Domain and trademark still to be checked.                                                                                                         |
| D-16   | Backend hosting: Render free web service with a keep-alive ping.                                                                      | Confirmed by the founder. Upgrade to a paid always-on instance when the first customer pays.                                                                                |
| D-17   | Database: Supabase free, used as plain Postgres.                                                                                      | Spring Boot stays the only backend. No Supabase auth or generated APIs.                                                                                                     |
| D-18   | File storage: Supabase Storage for now, behind an interface.                                                                          | Migrate to Cloudflare R2 when space runs low.                                                                                                                               |
| D-19   | Email: Gmail SMTP using the founder Gmail account at first, behind a notification interface.                                          | Founder choice for higher free volume. Daily cap enforced in code. Settings are environment variables so the sender can be switched later. No migration trigger set (D-28). |
| D-20   | AI provider is decided in phase 5 by benchmark.                                                                                       | Open-weight and commercial models both considered. Provider-neutral interface.                                                                                              |
| D-21   | Permission system and roles are built now; staff invitation screens are deferred.                                                     | Cheap to add later, expensive to retrofit permissions.                                                                                                                      |
| D-22   | Currency code is stored on every amount; the UI is USD-only in v1.                                                                    | No data migration needed for the UK launch.                                                                                                                                 |
| D-23   | Launch templates ship with the minimum specification in Section 7.3.                                                                  | Refine after first user conversations.                                                                                                                                      |
| D-24   | Version 1 contains exactly two templates: Rental Property Manager and Client Document Tracker.                                        | Confirmed by the founder. Tutor / Class Manager is the first post-launch addition.                                                                                          |
| D-25   | Frontend: Next.js on Vercel (Hobby plan while free, Pro before charging).                                                             | Hobby is non-commercial only. Upgrade is the first required spend.                                                                                                          |
| D-26   | All email settings are environment variables; the sender is switchable without code changes.                                          | Founder can move to a domain or provider whenever a domain is bought.                                                                                                       |
| D-27   | One keep-alive pinger (GitHub Actions) is enough for now.                                                                             | Founder decision. No second pinger.                                                                                                                                         |
| D-28   | No trigger is defined for moving email off Gmail.                                                                                     | Founder decision. Risks are recorded in Section 8.7.                                                                                                                        |
| D-29   | Paid plan prices and free-tier user limits stay open. AI provider stays open until phase 5.                                           | Intentionally left open; to be decided with real user feedback and the Section 10.5 benchmark.                                                                              |
| D-30   | The browser talks to Next.js only; Next.js forwards /api to the backend.                                                              | Avoids cross-origin and cross-site cookie problems. Validate in the walking skeleton.                                                                                       |
| D-31 | The keep-alive workflow lives in a separate small public repository (followwise-keepalive). The main repository is private. | Free GitHub Actions minutes for private repos are limited (2,000 per month). A ping every 14 minutes is roughly 3,000 runs a month by estimate, which would exceed that. Public repos get free minutes on standard runners. |
| D-32 | The docs are the project memory: README.md (this file, living source of truth), docs/STATUS.md (single status log), docs/DESIGN.md (UI/UX), docs/plans/ (implementation plans). The Word brief v1.2 is a frozen snapshot and is not regenerated. | One place per kind of information; no drift. |
| D-33 | Model roles: this chat is the orchestrator. Claude models in Antigravity do analysis and implementation plans only and never change code or execute plans. Non-Claude (Gemini) models execute approved plans. Rules are in AGENTS.md, including token-saving rules. | Founder decision; keeps Claude usage cheap and separates planning from execution. |
| D-34 | Version scheme: 0.x while building (0.1.0 after Phase 0, 0.2.0 after Phase 1, 0.3.0 after Phase 2); 1.0.0 when the definition of done (section 16.3) is met. | Makes the current version unambiguous in STATUS.md. |
| D-35 | DESIGN.md is the UI/UX design system. Tailwind plus shadcn/ui and the color and type defaults are proposed, to be confirmed in Phase 0, step 4. | Avoids inventing UI choices ad hoc. |
| D-36 | The backend is deployed on Render as a Docker service (multi-stage Dockerfile in backend/). | Render has no native Java runtime, so Docker is the only option for Spring Boot. |
| D-37 | Build tool: Maven. Local development database: Postgres in Docker Compose. | Simplest for a solo developer; Docker is needed anyway for the Render image. Revisit Testcontainers in PLAN-0002. |
| D-38 | Backend framework is Spring Boot 4.1.x (latest 4.1 patch), not 3.x. | Every Spring Boot 3.x line reached end of open-source support in June 2026 (3.5.16 was the last free release), so it no longer gets security fixes. Boot 4.1 is supported to mid-2027. The skeleton was first built on 3.3.5 and is upgraded in PLAN-0002. Orchestrator error: the PLAN-0001 amendment said "latest 3.x" without checking support status. |
| D-39 | Time handling: the JVM default time zone is UTC and all timestamps are stored in UTC. The per-app time zone applies only to display and reminder scheduling. | Avoids time-zone bugs (for example legacy zone names like Asia/Calcutta failing against Postgres). Introduced in PLAN-0001. |
| D-40 | Local Postgres host port is configurable (POSTGRES_HOST_PORT, default 5432). | The founder machine already uses 5432, so a local .env uses 5433. Other machines should not need to change code. |
| D-41 | Identity model: tables users, workspaces, memberships (user, workspace, role OWNER|STAFF|PORTAL_USER). A user can belong to many workspaces. Registration creates an Owner user plus a first workspace. Portal users are invited later, never self-registered. UUID primary keys, timestamptz, emails normalized to lowercase with a unique index (no citext). | Phase 0, step 3a identity architecture. |
| D-42 | Workspace context is explicit in the URL (/api/workspaces/{workspaceId}/...) and checked by one central access service. Non-members get 404 (no existence leak). Members lacking a permission get 403. The role-to-permission map lives in code. | Tenant isolation and zero information leakage. |
| D-43 | Tokens: access JWT (HS256, JWT_SECRET of at least 32 bytes, 15 min, claims sub/iat/exp/iss only, no workspace claim) validated by Spring Security resource server; authorization is always read from memberships. Refresh token is a random opaque value stored only as a SHA-256 hash, rotated atomically on every use; reuse revokes its whole family (rows kept with revoked_at). It travels in an HttpOnly, SameSite=Strict cookie with Path=/api/auth, Secure from AUTH_COOKIE_SECURE. | Stateless API with secure refresh rotation and reuse detection. |
| D-44 | Passwords: DelegatingPasswordEncoder (bcrypt default), length 10 to 72 UTF-8 bytes, no composition rules. Every login failure, including a locked account, returns the same 401; unknown emails still run a dummy hash. Lockout after 5 failed attempts for 15 minutes using atomic database counters. | Timing-safe authentication and brute-force protection. |
| D-45 | Tests use Testcontainers Postgres 16 so mvn test needs only Docker running. Errors use RFC 9457 problem details (ProblemDetail). | Isolated, reproducible integration testing without local DB dependency. |
| D-46 | CSRF: Spring CSRF is disabled (stateless bearer API). Refresh and logout require the X-FollowWise-Client header and a matching Origin when present; no CORS is enabled because the browser only talks to the Next.js origin. | Protection against cross-site request forgery on cookie-based refresh/logout endpoints. |
| D-47 | Email is sent only through an outbox table (email_outbox: id, kind, to_address, subject, body_text, status QUEUED|SENT|FAILED, attempts, last_error, send_after, sent_at, created_at). Request handlers only enqueue. A scheduled worker (runs only when SCHEDULER_ENABLED=true) claims rows with FOR UPDATE SKIP LOCKED, enforces MAIL_DAILY_CAP over a rolling 24 hours, sends, and retries with backoff up to 5 attempts. Account emails go before bulk reminders. After SENT or FAILED, body_text is overwritten with '[redacted]' so raw token links are not kept. | Guaranteed delivery, rate-cap enforcement, and token redaction. |
| D-48 | EmailSender interface with a Gmail SMTP implementation (Spring Mail) configured only from MAIL_* variables. MAIL_TRANSPORT=smtp|log. The log transport prints the email including links and is allowed only in the local or test profile; startup fails for log in any other profile, for smtp with missing host, username, or password, and for any other MAIL_TRANSPORT value. Plain-text emails only in v1. | Swappable email provider with fail-fast configuration validation. |
| D-49 | Table auth_tokens (id, user_id, type VERIFY_EMAIL|RESET_PASSWORD, token_hash char(64) unique, expires_at, used_at, created_at). Token is 32 random bytes, base64url, stored only as a SHA-256 hash, single use. Verification 24 hours, reset 1 hour. A new token of a type invalidates older unused ones. Links are APP_BASE_URL/verify-email?token=... and APP_BASE_URL/reset-password?token=... | Secure one-time account recovery and verification tokens. |
| D-50 | users.email_verified_at (nullable). Registration logs the user in and enqueues a verification email. Unverified users may use the app (the frontend shows a banner from /api/me emailVerified); limits on emailing third parties are enforced in later plans. POST /api/auth/verify-email; POST /api/auth/resend-verification (authenticated, 1 per 60 seconds, 5 per day). | Email verification flow and rate limiting. |
| D-51 | POST /api/auth/forgot-password always returns 204; it enqueues an email only for existing accounts, at most 3 per hour per email. POST /api/auth/reset-password applies the 10 to 72 byte rule, sets the password, clears lockout, revokes all refresh families, marks the token used, and enqueues a PASSWORD_CHANGED notice. Bad, expired, or used tokens return one generic 400. | Timing-safe password recovery and session revocation. |
| D-52 | Duplicate registration keeps returning 409 (accepted enumeration trade-off; revisit with IP rate limiting). | Known trade-off accepted for v1. |
| D-53 | Email tests use the log transport and mocked senders; no real SMTP in tests or CI. The scheduler is disabled in tests except where the worker itself is under test. | Deterministic and isolated test execution. |
| D-54 | Frontend stack: latest stable Next.js 16 (App Router), TypeScript strict, Tailwind CSS, shadcn/ui, lucide-react, npm, Node >=22. Tokens and components follow docs/DESIGN.md. | Phase 0, step 4 frontend architecture. |
| D-55 | The browser talks only to the Next.js origin. next.config rewrites /api/* to BACKEND_API_URL/api/* (server-side env). The client adds X-FollowWise-Client: web on refresh and logout. No CORS. APP_BASE_URL on the backend must equal the frontend origin. | Origin isolation and CORS elimination. |
| D-56 | The access token lives in memory only. The session is restored by a single-flight POST /api/auth/refresh when /app loads; /app is guarded on the client (no middleware or proxy file, no marker cookie). On a 401 the client refreshes once and retries once, then signs out. Only GETs and refresh auto-retry on 502/503/504; POSTs never auto-retry. | In-memory token security and resilient session recovery. |
| D-57 | Headers via next.config: Referrer-Policy no-referrer on /verify-email and /reset-password only (strict-origin-when-cross-origin elsewhere), nosniff, X-Frame-Options DENY, and a CSP with frame-ancestors 'none'. Token query strings are removed with history.replaceState before any request. | Security headers and token leak prevention. |
| D-58 | Frontend tests: Vitest and React Testing Library for the API client and forms. lint, typecheck, test, and build must pass. No end-to-end tests yet. | Fast unit and component test suite. |
| D-59 | Deployment: backend on Render free web service (Docker, root `backend/`), database on Supabase (Session Pooler only — direct connection is IPv6 and fails on Render free). Frontend on Vercel Hobby (root `frontend/`, Node 22). Keep-alive pings `/health` every 10 min from a public repo `followwise-keepalive` using a GitHub Actions cron and `HEALTH_URL` repository variable. Version 0.1.0 tagged on `main` after founder acceptance. | Phase 0, step 5 end-to-end deployment architecture. |
| D-60 | Email goes through the Brevo SMTP relay (smtp-relay.brevo.com, port 2525, SMTP key) because Render's free tier blocks outbound ports 25, 465 and 587. Daily cap 250 (Brevo free allows 300). The Gmail SMTP part of D-19 and D-48 is superseded; the EmailSender interface is unchanged. A Gmail address as the From usually lands in spam, so verify a domain in Brevo before public launch (settings only, no code change). | Confirmed by the outbox timeout on smtp.gmail.com:587 and a successful real send through Brevo. |
| D-61 | The canonical schema and templates live in backend/src/main/resources/appdefinition/ because Render builds only from backend/. The root schemas/ folder keeps only a README that points there. | Canonical location for App Definition assets. |
| D-62 | App Definition v1 is JSON validated by a JSON Schema (2020-12) with additionalProperties false everywhere and schemaVersion 1. Identifiers are lowercase slugs (^[a-z][a-z0-9_]{1,40}$). Block kinds, field types, reminder triggers, message keys, widget types, and channels are fixed enumerations; the AI can never invent new ones. Labels are plain text (no control characters, no angle brackets). Money is stored as integer cents with the app currency (USD only in v1). The app has an IANA timezone. There are no expressions or formulas in v1: an amount, day, or date comes from a named field or a fixed value. The definition JSON is limited to 64 KB, with bounded counts (for example party types, fields per type, reminder rules, widgets) that the plan proposes. | Structural schema contract and bounded payload size. |
| D-63 | Validation has two layers that both run on every write: structural (the JSON Schema) and semantic (Java: identifiers unique, every reference resolves to an existing field of the right type, charge amount fields are money, reminder triggers match the blocks they refer to, widgets only use data that exists). Errors are returned as a list of at most 20 items, each with a JSON Pointer path and a message, never a stack trace. | Two-layer validation and sanitised error reporting. |
| D-64 | Definition changes between versions are checked by a transition validator. A new version must not remove or rename any party type, record type, field, charge schedule, document item, select option, reminder rule, or widget that existed; they are marked archived or hidden instead. A field type cannot change. Adding items, relabeling, and hiding are allowed. | Backward compatibility and non-destructive evolvability. |
| D-65 | Templates are hand-written definition files at backend/src/main/resources/appdefinition/templates/{key}.json (keys: rental-property-manager, client-document-tracker), built to README 7.3. A registry loads and validates all of them at startup, and the app refuses to start if any is invalid. Raw custom definitions come later with the AI interview. | Pre-validated launch templates loaded via registry. |
| D-66 | Definition shapes and binding rules (v1): chargeSchedule kind is recurring or late_fee (late fees are off by default and need graceDays); reminder rules name their party type, recipient (party or owner), message key, and, for lease.end, a date field; message keys are checked against trigger, recipient, and offset by a fixed table; documents have items with optional due offsets and expiry days; every identity item can be archived; widget types are split per data source. Transitions also lock kinds, triggers, owning party types, reference targets, and currency. | Phase 1 step 1a definitions and shape binding rules. |
| D-67 | Persistence (new Flyway migration after V4): apps(id uuid PK, workspace_id FK, name, template_key null, current_version int, created_at, updated_at, archived_at null) and app_definition_versions(id uuid PK, app_id FK, version int, definition jsonb, note text null, created_by FK users, created_at, unique(app_id, version)). Version rows are immutable and never updated or deleted in v1. Apps are archived, never hard-deleted. Every query scopes by workspace_id and app_id together: an app id that belongs to another workspace is a 404. | Immutable version history and strict tenant isolation. |
| D-68 | Endpoints: GET /api/templates and GET /api/templates/{key} (authenticated); POST /api/workspaces/{workspaceId}/apps {templateKey, name, timezone optional}; GET .../apps; GET .../apps/{appId} (app plus current definition); GET .../apps/{appId}/versions and .../versions/{n}; PUT .../apps/{appId}/definition {expectedVersion, definition, note optional}; POST .../apps/{appId}/archive. New permissions VIEW_APP (OWNER, STAFF) and MANAGE_APPS (OWNER); a member without the permission gets 403 and a non-member 404 (D-42). Creating from a template copies it, applies the requested name and timezone, validates, and stores version 1 in one transaction. | Minimal surface area for Phase 1 step 1b. |
| D-69 | Saving a definition: expectedVersion check, identical check, structural and semantic validation, transition check, version limit, then one conditional UPDATE on the app row (rows = 0 means 409 stale_version) and the version insert in the same transaction. Validation failure is 422 with at most 20 errors and nothing saved. An identical definition returns 200 and creates nothing. Archived apps cannot be edited (409). | Optimistic locking without a separate locking table. |
| D-70 | Limits by env var: MAX_APPS_PER_WORKSPACE (default 5, active apps; total including archived is capped at 5 times that) and MAX_DEFINITION_VERSIONS_PER_APP (default 200) return 409. Definition request bodies are limited to 80 KB by a filter that checks Content-Length and also counts the bytes actually read, returning 413 problem+json. | Bounded resource usage on the free tier. |
| D-71 | apps.name is 1 to 100 characters with the label rules and always equals the name inside the current definition. The API has no separate rename; renaming is a definition change. | Avoids name drift between the app row and its definition. |
| D-72 | App tables are accessed with JdbcClient and explicit SQL (no JPA entities). jsonb is written with CAST and read as text; the stored definition is compared and returned as a JSON tree. | Clean, explicit SQL persistence for JSON documents. |
| D-73 | Endpoints that accept a definition read the raw body with the strict parser (duplicate keys, unknown keys, depth, and size limits) and never rely on Spring's default JSON binding for the definition. | Prevents silent data corruption and enforces strict payload limits. |
| D-74 | Persistence (Flyway V6, JdbcClient, no JPA): parties(id uuid PK, workspace_id, app_id, party_type text, display_name text not null, data jsonb not null, definition_version int not null, version int not null default 1, created_by, updated_by, created_at, updated_at, archived_at null) and records with the same shape (record_type). Foreign keys use the default RESTRICT, never CASCADE. Every row carries workspace_id and app_id and every query scopes by workspace_id AND app_id (a party or record id from another app or workspace is a 404). Indexes on (app_id, party_type, lower(display_name)) and (app_id, record_type, lower(display_name)). CHECKs: display_name 1 to 200 characters, version >= 1, jsonb is an object, octet_length(data::text) <= 16384. No hard deletes. | Explicit SQL persistence and tenant isolation for parties and records. |
| D-75 | Value rules, enforced in Java on every write against the app's current definition, one error per field with path /data/{fieldId} (at most 20 errors, fixed message text, never echoing the submitted value). Strings are trimmed first; empty after trimming counts as missing. Unknown field ids are rejected. Archived fields are read-only: their stored values are carried over unchanged on update and a different submitted value is an error. Required fields must be present and non-empty on create and cannot be cleared on update. text: 1 to 500 chars, no control characters. email: simple syntax check, at most 254 chars, stored lowercase. phone: digits, spaces, +, -, (, ) only, 5 to 32 chars. date: ISO yyyy-MM-dd and a real calendar date. integer: JSON integer between -1,000,000,000 and 1,000,000,000. money: JSON integer cents between 0 and 100,000,000,000 (never a decimal). boolean: JSON true or false. select: an existing, non-archived option id. party_ref and record_ref: the UUID of an existing party or record of the field's target type in the SAME app and workspace; archived targets are rejected for new or changed references (an unchanged reference to a since-archived target is kept). Serialized data is at most 16 KB. | Comprehensive validation of custom field values per app definition. |
| D-76 | display_name is computed on every write and never accepted from the client: the first 200 characters of the value of the first non-archived text-type field in definition order (tenant: name; unit: address; client: name). If the type has no such field with a value, the write fails with a fixed error. The row also stores definition_version (the version validated against). | Single source of truth for display names derived from custom data. |
| D-77 | Endpoints under /api/workspaces/{wid}/apps/{aid}: POST .../parties {type, data}; GET .../parties?type=&q=&archived=&page=&size= (default size 20, maximum 50, ordered by lower(display_name), id; response {items, page, size, total}); GET, PUT {data, expectedVersion}, POST .../archive and POST .../restore for .../parties/{id}; the same set for .../records. PUT replaces the whole data object (archived-field values are carried over). Permissions VIEW_DATA and EDIT_DATA, both OWNER and STAFF; PORTAL_USER gets 403, non-members 404 (D-42). Writes on an archived app return 409 app_archived; reads still work. A stale expectedVersion returns 409 stale_version with the current version; updates use one conditional UPDATE on version, workspace_id, app_id and archived_at. | Full CRUD and lifecycle API for parties and records. |
| D-78 | Limits (env vars): MAX_PARTIES_PER_APP=500 and MAX_RECORDS_PER_APP=500 (properties app.max-parties-per-app and app.max-records-per-app). A create requires non-archived rows < limit and total rows including archived < 2 x limit, otherwise 409 limit_exceeded. The insert path first locks the app row (SELECT id FROM apps WHERE id=:aid AND workspace_id=:wid AND archived_at IS NULL FOR UPDATE, 409 app_archived if no row is locked) so concurrent creates cannot exceed the limit. q is a case-insensitive prefix match (lower(display_name) LIKE :p ESCAPE '\') with \, % and _ escaped, at most 100 chars; page is zero-based. | Resource bounds and concurrency controls. |
| D-79 | Archived parties and records stay readable and keep existing references, but cannot be referenced by new or changed writes. The raw-body strict parsing, a counting size filter limited to 32 KB for these endpoints, and fixed-text problem+json errors from D-72 and D-73 apply to every new endpoint. | Safe archiving lifecycle and strict payload protections. |
| D-80 | Persistence (Flyway V7, JdbcClient, no JPA, RESTRICT foreign keys): one table ledger_entries(id uuid PK, workspace_id, app_id, party_id, charge_id uuid not null, entry_type CHARGE|PAYMENT|REVERSAL, amount_cents bigint not null, currency char(3) not null default 'USD', kind text null (recurring|late_fee|manual, CHARGE only), schedule_id text null, period_key text null, label text null, due_date date null (CHARGE only), paid_on date null (PAYMENT only), note text null, reverses_entry_id uuid null unique, idempotency_key uuid null, request_hash char(64) null, created_by, created_at). A CHARGE entry has charge_id equal to its own id; PAYMENT and REVERSAL entries carry the charge_id of the charge they belong to. Signed amounts: CHARGE positive, PAYMENT negative, REVERSAL is the exact negation of the entry it reverses. CHECKs: amount_cents <> 0 and absolute value at most 100,000,000,000; sign matches type for CHARGE and PAYMENT; currency = 'USD'; the type-specific columns are null for other types. Unique (app_id, idempotency_key) where not null. Unique (app_id, party_id, schedule_id, period_key) where entry_type = 'CHARGE' and period_key is not null (for PLAN-0011). A database trigger raises an exception on every UPDATE and DELETE of ledger_entries. Balances are never stored: a charge's outstanding amount is the sum of amount_cents over entries with that charge_id; a party's balance is the sum over its entries. | Append-only ledger persistence and integrity. |
| D-81 | Business rules, one fixed-text error per problem, never echoing submitted values: amounts are JSON integers in cents (reject decimals, strings, booleans, zero, negatives, and values above 100,000,000,000). A payment amount must not exceed the charge's current outstanding amount (no overpayment, 409 payment_exceeds_outstanding). paid_on is a real ISO date, not after today in the app's time zone, and not before 2000-01-01. due_date is within 5 years before and after today. label is 1 to 120 characters and note at most 200, with no control characters and no angle brackets. Reversal needs a reason of 1 to 200 characters. A PAYMENT can be reversed if it is not already reversed. A CHARGE can be reversed only if it is not already reversed and its outstanding amount equals its original amount (no active payments). A REVERSAL entry can never be reversed (post a new entry instead). Charges cannot be created for archived parties (409 party_archived); payments and reversals on archived parties are allowed. Writes on an archived app return 409 app_archived. scheduleId on a manual charge is optional; if given it must be a non-archived chargeSchedule of the app's current definition whose partyType equals the party's type. | Core business rules for ledger entries. |
| D-82 | Endpoints under /api/workspaces/{wid}/apps/{aid}: POST .../parties/{partyId}/charges {label, amountCents, dueDate, scheduleId?} (kind manual) returns 201; POST .../charges/{chargeId}/payments {amountCents, paidOn, note?} returns 201; POST .../ledger/{entryId}/reverse {reason} returns 201 with the REVERSAL entry; GET .../parties/{partyId}/ledger?page=&size= returns entries ordered by created_at then id plus a summary {totalChargedCents, totalPaidCents, balanceCents}; GET .../charges?status=open|paid|overdue|all&partyId=&page=&size= returns charges with outstandingCents and a derived status; GET .../charges/{chargeId} returns the charge with its entries. Derived status: reversed (the charge is reversed), paid (outstanding 0), overdue (outstanding > 0 and due_date before today in the app's time zone), open. New permissions: VIEW_LEDGER (OWNER, STAFF), RECORD_PAYMENT (OWNER, STAFF), MANAGE_LEDGER (OWNER only, for manual charges and reversals). PORTAL_USER gets 403, non-members 404 (D-42). Every query scopes by workspace_id AND app_id (an id from another app, party, or workspace is a 404). Pagination default 20, maximum 50. | Ledger REST API surface and permissions. |
| D-83 | Concurrency and idempotency: every ledger write runs in one transaction that first locks the CHARGE entry row of the charge concerned (SELECT ... FOR UPDATE) and computes outstanding inside that transaction, so two simultaneous payments can never exceed the charge. Creating a charge locks the party row. Optional Idempotency-Key header (a UUID) on all three write endpoints: a replay with the same key and the same request hash returns the original entry with its original status and creates nothing; the same key with a different request hash returns 409 idempotency_conflict; a malformed key is 400. The request hash is SHA-256 of the canonical request fields plus the endpoint path. | Ledger concurrency control and idempotency. |
| D-84 | Time handling: "today" always comes from an injectable java.time.Clock bean evaluated in the app's time zone from the current definition (never the server zone). Timestamps are stored in UTC. Money in responses is always integer cents plus the currency code, never a decimal or a formatted string. | Consistent time and currency representation. |
| D-85 | Limits and guards: MAX_LEDGER_ENTRIES_PER_APP (env, default 20000) returns 409 limit_exceeded; ledger write bodies are limited to 8 KB by the existing counting filter (extend its per-path rules); raw-body strict parsing and fixed-text problem+json from D-72 and D-73 apply. The immutability trigger from D-80 is covered by a test that attempts a direct UPDATE and DELETE and expects failure. | Resource limits and payload protection. |
| D-86 | Ledger integrity is also enforced by the database: composite foreign keys bind each entry, its charge, and any reversal target to the same workspace, app, and party; CHECKs fix the columns each entry type may carry; created_at comes from the database. Ledger writes lock in the order app, party, charge. Tests clean the ledger only through a test-only helper that sets session_replication_role = replica; main code never bypasses the immutability trigger. | Database-level integrity constraints and test isolation. |
| D-87 | Generation reads the app's CURRENT definition (app time zone for "today") and processes each active (unarchived) app in its own transaction that first takes the app row lock (SELECT id FROM apps WHERE id=:aid AND workspace_id=:wid AND archived_at IS NULL FOR UPDATE SKIP LOCKED; an app locked by another runner is skipped this round). A failure in one app is logged without personal data and does not stop the other apps. Entries are created through the same insert rules and constraints as PLAN-0010 (composite keys, CHECKs, immutability). Generated entries are created_by a dedicated SYSTEM user (Flyway V8 inserts a user with a fixed UUID, email system@followwise.invalid, a password hash that no password can match, and it never appears in memberships). Login for that user is impossible, which a test proves. | Idempotent, isolated per-app execution with dedicated system user identity. |
| D-88 | Recurring schedules (kind recurring, enabled, not archived): for every non-archived party of the schedule's partyType, the due date for a month is the dueDay (fixed, or read from the party's integer field, 1 to 28) in that month. A charge is generated when its due date lies in the window [today - CATCHUP_DAYS, today + LEAD_DAYS] (defaults 35 and 14, env configurable) AND the due date is on or after the party's creation date in the app time zone (a new party never receives charges dated before it existed). Amount comes from the schedule: fixed amountCents, or the party's money field (integer cents, greater than 0). If the field value is missing or invalid the party is skipped for that schedule and counted as skippedInvalid. Charge fields: kind recurring, schedule_id, period_key YYYY-MM of the due date, label "<schedule label> <YYYY-MM>" cut to 120 characters, due_date, currency USD. Idempotency is the existing unique key (app_id, party_id, schedule_id, period_key): inserts use ON CONFLICT DO NOTHING and count skippedExisting. Archived parties are skipped. Lease start and end fields are not used in v1 (known gap: owners archive tenants whose lease ended). | Automated recurring charge creation within catch-up and lead window. |
| D-89 | Late fees (kind late_fee, enabled, not archived): for each CHARGE of kind recurring or manual, of a party of the schedule's partyType, not reversed, with outstanding greater than 0 and due_date + graceDays < today (app time zone), exactly one late-fee CHARGE is created: kind late_fee, schedule_id of the late-fee schedule, period_key = the overdue charge id, amount fixed or from the party's money field, due_date = today, label "Late fee" plus the original label cut to 120 characters, archived parties are skipped, so archiving a party stops fee accrual. Late-fee charges never generate late fees. Idempotency uses the same unique key with ON CONFLICT DO NOTHING; a late fee that the owner reversed is never regenerated. Charges that were paid in full before the grace period ended never get a fee. | Automated late fee accrual with grace period and reversal protection. |
| D-90 | Scheduling: a Spring scheduled job runs every CHARGE_GENERATION_INTERVAL_MINUTES (default 60, minimum 5) only when SCHEDULER_ENABLED is true, with a short random initial delay, and uses fixed delay so runs never overlap in one instance. Each run is capped by MAX_GENERATED_PER_APP_RUN (default 500) charges per app, stops for an app when MAX_LEDGER_ENTRIES_PER_APP is reached (logged once), and logs only counts per run: apps processed, created, skippedExisting, skippedInvalid, skippedLocked, failed. No names, emails, or amounts in logs. | Periodic generation with rate limits, caps, and sanitized logging. |
| D-91 | Owner endpoint: POST /api/workspaces/{wid}/apps/{aid}/charges/generate?dryRun=true|false (default false) runs the same logic for that one app and returns {dryRun, created, skippedExisting, skippedInvalid, skippedLocked, failed, windowStart, windowEnd, today}. Permission MANAGE_LEDGER (OWNER only); STAFF 403, PORTAL_USER 403, non-member 404 (D-42); archived app 409 app_archived; at most one run per app per 10 seconds is not required but the app lock must serialize runs. A dry run writes nothing and takes no lock beyond a read. | On-demand owner endpoint for dry runs and generation. |
| D-92 | Time and money rules from D-84 apply: the Clock bean provides "today", evaluated in each app's own time zone; created_at comes from the database. The generator never edits or deletes existing entries. A generated charge may be reversed like any other charge under D-81. | Unified time and money semantics consistent with ledger core. |
| D-93 | The SYSTEM user (fixed UUID, locked_until infinity, unmatchable {bcrypt} hash) is protected in code: login treats it as an unknown email, and forgot-password and verification never issue tokens or emails for it. All generated entries are created_by this user, including owner-triggered runs. The charge generator reuses app.scheduler-enabled and validates its numeric settings at startup (interval 5 to 1440 minutes, catch-up 0 to 90 days, lead 0 to 60 days, per-run cap 1 to 2000). A reversed generated charge is never regenerated. | Defense-in-depth protection for system identity and runtime settings. |
| D-94 | Persistence (Flyway V9, JdbcClient, no JPA, RESTRICT foreign keys): document_requests(id uuid PK, workspace_id, app_id, party_id, checklist_id text, item_id text, label text, required boolean, expiry_days int null, due_date date null, status PENDING|RECEIVED|APPROVED|REJECTED, status_reason text null, current_document_id uuid null, approved_at timestamptz null, expires_on date null, version int not null default 1, created_by, updated_by, created_at, updated_at, cancelled_at null) and documents(id uuid PK, workspace_id, app_id, party_id, request_id uuid, version_no int, storage_key text null, original_filename text, content_type text, size_bytes bigint, sha256 char(64), uploaded_by, uploaded_at timestamptz default clock_timestamp(), purged_at timestamptz null). Composite foreign keys bind a request to its party and a document to its request, party, app, and workspace (same pattern as V7). Unique (app_id, party_id, checklist_id, item_id) among non-cancelled requests; unique (request_id, version_no). CHECKs: content_type in application/pdf, image/png, image/jpeg; size_bytes between 1 and 52428800; status in the four values; label 1 to 120 characters; status_reason not null only when REJECTED; expires_on not null only when APPROVED; storage_key is null if and only if purged_at is not null. A trigger allows an UPDATE of a documents row only when it sets purged_at from null and clears storage_key with every other column unchanged, and blocks every DELETE and TRUNCATE. request.current_document_id always refers to a non-purged document of that request. Dates are in the app time zone; timestamps in UTC. | Persistence model, constraints, and immutability rules for document requests and versions. |
| D-95 | Storage abstraction: interface DocumentStorage {put(key, bytes, contentType), open(key) returning an InputStream, delete(key)} with providers selected by STORAGE_PROVIDER=supabase|local. supabase uses the Supabase Storage HTTP API through java.net.http.HttpClient (no new dependency) against a PRIVATE bucket named STORAGE_BUCKET, with SUPABASE_URL and SUPABASE_SERVICE_KEY (server only, never logged, never sent to the browser). The key may be a new secret key (sb_secret_...) or a legacy service_role JWT: the client always sends it in the apikey header and sends Authorization: Bearer <key> ONLY when the key starts with "eyJ" (a legacy JWT); new secret keys are not JWTs and are never sent as Bearer. Timeouts: connect 5 s, request 30 s; one retry for GET and DELETE, none for PUT. local writes under STORAGE_LOCAL_DIR and is allowed ONLY in the local or test profile. Startup fails for: any other STORAGE_PROVIDER value; local outside local or test; supabase with a missing or non-https URL, key, or bucket. Storage keys are generated by the server as {workspaceId}/{appId}/{documentId} (UUIDs only, no user input). Tests never call the network: an in-memory fake and a contract test against a local JDK HttpServer that checks method, path, and headers. | Storage provider interface with Supabase and local implementations and strict startup validation. |
| D-96 | Upload rules: raw-body upload (no multipart): POST .../document-requests/{requestId}/documents with the file bytes as the body, header X-Filename (URL-encoded, optional) and any Content-Type (ignored). MAX_DOCUMENT_BYTES (default 4194304) is enforced by Content-Length and by a counting wrapper that aborts the read; empty bodies are rejected. The type is detected from magic bytes (PDF %PDF-, PNG, JPEG) and only application/pdf, image/png, image/jpeg are accepted; the stored content_type is the detected one; the client-declared type and file extension are never trusted. The filename is sanitized (no path separators, control characters, or quotes; at most 100 characters; extension forced to match the detected type; default "document"), stored for display only, and never used in storage keys. The SHA-256 of the bytes is stored; an upload identical to the request's current document returns 200 with that document and creates nothing. At most MAX_CONCURRENT_UPLOADS (default 4) uploads run at once per instance; extra requests get 429 busy with Retry-After 5. Order: validate, put the object under a new random key, insert the row in one transaction, and delete the object (best effort) if the transaction fails. | Raw-body upload handling, magic-byte detection, sanitization, and deduplication. |
| D-97 | Workflow: a checklist is assigned with POST .../parties/{partyId}/document-requests {checklistId}; it creates one PENDING request per non-archived item (label, required, expiry_days copied from the CURRENT definition; due_date = today in the app time zone plus dueOffsetDays when the item has one), skips items that already have a non-cancelled request (counted as skippedExisting), and rejects an unknown or archived checklist or one whose partyType differs from the party's type. Statuses: upload sets RECEIVED (also from REJECTED or APPROVED, clearing approved_at, expires_on, and status_reason); approve (only from RECEIVED) sets APPROVED with expires_on from the body, or today plus expiry_days when the item has expiry_days, or null; reject (only from RECEIVED, reason 1 to 200 characters) sets REJECTED; changing the due date and cancelling are separate actions. Every mutation carries expectedVersion and uses one conditional UPDATE (409 stale_version). Derived, never stored: overdue = required AND status in (PENDING, REJECTED) AND due_date before today; expired = APPROVED AND expires_on before today; expiring = APPROVED AND expires_on within N days. | Document request workflow and status transitions driven by definition templates. |
| D-98 | Endpoints under /api/workspaces/{wid}/apps/{aid}: POST .../parties/{partyId}/document-requests; GET .../parties/{partyId}/document-requests; GET .../document-requests?status=&overdue=&expiringWithinDays=&partyId=&page=&size= (default size 20, maximum 50, ordered by due_date nulls last then id); GET .../document-requests/{rid} (with document version metadata, never storage keys); POST .../document-requests/{rid}/documents; GET .../documents/{docId}/download; POST .../document-requests/{rid}/approve {expectedVersion, expiresOn optional}; POST .../reject {expectedVersion, reason}; POST .../due-date {expectedVersion, dueDate}; POST .../cancel {expectedVersion} (OWNER); POST .../documents/{docId}/purge (OWNER; non-current versions only). Permissions: VIEW_DOCUMENTS (OWNER, STAFF), EDIT_DOCUMENTS (OWNER, STAFF: assign, upload, approve, reject, due date), MANAGE_DOCUMENTS (OWNER: cancel, purge). PORTAL_USER gets 403, non-members 404 (D-42). Writes on an archived app return 409 app_archived; assigning or uploading for an archived party returns 409 party_archived; reads still work. Every query scopes by workspace_id AND app_id (and by party and request for children). JSON bodies use the strict parser with an 8 KB limit; the upload path has its own limit (MAX_DOCUMENT_BYTES). | REST API specification and role-based permission matrix for documents. |
| D-99 | Free-tier guards (env vars with defaults): MAX_DOCUMENT_BYTES=4194304, MAX_DOCUMENTS_PER_APP=1000, MAX_STORAGE_BYTES_PER_APP=209715200 (non-purged documents), MAX_STORAGE_BYTES_TOTAL=943718400 (all apps, the database sum of non-purged size_bytes; a margin under the 1 GB free plan), MAX_VERSIONS_PER_REQUEST=10, MAX_REQUESTS_PER_PARTY=50, MAX_CONCURRENT_UPLOADS=4. Exceeding a limit returns 409 limit_exceeded (storage totals: 409 storage_full). Limits are checked after taking the app row lock (lock order: app, party, request) so concurrent uploads cannot exceed them. Startup validates the numeric settings with fixed-text errors. | Free-tier resource guardrails and concurrency caps. |
| D-100 | Download and hygiene: downloads are streamed by the backend (the browser never receives storage URLs or keys), with Content-Type from the stored detected type, Content-Disposition attachment using an RFC 5987 encoded sanitized filename, X-Content-Type-Options nosniff, and Cache-Control private, no-store. Storage failures return 503 storage_unavailable (fixed text); a purged or missing object returns 410 gone. Logs and errors never contain filenames, file content, storage keys, party data, or storage responses; only counts and opaque ids. Antivirus scanning is not in v1 (known gap). Stored documents may contain personal data, so retention and deletion must be covered by the privacy policy work later. | Streamed downloads, security headers, and privacy-safe error handling. |
| D-101 | Persistence (Flyway V10, JdbcClient, no JPA, RESTRICT foreign keys): reminder_events(id uuid PK, workspace_id, app_id, party_id, rule_id text, subject_id uuid null (the charge id, document request id, or party id), recipient_kind PARTY|OWNER, recipient_user_id uuid null (set for OWNER rows), scheduled_for date, status QUEUED|SKIPPED, skip_reason text null, outbox_id uuid null references email_outbox(id), message_key text, created_at timestamptz default clock_timestamp()). A unique index on (app_id, rule_id, subject_id, recipient_kind, coalesce(recipient_user_id, '00000000-0000-0000-0000-000000000000'), scheduled_for) makes every reminder idempotent. Composite foreign key to parties(id, workspace_id, app_id). CHECKs: skip_reason is not null iff status SKIPPED; outbox_id is not null iff status QUEUED. A trigger blocks UPDATE, DELETE and TRUNCATE (tests clean through TestDbHelper). parties gets reminders_paused_at timestamptz null; email_outbox gets reply_to text null and SmtpEmailSender uses it as Reply-To when present, otherwise MAIL_REPLY_TO. reminder_events stores no email addresses, bodies, or amounts. | Persistence model, constraints, and immutability rules for reminder events. |
| D-102 | What each rule trigger means (evaluated from the app's CURRENT definition, enabled and non-archived rules only, "today" in the app time zone): charge.due (recipient party): every CHARGE of the rule's partyType (kinds recurring, manual and late_fee; not reversed; outstanding greater than 0) with scheduled_for = due_date + offsetDays; charge.overdue (recipient owner): the same charges with scheduled_for = due_date + offsetDays (0 to 90); document.due (party or owner as the rule says): document requests that are required, status PENDING or REJECTED, not cancelled, due_date not null, scheduled_for = due_date + offsetDays; document.expiry (party): requests with status APPROVED and expires_on not null, scheduled_for = expires_on + offsetDays; lease.end (owner): non-archived parties of the rule's partyType whose rule.dateField holds a valid ISO date, scheduled_for = that date + offsetDays. PARTY recipient address: the first non-archived field of type email in the party type's definition order; missing or invalid gives SKIPPED NO_EMAIL. OWNER recipients: every workspace member with role OWNER and a verified email (email_verified_at not null), at most 5, one reminder per owner. | Rule triggers, date calculations, recipient resolution, and owner targeting. |
| D-103 | Timing and catch-up: a reminder is due when scheduled_for is within [today - REMINDER_CATCHUP_DAYS, today] (default 2, range 0 to 7) AND the local time in the app zone is at or after REMINDER_SEND_HOUR (default 9, range 0 to 23). Older reminders are never sent (no spam after an outage; they are simply not created). State is rechecked inside the app-locked transaction at send time: a charge paid or reversed, a request received, approved, rejected or cancelled since, or an archived party, means no reminder (no event row is needed for these; nothing is queued). | Timing, catch-up window, send-hour gate, and transactional state rechecks. |
| D-104 | Safety gates in this order, each ending in a SKIPPED event with a fixed skip_reason where a subject exists: global switch REMINDERS_ENABLED (default false; off means the job does nothing); app active and not archived; the workspace has at least one OWNER with a verified email (otherwise UNVERIFIED_OWNER, per D-50); recipient address present (NO_EMAIL); party not archived and reminders_paused_at null (PAUSED); per-party daily cap MAX_REMINDERS_PER_PARTY_PER_DAY (default 2, counted per app-local day over QUEUED events; over the cap gives RATE_LIMIT); per-run cap MAX_REMINDERS_PER_APP_RUN (default 100); outbox backlog guard: when QUEUED rows in email_outbox exceed MAX_OUTBOX_BACKLOG (default 200) the whole run does nothing and logs the count. The engine inserts email_outbox rows (kind REMINDER, lower priority than account emails) and reminder_events in the same transaction; it never calls an EmailSender. | Safety gates, rate limits, outbox backlog guard, and transactional outbox insertion. |
| D-105 | Message content: fixed plain-text templates in code, one per messageKey from the definition enums, with variables party name, workspace name, app name, label, amount in USD, due date, days overdue or until due, document item label, expiry date. Every variable is sanitized (control characters removed, angle brackets removed, truncated to 120 characters) and amounts are formatted from integer cents. Subjects follow fixed patterns. The footer names the workspace and FollowWise as the sender and tells the recipient they can ask the sender to pause the reminders. Reply-To is the workspace's earliest verified OWNER email (stored in email_outbox.reply_to); the From address stays the system sender. No links, since no portal exists yet. Templates never include other parties' data. | Fixed plain-text message templates, variable sanitization, footers, and Reply-To. |
| D-106 | Endpoints under /api/workspaces/{wid}/apps/{aid}: GET .../reminders/preview (what the engine would queue now, dry run, no writes, at most 200 items with party display name, rule id, message key, scheduled_for, or a skip reason; never email addresses); POST .../parties/{partyId}/reminders/pause and .../resume (EDIT_DATA, optimistic version bump per D-77 rules, 409 app_archived on archived apps); GET .../reminder-events?partyId=&status=&page=&size= (history, default size 20, maximum 50, no bodies and no addresses). New permissions VIEW_REMINDERS (OWNER, STAFF) for the two GETs; pause and resume use EDIT_DATA. PORTAL_USER 403, non-members 404 (D-42). There is no "send now" endpoint in v1. Every query scopes by workspace_id AND app_id. | Reminder REST API surface, permissions, preview, pause/resume, and event history. |
| D-107 | Scheduling: a Spring job every REMINDER_INTERVAL_MINUTES (default 15, range 5 to 120) with fixed delay, a random initial delay, and conditional on app.scheduler-enabled AND REMINDERS_ENABLED. Each app is its own transaction taking the app row lock with FOR UPDATE SKIP LOCKED; a failure in one app does not stop the others; created_by is not needed (no user rows are written); logs contain only counts per run (apps processed, queued, skipped by reason, failed) and opaque app ids, never names, addresses, amounts, labels, or exception messages. Startup validates every numeric setting with fixed-text errors. The same engine class serves the scheduler and the preview endpoint (dry run). | Scheduler configuration, per-app transactions, skip locked, and startup validation. |
| D-108 | Privacy and retention: reminder_events hold ids and reasons only; recipient addresses live only in email_outbox.to_address (bodies are redacted after sending by D-47). A retention job for old events and outbox rows is not in this plan (known gap). Test fixtures use only invalid or example addresses. | Privacy and retention boundaries for reminder events and email outbox rows. |
| D-109 | Owner-directed reminders are capped per recipient: MAX_REMINDERS_PER_OWNER_PER_DAY (default 10, range 1 to 50, counted per app-local day over QUEUED events for that recipient_user_id in the app being processed); over the cap gives a SKIPPED RATE_LIMIT event. The per-party daily cap counts only PARTY-recipient events. SKIPPED events are final for their candidate (the unique index prevents a retry even after the cause is fixed). The outbox backlog guard counts all QUEUED rows of email_outbox. Preview is read-only, takes no lock, and works when REMINDERS_ENABLED is false. Digest emails and retention of reminder_events are future work (retention is blocked by the immutability trigger and the foreign key to email_outbox). | Per-owner daily cap, outbox backlog scope, preview behavior, and retention limits. |
| D-110 | Reminder run caps: MAX_REMINDERS_PER_APP_RUN counts new reminder_events rows written per app per run (queued or skipped); reaching it ends the run and the remaining candidates continue on the next run. Candidates are read in deterministic keyset pages of 200 ordered by scheduled_for, party id, and subject id, skipping those that already have an event, up to 5000 scanned per rule per run. A run never discards work because candidates exceed the cap. | Run cap semantics, keyset pagination, and scan limits. |
| D-111 | Forms: GET /api/workspaces/{wid}/apps/{aid}/forms (VIEW_DATA: OWNER and STAFF; PORTAL_USER 403; non-members 404) returns {definitionVersion, appName, timezone, currency, partyTypes, recordTypes, checklists, chargeSchedules} derived from the app's CURRENT definition. Each party or record type has: id, label, displayNameField (the first non-archived text field in definition order, as in D-76), listColumns (up to 4 non-archived field ids, display field first, then definition order), and fields [{id, label, type, required, hidden (true for archived fields, which stay visible in detail views but are omitted from create and edit forms), readOnly (true for archived fields), options [{id, label, archived}] for select fields, target for party_ref and record_ref fields, constraints}]. Constraints come from one shared constants class used by BOTH FieldValidator and the forms endpoint (text 1 to 500 characters, email at most 254, phone 5 to 32, integer -1,000,000,000 to 1,000,000,000, money cents 0 to 100,000,000,000, date as ISO yyyy-MM-dd) so the two cannot drift. Checklists list item ids, labels, required, dueOffsetDays and expiryDays; chargeSchedules list id, label, kind, enabled and partyType (no amounts). Archived types, checklists and schedules are omitted. The response never contains personal data, only definition content. | Frontend form metadata derived directly from current definition. |
| D-112 | Dashboard: GET /api/workspaces/{wid}/apps/{aid}/dashboard?month=YYYY-MM (VIEW_APP: OWNER and STAFF; PORTAL_USER 403; non-members 404) returns {definitionVersion, today, month, generatedAt, widgets:[{id, type, label, status OK|UNAVAILABLE, reason, data}]} for the non-archived widgets of the CURRENT definition in definition order. "today" and the period come from the Clock in the app's time zone; month defaults to the current calendar month and must be within 24 months before or after it (a malformed or out-of-range value is a 400 with fixed text). A widget is UNAVAILABLE with a fixed reason code when its partyType is missing or archived (PARTY_TYPE_MISSING), its required block (a chargeSchedule or documentChecklist for the family of the widget) is missing or archived (BLOCK_MISSING), or its dateField is missing, archived, or not a date field (FIELD_MISSING). A widget without a partyType applies to all non-archived party types. Widget meanings, all for parties of the widget's party type, all excluding archived parties, all scoped by workspace_id AND app_id: count_overdue_charges = number of charges (kinds recurring, manual and late_fee, not reversed) with outstanding greater than 0 and due_date before today; sum_overdue_charges = the sum of their outstanding cents; sum_expected_period = the sum of the original amounts of non-reversed charges with due_date inside the month; sum_collected_period = the sum of payment amounts (as positive cents) with paid_on inside the month, excluding payments that have been reversed; list_overdue_parties = up to 20 parties with overdue outstanding ordered by overdue cents descending then party id, each {partyId, displayName, overdueCents, oldestDueDate, overdueChargeCount}, plus totalCount; list_expiring_leases = up to 20 parties whose widget dateField holds a valid ISO date from today through today plus 60 days, ordered by date then party id, each {partyId, displayName, date, daysLeft}, plus totalCount; list_missing_docs = up to 20 parties with required document requests in status PENDING or REJECTED that are not cancelled, ordered by oldest due date (nulls last) then party id, each {partyId, displayName, missingCount, oldestDueDate}, plus totalCount; list_expiring_docs = up to 20 APPROVED requests with expires_on from today through today plus 30 days, ordered by date then request id, each {requestId, partyId, displayName, label, expiresOn, daysLeft}, plus totalCount; completion_pct_by_party = for each party with at least one required non-cancelled request, floor(100 x APPROVED required requests / required requests), up to 20 parties with the lowest percentage then party id, each {partyId, displayName, pct, requiredCount, approvedCount}, plus totalCount and overallPct computed the same way across all counted requests (0 when there are none); count_overdue_docs = number of required requests in status PENDING or REJECTED, not cancelled, with due_date before today. Count widgets return data {count}; sum widgets {cents, currency}; list widgets {items, totalCount}. Money is always integer cents. REVERSAL entries are never counted as charges or payments. Widget labels come from a fixed table in code: Overdue charges, Overdue amount, Expected (selected month), Collected (selected month), Overdue parties, Leases ending soon, Missing documents, Documents expiring soon, Document completion, Overdue documents. | Definition-driven dashboard widgets and metrics computation. |
| D-113 | Computation rules: every dashboard query is read-only, set-based SQL (no loop that issues one query per party), runs in one read-only transaction with SET LOCAL statement_timeout of 5000 ms (property app.dashboard.statement-timeout-ms, default 5000), takes no row locks, and returns lists capped at 20 with a totalCount. A statement timeout aborts the whole transaction, so a timeout in any widget returns 503 dashboard_timeout with fixed text for the entire request; any other unexpected error returns the standard problem+json 500 without detail. Ties are always broken by id so results are deterministic. Errors never echo input. | Set-based query execution, pagination, and statement timeout. |
| D-114 | Indexes (Flyway V11, created with IF NOT EXISTS after checking V7, V9 and V10 so no equivalent index is duplicated under another name; plain creation because the tables are small): ledger_entries (app_id, charge_id); ledger_entries (app_id, due_date) where entry_type = 'CHARGE'; ledger_entries (app_id, paid_on) where entry_type = 'PAYMENT'; document_requests (app_id, status, due_date); document_requests (app_id, party_id); parties (app_id, party_type) where archived_at is null. A test loads 20000 ledger entries and 500 parties and runs the full dashboard of the rental template under the 5 s timeout; the report includes the elapsed time and the EXPLAIN (ANALYZE, BUFFERS) output of the three heaviest widget queries. | V11 migration indexes for dashboard query performance. |
| D-115 | Privacy and caching: dashboard and forms responses send Cache-Control private, no-store; there is no server-side cache in v1; responses contain party display names only as personal data (no email addresses, phone numbers, storage keys, or document contents); every query scopes by workspace_id AND app_id; the same permission and archived-app rules as the other read endpoints apply (reads still work on archived apps). | Privacy boundaries, tenant isolation, and cache controls for forms and dashboard. |
| D-116 | Keep-alive: production Render free-tier /health pings use UptimeRobot (free plan, 5-minute interval) instead of the GitHub Actions keep-alive repository (`followwise-keepalive`), avoiding 60-day schedule expiry and keeping Render warm. | External 5-minute health monitoring replaces GitHub Actions keep-alive. |
| D-117 | Typed API layer: the backend OpenAPI document is exported by a backend test to docs/api/openapi.json (committed). Frontend types are generated from it with openapi-typescript (a dev dependency whose version the planner verifies against Spring Boot 4.1 and springdoc 3.1) into frontend/src/lib/api/schema.ts (committed, never edited by hand) by the npm script api:types. Typed wrapper functions per backend area live in frontend/src/lib/api/ and all use the existing apiFetch (single-flight refresh, retry rules of D-56). The founder check is that api:types leaves no uncommitted diff. If export or generation is not feasible, the planner lists it under DECISION NEEDED instead of hand-writing types. | |
| D-118 | Routes and navigation: every route carries the workspace so deep links work. /app redirects to /app/w/[workspaceId] for the first workspace of GET /api/me; /app/w/[workspaceId] lists the apps of that workspace (a workspace switcher appears only when the user has more than one workspace and navigates between these pages); /app/w/[workspaceId]/new is the template picker and create flow, offered only to members whose role in /api/me is OWNER (others see the app list without a create action); /app/w/[workspaceId]/apps/[appId] is the app home. A workspace or app that the API answers with 404 shows a not-found state. The app shell shows the app name and an app switcher; navigation items come from the forms response (labels such as Tenants or Clients come from the definition, never hard-coded) and an item appears only when its screen exists (a registry of implemented screens; in the first plan only the dashboard exists), so there are no dead links. Every route redirects to /login when the session cannot be restored (D-56). | |
| D-119 | UI states and errors: every data screen implements loading (skeleton), empty (one sentence and one primary action), error, and success states, each covered by a test. Errors map the problem+json type or status to fixed friendly messages in one module (401 handled by the client, 403 shows a no-access message, 404 a not-found message, 409 and 422 show the server's fixed detail, 429 shows the Retry-After countdown, 503 and network errors show the waking-up message with a retry button), and never display raw server text that is not on the list. Field limits and labels come from the forms endpoint, never hard-coded in the frontend. Dates are ISO yyyy-MM-dd strings parsed manually (never new Date on a date-only string); money is integer cents formatted with Intl.NumberFormat for the app currency and never stored as a float. | |
| D-120 | Template picker and create app: GET /api/templates lists the two templates; the frontend owns a small table of friendly descriptions keyed by template key (Rental Property Manager: track rent, late fees and tenants; Client Document Tracker: collect and track documents from clients); the create form asks for a name (1 to 100 characters, no control characters or angle brackets, same limits as the backend) and a time zone chosen from Intl.supportedValuesOf('timeZone') with the browser zone preselected; the call is POST /api/workspaces/{id}/apps; success goes to the app home; 409 limit_exceeded explains the app limit in plain words; creation is not retried automatically (D-56). | |
| D-121 | App home is the dashboard: GET .../dashboard renders every widget generically by type: count widgets show the number, sum widgets show formatted money, list widgets show their rows with the total count and no links yet (the screens they would open do not exist), completion widgets show a percentage per party; an UNAVAILABLE widget shows a neutral note with its reason in plain words; a month selector limits the choice to 24 months before and after the current month and shows the month the server returned; generatedAt is shown as "updated"; a dashboard_timeout 503 shows a retry message; all text uses the labels from the response; a widget never crashes the page (an unknown widget type renders as a neutral card). Status is never shown by colour alone (DESIGN.md). | |
| D-122 | Per-app reminder opt-in (Flyway V12): `apps.reminders_enabled boolean not null default false` gates reminder scheduling and live processing per app in addition to the global `REMINDERS_ENABLED` switch (`D-104`). `ReminderEngineService.processApp` skips non-dry-run processing when `app.remindersEnabled` is false. Owner-only endpoints `POST /api/workspaces/{wid}/apps/{aid}/reminders/enable` and `.../disable` (permission `MANAGE_APP` / `OWNER`; `STAFF` and `PORTAL_USER` 403, non-member 404, archived app 409 `app_archived`) toggle the flag and return `{remindersEnabled}`. | Per-app owner opt-in required before reminders are queued for an app. |
| D-123 | Supabase RLS lockdown (Flyway V13): enable `ROW LEVEL SECURITY` on every application table in `public` (excluding `flyway_schema_history`, which Flyway locks during migration), revoke all privileges on `public` tables/sequences/functions (including `flyway_schema_history`) from `anon` and `authenticated` (guarded when those roles do not exist locally), and set `ALTER DEFAULT PRIVILEGES IN SCHEMA public` so future tables remain closed to `anon` and `authenticated`. Backend connects as `postgres` (table owner / `BYPASSRLS`). | Blocks direct Supabase Data API access while keeping backend queries unchanged. |
| D-124 | Private-beta auth hardening (Audit PLAN-A: H1, M1, M2, M3): registration requires an invite code (`SIGNUP_INVITE_CODES`, constant-time `MessageDigest.isEqual`, generic 403) when `SIGNUP_INVITE_REQUIRED` is true (default true in prod; false in test profile), plus a global cap `MAX_USERS` (default 50) and per-IP registration limit `MAX_REGISTRATIONS_PER_IP_PER_HOUR` (default 20, 429). `server.forward-headers-strategy=native` resolves real client IPs behind Render/Vercel. `BodySizeFilter` enforces 4 KB on `/api/auth/*` and 1 MB fallback on other mutating requests. `AuthService.login` throttles by IP and `(IP, email)` before incrementing account lockout counters, returning generic 401. All error messages and `email_outbox.last_error` use fixed text or exception class names only. | Closes unauthenticated signup/email/storage DoS, large auth bodies, IP-less lockout DoS, and input/SMTP error echoing. |
| D-125 | Audit trail (Flyway V14, Audit PLAN-B: M5, L3, M6): append-only `audit_events(id uuid PK, workspace_id, app_id null, actor_user_id, action, subject_id null, created_at)` with RLS enabled (`ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY`) and a trigger blocking UPDATE, DELETE, and TRUNCATE. Sensitive mutations (`REMINDERS_ENABLED`, `REMINDERS_DISABLED`, `APP_ARCHIVED`, `DEFINITION_UPDATED`, `PARTY_ARCHIVED`, `PARTY_RESTORED`) write one `audit_events` row in the same transaction with no personal data. Default mail settings in `application.properties` and `OutboxService` use Brevo (`smtp-relay.brevo.com`, port `2525`, daily cap `250`). | Provides tamper-evident actor/time attribution for sensitive actions and aligns mail defaults with Brevo. |
| D-126 | Workspace data export and deletion (Flyway V15, Audit PLAN-D: M7): `GET /api/workspaces/{id}/export` (OWNER only; STAFF/PORTAL_USER 403, non-member 404; `Cache-Control: private, no-store`) exports workspace metadata, apps, parties, records, ledger entries, document requests, and document metadata (no `storage_key`, password hashes, or tokens). `DELETE /api/workspaces/{id}` (OWNER only) sets `SET LOCAL app.workspace_deletion = 'on'` inside one transaction (permitted only for `DELETE` in the 4 immutability trigger functions via V15), deletes all workspace rows in FK order, and deletes all non-purged document objects from `DocumentStorage` after commit. | Satisfies owner data portability and complete workspace deletion while preserving immutability during normal operation. |
| D-127 | Build-first sequencing (2026-12-16): move private beta testing, user interviews, `Gate R`, and feedback-driven rollout to the final phase (Phase 7) after all development/coding phases complete (`SIGNUP_INVITE_REQUIRED=true` and `REMINDERS_ENABLED=false` stay enforced in prod). Engineering proceeds directly through Monitoring/Portal/hardening, Third template + billing, AI interview, and Growth features before inviting beta or public users. | Founder decision to finish all product coding before opening to beta/real users. |
| D-128 | Tenant/Client Portal backend (Flyway V17): add nullable `portal_user_id uuid NULL REFERENCES users(id)` on `parties` and `portal_invites(id, workspace_id, app_id, party_id, email, token_hash, invited_by, expires_at, accepted_at, revoked_at, created_at)` with `ROW LEVEL SECURITY` enabled. Only `OWNER` (`MANAGE_APPS`) may invite or revoke portal access for a party (`POST .../parties/{pid}/portal-invite`, `DELETE .../parties/{pid}/portal-access`, `GET .../parties/{pid}/portal-status`). Invitees redeem single-use tokens at `/api/auth/portal-invite` (`GET`) and `/api/auth/portal-accept` (`POST`, covered by 4 KB `/api/auth/*` body limit and auth rate limiting, bypassing public `SIGNUP_INVITE_REQUIRED` because invites are owner-issued), creating or linking a `User`, granting `PORTAL_USER` `Membership` in the workspace, and setting `parties.portal_user_id`. Authenticated portal endpoints under `/api/portal/**` (`GET /api/portal/parties`, `GET /api/portal/parties/{partyId}/summary`, `POST /api/portal/parties/{partyId}/documents/{requestId}/upload`, `GET /api/portal/parties/{partyId}/documents/{requestId}/versions/{versionId}/download`) scope every query by `portal_user_id = :currentUserId` (`404` for any unlinked party). | Satisfies v1 tracked-person portal (README §9 & §16.3) with strict per-party tenant isolation and zero self-registration exposure. |
| D-129 | Provider-agnostic billing backend (Flyway V19): add `plan_tier` (`FREE` \| `PRO`, default `FREE`), `billing_status`, `billing_provider`, `billing_customer_id`, `billing_subscription_id`, `current_period_end` on `workspaces`, plus idempotent `billing_events` table with `ROW LEVEL SECURITY` enabled. All billing calls go through `BillingProvider` (`stub`, `stripe`, `razorpay`) selected by `BILLING_PROVIDER` (`app.billing.provider`) and configured via generic env vars (`BILLING_API_KEY`, `BILLING_API_SECRET`, `BILLING_WEBHOOK_SECRET`, `BILLING_PRO_PLAN_ID`), using `java.net.http.HttpClient` and constant-time HMAC-SHA256 webhook verification with zero vendor SDK lock-in. `FREE` allows `FREE_MAX_APPS` (default `5`) active apps; `PRO` allows `PRO_MAX_APPS` (default `25`); parties remain unlimited. Only `OWNER` (`MANAGE_APPS`) can view billing or start checkout/portal sessions under `/api/workspaces/{wid}/billing/**`; `POST /api/billing/webhook` verifies provider signatures on raw bytes. | Keeps billing logic provider-independent per AGENTS.md §5.8 so switching between Stripe, Razorpay, or another provider requires only env var changes. |
| D-130 | Provider-agnostic AI interview backend (README §10.2–10.5): all AI calls go through `AiInterviewProvider` (`stub`, `openai_compatible`, `gemini`, `anthropic`) configured via `AI_PROVIDER` (default `stub`), `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` (for any OpenAI-compatible host), and `AI_MAX_REQUESTS_PER_HOUR` (default `20`). Non-2xx provider responses (e.g., invalid key, unavailable model, quota) log `provider`, `model`, `httpStatus`, and sanitized provider error reason without ever logging `AI_API_KEY` or customer data, while HTTP responses remain fixed-text (`503`). `POST /api/workspaces/{wid}/ai/interview` (`OWNER` / `MANAGE_APPS` only, rate-limited `429`) sends only the owner's business description and interview answers (never customer/party/ledger/document rows), validates the returned JSON with `AppDefinitionValidator` (retrying once on validation error, or falling back to the closest validated template), and returns a preview without saving. `POST /api/workspaces/{wid}/apps/custom` (`OWNER` only, subject to `FREE`/`PRO` `maxActiveApps`) creates an app from the confirmed validated definition. | Keeps AI out of the runtime path, enforces strict JSON schema validation and preview-before-apply, and lets the founder swap any AI provider/model purely via env vars. |
| D-131 | Configurable `ledgerMode` and dynamic portal profile details: add optional top-level `ledgerMode` (`"charges"` \| `"payroll"` \| `"hidden"`) to `app-definition-v1.schema.json` (backward-compatible default: `"charges"` when `chargeSchedules` is non-empty, `"hidden"` otherwise) and allow `ledgerMode` updates in `TransitionValidator`. Expose resolved `ledgerMode` in `FormsResponse` and `PortalSummaryResponse`, and expose non-hidden party custom fields (`profileFields` with field labels, types, select option labels, and `record_ref` display names) in `PortalSummaryResponse`. Frontend nav, `PartyLedgerSection`, and `/portal/[partyId]` hide ledger UI when `"hidden"`, use payroll/reimbursement labels when `"payroll"`, and render the portal user's own `Your Details` card on `/portal/[partyId]`. | Prevents billing/charge UI from appearing in non-billing apps (e.g., HR/employee management) and makes the portal immediately useful across all domains. |
| D-132 | App icons (`appIcon`), Modern Indigo accent, and Dark Mode: add optional `icon` (`"building"` \| `"file-text"` \| `"graduation-cap"` \| `"users"` \| `"briefcase"` \| `"wallet"` \| `"calendar"` \| `"sparkles"` \| `"folder"` \| `"shield"`) to `app-definition-v1.schema.json`, allow `icon` edits in `TransitionValidator`, accept optional `icon` in `POST /api/workspaces/{wid}/apps` (injecting into the created definition) and `POST /api/workspaces/{wid}/apps/custom`, instruct `AiHttpSupport` to pick a fitting `icon`, and expose `appIcon` on `AppSummaryResponse`, `AppResponse`, `FormsResponse`, and `PortalPartyItem` (defaulting by `templateKey` when omitted). Also updates `docs/DESIGN.md` to adopt Modern Indigo (`#4F46E5` light / `#6366F1` dark), full Light/Dark mode (OS preference default + `localStorage` toggle), and a collapsible desktop sidebar. | Lets every app display a domain-appropriate icon in the top-left header, app list, and portal with zero DB migration, while elevating the UI to a modern Sentry/Linear-inspired light+dark system. |

### 14.2 Rules for AI assistants

1.  Never generate or execute code on behalf of end customers. Features that vary per customer must be expressed as configuration.

2.  Validate every App Definition against the schema on every write. Keep the schema versioned and documented.

3.  Add new capabilities as reusable blocks, not as template-specific code. If a template needs something, first ask whether another template could use it.

4.  Keep the backend independent of the frontend. All functionality must be available through documented REST endpoints.

5.  Scope every query by workspace and app through the shared data-access layer. Write tests that try to cross tenant boundaries.

6.  Store money as integer minor units plus a currency code. The ledger is append-only; corrections are reversing entries.

7.  Use database migrations (Flyway) for every schema change. Never change a deployed migration.

8.  Put external services (email, storage, AI, billing) behind interfaces so providers can be swapped.

9.  Keep reminders idempotent and observable. Record delivery status for every notification.

10. Never write to the local disk for anything that must survive. The host can restart at any time.

11. Enforce the daily email sending cap in code and queue the overflow. Never send directly from a request handler.

12. Keep the health endpoint lightweight, and make the scheduler touch the database at least once a day.

13. Build the permission layer first, with Owner, Staff, and Portal user roles, even though staff invitation screens are not in v1.

14. Read every external setting (email, storage, database, AI, API URLs) from environment variables. Never hard-code credentials, sender addresses, or hostnames.

15. Build a thin vertical slice first (one working path from the browser to the database and back, deployed) before building any breadth.

16. Do not add features outside the v1 scope in Section 7 without asking the founder.

17. Prefer simple, boring, well-documented solutions. The team is one person.

18. When a requirement is ambiguous, ask instead of assuming. Record the answer in the decision log.

19. Write automated tests for blocks, permissions, and ledger math first; these carry the most risk.

### 14.3 Suggested repository layout

```
followwise/
├── AGENTS.md           Rules for every AI model (roles, workflow, token rules, engineering rules)
├── README.md           This document: the living project brief and decision log
├── .env.example        Environment variable names (no values)
├── .gitignore
├── docs/
│   ├── STATUS.md       Single status log: version, phase, task log
│   ├── DESIGN.md       UI/UX design system
│   └── plans/          One plan file per task (TEMPLATE.md + PLAN-NNNN-slug.md)
├── backend/            Spring Boot service (Phase 0, step 2)
├── frontend/           Next.js web app (Phase 0, step 4)
├── schemas/            App Definition JSON schema and templates (Phase 1)
└── infra/              Deployment notes and host configuration
```
The keep-alive workflow lives in a separate small public repository, followwise-keepalive.

### 14.4 Glossary

| **Term**       | **Meaning**                                                                                     |
|----------------|-------------------------------------------------------------------------------------------------|
| Workspace      | A customer account that can contain multiple apps.                                              |
| App            | One management app (for example a rental manager) in a workspace.                               |
| App Definition | Versioned JSON configuration describing an app's blocks.                                        |
| Block          | A reusable, tested engine component (party, ledger, reminders, and so on).                      |
| Template       | A hand-written App Definition for a specific business type.                                     |
| Party          | A tracked person or organization (tenant, client, student, vendor).                             |
| Portal         | The simple view the tracked person uses to see and complete their items.                        |
| Owner          | The business user who runs an app.                                                              |
| Engine (CEM)   | The Configurable Engine for Management: the shared core that every FollowWise template runs on. |

## 15. Naming

**The product name is FollowWise (confirmed).** It reflects following up with people, which is the core job of the product. The engine behind it is called the Configurable Engine for Management (CEM) in technical discussion and is never shown to customers.

Each template is sold under a descriptive name, for example "FollowWise for Landlords" and "FollowWise for Bookkeepers" (working names). A tutor and class manager follows as the third template.

Deferred by the founder, with no blocker for the build: check that a suitable domain is available, search US trademarks for conflicts, and check social handles. A domain will be needed for landing pages and, if wanted, a branded sender address. Because email settings are configurable, buying a domain later requires no code change.

## 16. Build plan and next steps

Steps are in order. Each step ends with something that works and can be checked. There are no dates, because the founder works on this as time allows.

### 16.1 Parallel track: talk to users (no code needed)

Building alone for a long time without talking to users is the biggest risk to this project. Start this track now and keep it running during the whole build.

- Find 10 small landlords and 10 bookkeepers or small accounting practices in online communities, following each community's rules on self-promotion.

- Ask each to walk through their last painful week of chasing rent or documents. Do not pitch. Write down exact words and current tools.

- Ask who would try a free private beta. Aim for 3 to 5 people per template before building the dashboards.

- Use what you learn to correct the minimum template specifications in Section 7.3.

### 16.2 Build track

#### Phase 0: foundations (walking skeleton)

1.  Create the accounts and repository: GitHub (one repository with backend, frontend, schemas, docs, and infra folders), Render, Supabase, Vercel, and a Gmail app password. Store all secrets as environment variables.

2.  Backend skeleton: Spring Boot 4.1 with Java 21, Flyway migrations, a lightweight health endpoint, configuration from environment variables, and an OpenAPI description.

3.  Identity: users, workspaces, roles (Owner, Staff, Portal user), sign-up, login, refresh tokens, email verification, password reset, and the central permission check with tests that try to cross workspace boundaries.

4.  Frontend skeleton: Next.js with login and sign-up pages, a simple dashboard shell, and the /api forwarding to the backend.

5.  Deploy the skeleton end to end: backend on Render, database on Supabase, frontend on Vercel, and the keep-alive workflow. Check the full path from signing up in the browser to a row in the database, and confirm the Section 8.9 design works.

#### Phase 1: engine core

1.  App Definition JSON schema, validator, and versioning, with a handful of hand-written sample definitions as test fixtures.

2.  Blocks in this order: parties and records with custom fields, charge schedules and the append-only ledger, document requests and the document store (Supabase Storage behind an interface), then audit log.

3.  Reminder engine: scheduler, idempotent reminder events, the email adapter with the daily cap and queue, and delivery status. Test with a sandbox mailbox before sending to anyone real.

4.  Auto-generated forms and dashboard widgets driven by an App Definition.

#### Phase 2: the two templates

1.  Rental Property Manager as an App Definition built to the Section 7.3 specification, plus its tenant portal.

2.  Client Document Tracker as an App Definition built to the Section 7.3 specification, plus its client portal.

3.  Onboarding that gets a new owner from sign-up to a first tracked person quickly, with sample data they can delete.

4.  Landing page for each template, privacy policy, terms of service, and data export and deletion.

#### Phase 3: private beta

1.  Invite the beta users found in the parallel track, free of charge. Watch weekly active use, not sign-ups.

2.  Fix what breaks, tune reminder wording and timing, and record every request. Decide the first prices from what they say.

3.  Before charging anyone: move the frontend to Vercel Pro, move the backend to a paid always-on instance, and get a legal review of the terms and privacy policy.

### 16.3 Definition of done for v1

- A new owner can sign up, pick one of the two templates, add people, and see a correct dashboard without help.

- Reminders send on time, never twice, and never exceed the daily cap, even after a restart.

- A tracked person can sign in, see only their own items, and upload a document or see what they owe.

- Tests prove that one workspace cannot read another workspace's data, and that ledger balances are always correct.

- Daily backups exist and a restore has been tested at least once.

### 16.4 How to work with the AI coding assistant

- Give it this document at the start of every session and point to Section 14.

- Ask for one step at a time from the build track, and ask it to write tests for permissions and ledger math before the features that depend on them.

- Review every schema change and every permission rule yourself. These are the places where mistakes are expensive.

- Whenever a decision changes, update the decision log first, then the code.