# University applications and offer tracking

Implemented 10 December 2026. Student route `/applications`, linked from dashboard; `/universities` saved shortlist entries expose **Create application record**. This is manual university application tracking, separate from the legacy `visa_applications` preparation entity and from any visa decision.

## Workflow

- Create one record per owned programme/intake scope from a saved programme with current published verified rules. Concurrent create requests are idempotent. Maximum 50 scopes per account; original programme/rule version is snapshotted. Shortlist removal or later rule publication does not change the application snapshot.
- Preparing → submission recorded → additional documents required → resubmission recorded, offer recorded, rejection recorded or withdrawal recorded. Offers are recorded through their own form, only after a submission has been recorded. Rejected and withdrawn records are closed; they cannot resume or accept task/offer edits. Offer-received records can be withdrawn or have the offer details updated. The API does not support actual offer acceptance, university withdrawal, payment, or visa approval.
- Add up to 100 checklist/deadline items per application, dates optional for checklist and mandatory for deadline. Complete/reopen with a reason. Past outstanding dates are shown overdue. Automatic reminders are not connected.
- Log existing email/phone/portal/other communication, direction, occurrence date, subject, body and reason. Future-dated communication is rejected. Late historical notes can still be appended to a closed record. No email/portal messages are sent or synced.
- Record conditional/unconditional offers, reference, conditions, notes and optional acceptance deadline. Conditional offers need nonblank conditions; unconditional offers cannot retain outstanding conditions. Offers and dates are manually entered and do not certify authenticity. No offer attachments are uploaded by this module.

## Ownership, history and concurrency

All endpoints require authentication and scope records to the current account. No request may assign an owner. Consultants/admins do not receive global student application access; an assigned-consultant workflow remains future work.

Every accepted change increments an integer revision under a row lock and writes an event in the same transaction. Stale writes return 409; refresh details before retrying. Creation is revision 1. Invalid actions do not generate audit events. Events include actor account UUID, timestamp, reason, type and relevant payload; updated offers preserve previous details in the event. History is paginated 30 records/page by descending revision. There are no event edit/delete API routes. This is application-level append-only history, not a database-tamper-proof ledger. Account deletion cascades owned data under existing database behavior.

## API

- GET/POST `/api/v1/programme-applications` (POST `{shortlistId}`)
- GET `/:id` and `/:id/events?page=1`
- PATCH `/:id/status` (`status`, `revision`, `reason`)
- POST `/:id/tasks` (`kind`, `title`, optional `dueDate`, `revision`, `reason`)
- PATCH `/:id/tasks/:taskId` (`completed`, `revision`, `reason`)
- POST `/:id/communications` (`channel`, `direction`, `occurredOn`, `subject`, `body`, `revision`, `reason`)
- POST `/:id/offer` (`type`, `conditions`, optional `acceptanceDeadline`, `reference`, `notes`, `revision`, `reason`)

All route suffixes above are relative to `/api/v1/programme-applications`. Responses are no-store. Date inputs use strict YYYY-MM-DD dates. No external submission side effects occur.

## Deployment and checks

Apply `backend/scripts/migrations/20261210-programme-applications.sql` after eligibility and shortlisting migrations, before production deployment with schema synchronization disabled. Additive/idempotent migration; follow normal backup and deployment procedures. Local development database was updated.

Validation: 72 backend tests across 9 suites passed. `node --env-file=.env scripts/smoke-programme-applications.cjs` from backend passed 118 local API/database checks, including previous eligibility/shortlisting checks. Application-specific cases cover ownership, concurrent duplicate creation, rejected transitions, task completion, future communication, row-locked concurrent status updates, stale revision conflicts, conditional/unconditional offer validation, closed records and immutable programme snapshots. Disposable users and fictional rules are cleaned up in finally; run only against the loopback development database. Auth throttling remains enabled; wait one minute between repeated integration runs if necessary.

Backend build passed; frontend build and targeted lint are checked separately. Backend lint retains one pre-existing checklist unused-variable warning. Visual desktop/mobile verification remains pending; no claim of production readiness is made. Actual university submission integrations, email sync/sending, document attachment linking, notifications, consultant assignment/MFA and authorized real-document OCR benchmark remain separate outstanding work. Client verified programme data is still required to populate the catalogue.
