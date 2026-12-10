# Consultant assignment and in-app notifications

Implemented 10 December 2026. Staff workspace `/consultants`, linked from document reviews and staff dashboard. Inbox `/notifications` is linked in the shared header with an unread count refreshed on focus/every minute. Student dashboard shows the current active assigned consultant via owner-only GET `/api/v1/my-consultant`.

## Assignment and access scope

- Administrator-only searchable paginated directory of active students/consultants. Admin assigns, reassigns or unassigns one consultant per student, with reason and expected assignment revision. Student assignments cover all that student's submitted document reviews and university application records. No separate application-level assignment is implemented.
- Student-row lock serializes initial assignment; assignment row/revision protects changes. Assignment audit events store prior/new consultant UUIDs, admin UUID, timestamp and reason. History is admin-only and paginated 30/page.
- Consultants see their currently assigned active students, submitted-document queue/details/original files/history, application records and up to 100 open application checklist items. Admins retain oversight; self-review remains blocked.
- Consultant application edits reuse the existing status, offer, communication and task validation. They record the actual staff actor, not the student's UUID. Student owner APIs retain their existing owner checks. Staff access goes through separate `/consultants/applications/:id/...` endpoints.
- Document decisions and consultant application mutations hold a shared assignment-row lock within the business transaction. Reassignment/unassignment takes an exclusive assignment lock, so already executing mutations and reassignment serialize. New requests after reassignment cannot access the old assignment. Previously downloaded files or previously displayed data cannot be recalled.
- There is no broad fallback for unassigned consultants. Existing local reviewer accounts must be assigned students before those reviews appear. Consultant role/active status is reloaded by existing JWT strategy on every request. Inactive/nonstudent targets are excluded from consultant workspace access.

## In-app delivery

- Assignment changes alert the student, newly assigned consultant and previous consultant using generic text.
- New application records and student application updates alert the assigned consultant. Consultant/admin application updates alert the student.
- Student review submissions alert the assigned consultant. Review decisions alert the student.
- A background scan runs at startup/every 60 seconds while the backend is running. It checks pending application item dates and recorded offer acceptance deadlines from today through the next three UTC calendar dates. Closed applications and completed tasks are excluded. Past overdue dates are displayed in application screens but are not backfilled as approaching-deadline alerts.
- Deadline queries use cursor batches; per-user/event keys and unique database constraints deduplicate repeated scans/multi-instance inserts. The scanner is best effort, requires a running backend and retries failures on the next interval. It does not guarantee delivery while servers are offline.
- Notification generation honors active-account status and the saved `notificationPreferences.inApp` setting. Disabled preferences suppress new notifications; existing inbox records remain. Historical events are not backfilled, except still-current approaching deadlines when scanning resumes.
- Read/unread, mark-one/read-all and 20-item pagination are owner-only; responses are no-store. Inbox text omits document content, student names and communication bodies. Generic links still require current backend permissions. Mark-read is idempotent and preserves the original read timestamp.
- No notification emails, SMS, WhatsApp messages or external university communications are sent. Existing authentication email service remains separate. Email notification provider configuration, opt-in delivery, durable queue/retries and delivery/failure tracking remain outstanding; no fake sent/delivered statuses are exposed.

## Deployment

Apply `backend/scripts/migrations/20261210-consultants-notifications.sql` after application-tracking migration before production deployment (schema synchronization disabled). New tables: student_consultant_assignments, consultant_assignment_events, in_app_notifications. Student ownership cascades on account deletion; deleting a consultant still referenced by an assignment is restricted until unassigned. Follow normal database backup/rollout procedures.

Local development admin provisioning is already available through `backend/scripts/create-local-rule-admin.cjs` with shell-supplied LOCAL_RULE_ADMIN_EMAIL/PASSWORD; it never promotes an existing account or supplies a committed admin password. Sign in as admin and open `/consultants` to assign students. No automatic consultant assignments are seeded.

## Validation and remaining work

78 backend tests across 10 suites passed; backend build and frontend build passed. New/changed UI targeted ESLint passed. Backend lint retains the pre-existing checklist unused-variable warning.

Local-only `node --env-file=.env scripts/smoke-consultants-notifications.cjs` from backend passed 178 HTTP/database checks, including earlier module regression checks. Cases cover unauthorized assignment, stale assignment revisions, student directory restriction, current consultant visibility, assignment-scoped student/application/document/file access, reassignment/unassignment revocation, actual staff audit actors, student inbox ownership, idempotent read, preference opt-out and two repeat deadline scans producing exactly two distinct alerts. Disposable users, fictional programme rules and synthetic private document file are cleaned up in finally. No real documents or external email services are used. Do not run the harness against production; auth throttling may require one minute between repeated runs.

Desktop/mobile visual verification remains pending (browser access host was unavailable in the previous session). MFA, production security/operational checks, email delivery integration and real-document OCR benchmark remain outstanding. Client verified programme data and authorized OCR samples are still needed. Append-only histories are enforced by application routes, not a tamper-proof database ledger.
