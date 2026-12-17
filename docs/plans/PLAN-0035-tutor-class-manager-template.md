# PLAN-0035: Tutor / Class Manager template (Phase 4)

Status: DONE 
Phase / step: Phase 4, step 4a (Third template: Tutor / Class Manager)
Author: Orchestrator   Executor: Gemini 4 Hydrogen
Branch: plan-0035 (created by the founder; AI models run no git)

## Goal
Add the third launch-ready vertical template, `tutor-class-manager`, purely as a validated JSON App Definition (`AGENTS.md` §1 & §5.3 — zero template-specific backend code), register its friendly description in the frontend template picker, and prove end-to-end app creation, `/forms`, and `/dashboard` work for it.

## Out of scope
- Any template-specific Java/TypeScript business logic.
- Billing / Stripe / subscription plans (deferred to `PLAN-0036`).

## Inputs
- `AGENTS.md` (§1, §5.3), `docs/STATUS.md`
- `backend/src/main/resources/appdefinition/templates/{rental-property-manager.json,client-document-tracker.json}`
- `backend/src/main/java/com/followwise/appdef/TemplateRegistry.java`
- `backend/src/test/java/com/followwise/appdef/TemplateRegistryTest.java`
- `backend/src/test/java/com/followwise/app/AppApiTest.java`
- `frontend/src/app/app/w/[workspaceId]/new/page.tsx` (and `AppNew.test.tsx`), `frontend/src/app/page.tsx`

## Files to create or change
| Path | Action | Purpose |
|---|---|---|
| `backend/src/main/resources/appdefinition/templates/tutor-class-manager.json` | create | Validated App Definition (`student` partyType, `class_group` recordType, `monthly_tuition` chargeSchedule, `enrollment_docs` checklist, reminderRules, widgets) |
| `backend/src/test/java/com/followwise/appdef/TemplateRegistryTest.java` | update | Assert `tutor-class-manager` loads and validates cleanly |
| `backend/src/test/java/com/followwise/app/AppApiTest.java` | update | Update `/api/templates` count/list assertions and test creating an app from `tutor-class-manager` (`tutorClassManagerTemplateCreatesValidAppWithFormsAndDashboard`) |
| `frontend/src/app/app/w/[workspaceId]/new/page.tsx` | update | Add friendly description for `tutor-class-manager` in template picker |
| `frontend/src/app/page.tsx` | update | Mention `Tutor / Class Manager` alongside the other templates on the landing page |
| `frontend/src/app/app/__tests__/AppNew.test.tsx` | update | Assert `tutor-class-manager` renders its friendly description (`rendersTutorClassManagerDescriptionInTemplatePicker`) |
| `docs/STATUS.md` | update | Set `Current phase: Phase 4: Third template + billing`, add `PLAN-0035` log line, set `Next task: PLAN-0036: Billing & subscription plans` |

## Steps

### Slice 0: `tutor-class-manager.json` + Backend tests
1. Create `backend/src/main/resources/appdefinition/templates/tutor-class-manager.json`:
   - `schemaVersion: 1`, `template: "tutor-class-manager"`, `name: "Tutor / Class Manager"`, `currency: "USD"`, `timezone: "America/New_York"`.
   - `partyTypes`: `student` (`name`, `email`, `phone`, `guardian_name`, `monthly_tuition` (`money`), `due_day` (`integer`), `enrollment_start` (`date`), `class_group` (`record_ref` -> `class_group`)).
   - `recordTypes`: `class_group` (`title`, `schedule`, `default_tuition` (`money`), `status` (`select`: `active`, `paused`)).
   - `chargeSchedules`: `monthly_tuition` (`kind: "recurring"`, `partyType: "student"`, `amountSource: "field"`, `amountField: "monthly_tuition"`, `dueDaySource: "field"`, `dueDayField: "due_day"`, `enabled: true`).
   - `checklists`: `enrollment_docs` (`partyType: "student"`, items: `waiver` "Signed Enrollment Waiver" `required: true`, `emergency_contact` "Emergency Contact Form" `required: false`).
   - `reminderRules`: `tuition_reminder_before_3` (`charge.due`, `-3`, `party`), `tuition_reminder_due` (`charge.due`, `0`, `party`), `tuition_reminder_late_3` (`charge.due`, `3`, `party`), `tuition_overdue_owner_7` (`charge.overdue`, `7`, `owner`).
   - `widgets`: `sum_expected_period`, `sum_collected_period`, `count_overdue_charges`, `list_overdue_parties`, `completion_pct_by_party` (all `partyType: "student"`).
2. Update `TemplateRegistryTest.java` (`tutorClassManagerTemplateLoadsAndValidates`) and `AppApiTest.java` (update `/api/templates` index/size assertions and add `tutorClassManagerTemplateCreatesValidAppWithFormsAndDashboard`).
3. Run `cd backend; mvn test "-Dtest=TemplateRegistryTest,AppApiTest,AppDefinitionValidatorTest"`.
`SLICE 0 DONE — feat(templates): add tutor-class-manager App Definition and tests`

