# Consultant document review - 9 December 2026

## Implemented

- `/reviews` workspace for authenticated consultants/admins. Server guards enforce current database role on every request; frontend visibility is convenience only. Public signup/settings cannot assign roles. Reviewers cannot review their own documents or access unsubmitted student drafts.
- Pending/accepted/correction-required/unreadable queue, pagination (20 per page), deterministic ordering and a production SQL index. Queue returns limited student identity; credentials and private storage keys are excluded.
- Private original preview/download, original OCR text, field-by-field comparison with student-confirmed values, automated findings and review history.
- Decisions require a bounded 10-2000 character reason visible to the student. Acceptance means document-preparation review, not issuer validation, authenticity certification, admission or visa approval. Accepted documents retain `authenticityVerified=false`.
- Student document cards and dashboard show outcomes, reviewer feedback, pending/accepted/action-needed counts and next actions. Correction-required details can be edited and resubmitted; unreadable files require a new scan. Pending and accepted details cannot be silently edited or reprocessed.
- Database row locks and integer review revisions serialize submissions, OCR attempt transitions, reviewer decisions and deletion. The decision endpoint requires the revision the reviewer actually saw. Stale/conflicting/repeated decisions return 409; decisions and their audit events commit together.
- Separate application-append-only audit table stores reviewer identity, timestamp, reason, document hash, submitted field snapshots and revision. OCR retries no longer overwrite review history. No audit edit/delete endpoint exists. Decisions cannot be overwritten; correction/resubmission creates new events.
- Document removal soft-deletes the record and removes its stored file; API queries exclude removed records. Audit/history metadata remains in PostgreSQL. Account deletion cascades owner records/events under the existing account lifecycle. This is not a tamper-proof database ledger, and removed-document audit search/export is not exposed in the reviewer UI yet.
- OCR processing claims are persisted with an attempt UUID, start time and revision. A live attempt blocks overlapping mutations across backend instances; attempts older than 3 minutes can be retried. Late worker responses cannot overwrite a newer attempt. Processing still runs synchronously with a 120-second timeout; a durable background queue remains future work.

## Setup and migration

Production with synchronize disabled must apply `backend/scripts/migrations/20261209-consultant-review.sql` before deploying the application. It adds the consultant role, document revision/soft-delete columns, audit table and queue index, and quarantines known historical demonstration success reports. Apply using the normal backup/release process; no production deployment was performed.

Local PostgreSQL development synchronization creates entity changes. The checked-in SQL migration also supplies the expression index which synchronization deliberately does not manage.

Provision consultants administratively. Public signup always remains a student account. For a separate local-only test account, set `LOCAL_REVIEWER_EMAIL` and `LOCAL_REVIEWER_PASSWORD` (12+ characters) in the shell, then run `node --env-file=.env scripts/create-local-reviewer.cjs` from backend. It is restricted to development and a loopback database, and never modifies an existing account. Do not copy demo credentials or this provisioning approach into production.

## Verification

`backend/scripts/smoke-document-reviews.cjs` creates two disposable students, two consultants and an admin; it uses synthetic extracted fields to isolate review logic from OCR accuracy. It exercises the real Nest API, PostgreSQL transactions/row locks and JWT authorization. It covers unauthorized/student access, self-review, draft privacy, private original download, validation, stale revisions, concurrent reviewers (exactly one decision commits), correction/resubmission snapshots, accepted/unreadable outcomes, dashboard counts, immediate role removal, and audit retention after document removal. It cleans up its test accounts and files. Run from backend: `node --env-file=.env scripts/smoke-document-reviews.cjs`.

OCR image/PDF tests remain separate in `ai-service/tests/test_document_ocr.py`; the review fixtures are not an accuracy benchmark. Guard unit tests and existing auth/profile/document regression suites are also retained.

Browser automation host was unavailable during this implementation. Interactive visual testing and real-browser PDF-preview acceptance are pending; the UI includes a download fallback.

## Remaining before production

- Named consultant assignment, organization/country scopes and least-privilege staffing policy. Currently all provisioned consultants/admins can review all submitted documents except their own.
- Reviewer MFA, production consultant provisioning/deprovisioning UI, account lifecycle and formal retention/privacy policy.
- Notification delivery, review SLA/escalation, explicit reopening/amendment workflow, archived audit search/export and stronger audit storage controls.
- Durable background processing, antivirus/sanitization, scalable private storage and orphan-file reconciliation. A failed file unlink is logged; soft-deleted records remain inaccessible.
- Real-document OCR accuracy benchmarks and verified country/university eligibility rules. This module does not implement visa eligibility or approval prediction.

Final validation for this implementation: frontend/backend production builds passed; 31 automated tests across six suites passed; 54 consultant-review API/security/concurrency checks, 26 existing profile/settings PostgreSQL/API checks and 16 real upload/OCR/confirmation checks passed. Targeted frontend ESLint/TypeScript and backend lint passed. Local migration was applied successfully. Back-to-back smoke suites must respect the existing login limit of five per minute; wait for cooldown rather than disabling the guard.