### Slice 1: Frontend template picker + landing + docs
1. Add `"tutor-class-manager": "Tutor / Class Manager: track students, class groups, monthly tuition, and enrollment documents"` to the template description map in `frontend/src/app/app/w/[workspaceId]/new/page.tsx`.
2. Add `Tutor / Class Manager` card/mention on `frontend/src/app/page.tsx` (without breaking existing `LandingLegal.test.tsx` assertions).
3. Add `rendersTutorClassManagerDescriptionInTemplatePicker` in `frontend/src/app/app/__tests__/AppNew.test.tsx`.
4. Update `docs/STATUS.md` (`Current phase: Phase 4: Third template + billing`, `Phase 4` row `IN PROGRESS`, `PLAN-0035` log line, `Next task: PLAN-0036: Billing & subscription plans`) and fill the Execution report below.
5. Run `bash scripts/verify.sh --names "tutorClassManagerTemplateLoadsAndValidates tutorClassManagerTemplateCreatesValidAppWithFormsAndDashboard rendersTutorClassManagerDescriptionInTemplatePicker"`.
`SLICE 1 DONE — feat(templates,docs): wire tutor-class-manager in frontend picker and update STATUS`

## Checks (how to prove it works)
- `bash scripts/verify.sh --names "tutorClassManagerTemplateLoadsAndValidates tutorClassManagerTemplateCreatesValidAppWithFormsAndDashboard rendersTutorClassManagerDescriptionInTemplatePicker"` -> exits 0 (`RESULT: ALL CHECKS PASSED`), all 3 test names `FOUND`.

## Acceptance criteria
- [x] `TemplateRegistry` loads and validates `tutor-class-manager.json` with zero template-specific backend code.
- [x] Creating an app with `tutor-class-manager` exposes `/forms` and `/dashboard` cleanly.
- [x] Frontend template picker shows the friendly description for `tutor-class-manager`.

## Risks and assumptions
- Existing tests in `AppApiTest.java` may assert exact template list length/order (`GET /api/templates` sorts alphabetically: `client-document-tracker`, `rental-property-manager`, `tutor-class-manager`); update those assertions cleanly.

## Decisions needed (planner fills; leave empty if none)
(none)

## STATUS.md update (executor does this)
- Set `Current phase: Phase 4: Third template + billing`, `Phase 4` row `IN PROGRESS`, add `PLAN-0035` task log line, set `Next task: PLAN-0036: Billing & subscription plans`.

---
## Execution report (executor fills)
- What was done:
  - **Slice 0:** Created `backend/src/main/resources/appdefinition/templates/tutor-class-manager.json` (`student` partyType, `class_group` recordType, `monthly_tuition` chargeSchedule, `enrollment_docs` documentChecklists, `reminderRules`, and 5 `widgets`) with zero template-specific backend Java code. Updated `TemplateRegistryTest.java` (`tutorClassManagerTemplateLoadsAndValidates`) and `AppApiTest.java` (`/api/templates` list size `3` + `tutorClassManagerTemplateCreatesValidAppWithFormsAndDashboard`).
  - **Slice 1:** Added `"tutor-class-manager"` description to `TEMPLATE_DESCRIPTIONS` in `frontend/src/app/app/w/[workspaceId]/new/page.tsx`, added the `Tutor / Class Manager` card to `frontend/src/app/page.tsx`, added `rendersTutorClassManagerDescriptionInTemplatePicker` in `frontend/src/app/app/__tests__/AppNew.test.tsx`, and updated `docs/STATUS.md` (Phase 4 `IN PROGRESS`, `PLAN-0035` task log line, `Next task: PLAN-0036: Billing & subscription plans`).
- Files changed (grouped by slice):
  - **Slice 0:**
    - `backend/src/main/resources/appdefinition/templates/tutor-class-manager.json`
    - `backend/src/test/java/com/followwise/appdef/TemplateRegistryTest.java`
    - `backend/src/test/java/com/followwise/app/AppApiTest.java`
  - **Slice 1:**
    - `frontend/src/app/app/w/[workspaceId]/new/page.tsx`
    - `frontend/src/app/page.tsx`
    - `frontend/src/app/app/__tests__/AppNew.test.tsx`
    - `docs/STATUS.md`
    - `docs/plans/PLAN-0035-tutor-class-manager-template.md`
- Commands run and results (no git commands):
  - `cd backend; mvn test "-Dtest=TemplateRegistryTest,AppApiTest,AppDefinitionValidatorTest"` -> exited 0 (`Tests run: 60, Failures: 0, Errors: 0, Skipped: 0`).
  - `bash scripts/verify.sh --names "tutorClassManagerTemplateLoadsAndValidates tutorClassManagerTemplateCreatesValidAppWithFormsAndDashboard rendersTutorClassManagerDescriptionInTemplatePicker"` -> exited 0:
    - `== static checks ==`: all `PASS` (`branch: plan-0035`)
    - `== required test names ==`: all 3 `FOUND` (`tutorClassManagerTemplateLoadsAndValidates`, `tutorClassManagerTemplateCreatesValidAppWithFormsAndDashboard`, `rendersTutorClassManagerDescriptionInTemplatePicker`)
    - `== backend tests ==`: `[INFO] Tests run: 436, Failures: 0, Errors: 0, Skipped: 0`, `PASS backend suite green`
    - `== frontend ==`: `PASS lint`, `PASS typecheck`, `Tests 137 passed (137)`, `PASS frontend tests`, `PASS build`, `PASS api:types leaves schema.ts unchanged`
    - `RESULT: ALL CHECKS PASSED`
- Deviations from the plan: `tutor-class-manager.json` uses `"documentChecklists"` (the schema property name enforced by `AppDefinitionValidator`) rather than `"checklists"`.
- Follow-ups or new risks: None.
