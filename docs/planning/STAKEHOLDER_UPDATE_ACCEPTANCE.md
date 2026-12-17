# Stakeholder workflow enhancement - acceptance pending

17 December 2026. Continues latest verified HEAD `88c4ef5`; not Phase 7. Functional delivery for owner testing, not production readiness or final OCR/admission/immigration acceptance.

## Requirement mapping

| Stakeholder area | Reused / added implementation | Limits |
| --- | --- | --- |
| Checklist context | Existing destination, qualification, funding and versioned rule selector; new selected published programme context from the existing shortlist and live admission checks | Programme document names are mapped to registry types only on exact normalized names. Other names remain visible for manual interpretation. Incomplete catalogue/source warnings remain. No invented universal destination thresholds. |
| Lifecycle and version refresh | Existing authorized vault/detail/history/preview/replacement and OCR pipeline retained; new checklist lifecycle labels and request synchronization | Refresh reads current versions and does not enqueue duplicate OCR. Upload, clean release, OCR, student confirmation and expert review remain separate. |
| Resume and structured review | Existing structured resume fields, corrections, original preview, confidence/evidence and immutable original results reused | No new real-world OCR accuracy claim. Existing diverse real-document, Hindi and independent evaluation gates remain open. |
| Profile and eligibility | Read-only live selected-programme assessment reuses current saved profile plus confirmed-only OCR evidence through the existing engine | No automatic profile overwrite or historical result rewrite. Programme checks stay separate from immigration. Saved visa cases retain existing context-change warnings and require explicit re-evaluation; no automatic visa decision is fabricated. |
| Required-document pendency | Dashboard, checklist and support show recorded request counts and current lifecycle; reviewed rule requirements generate deduplicated requests | Preliminary recommended documents are not silently promoted to mandatory. Staff/student requests are explicit collection requests, not immigration rules. |
| Reminders | Encrypted transactional authentication mail outbox/retry transport reused, plus preference-aware in-app notices, persisted due dates and cancellation | Scheduled email is disabled locally. Enabling reminders is an operator setting, not verified inbox delivery. No real bulk or test-recipient email was sent in this batch. |
| Private upload links | 256-bit random tokens, SHA-256 hashes, bounded expiry, revocation, authenticated owner/type scope, row-lock single consumption and stable vault upload ID | Tokens exist only in the intended private URL/UI and encrypted outbox while needed. No public student details; no unauthenticated upload. Concurrent/replayed submissions cannot duplicate the scoped upload. |
| Automatic synchronization | Current clean versions/reviews determine request state; one-minute bounded reconciliation, immediate refresh after user action and obsolete pending-job cancellation | Rule-origin applicability follows the current checklist; explicit collection requests remain until fulfilled or explicitly cancelled. Fixed batches are local operational controls, not 10,000-user capacity proof. Source-specific exceptions/evidence admissibility remain manual. |
| Expiry | Current confirmed ISO expiryDate evidence can reopen expired collection requests | Unconfirmed, absent or ambiguous dates are not assumed valid; specialist review remains necessary. |
| Expert support | Accessible floating dialog, neutral WhatsApp link, callback and email options, assigned consultant contact on support page | Widget is hidden on document/editing/financial workflows where it could obstruct controls. WhatsApp account availability and actual response times are owner verification tasks. |
| Callbacks | Necessary contact/time/category/message/consent encrypted, duplicate-pending guard, paginated owner/staff queues and revision-controlled status updates | Admin or currently assigned consultant only; no marketplace/payment functionality. Callback times are requests, not bookings. |
| UG/PG/MBA/preferences | Existing discovery preferences/search/taxonomy/shortlist/comparison retained; MBA remains a subject/programme category, not an invented academic level | The 22-institution/52-programme catalogue and research backlog are unchanged. |

## Data, security and orchestration

Additive migration: `backend/scripts/migrations/20261217-stakeholder-workflow.sql`. Tables: document_requests, document_workflow_context, expert_callback_requests and stakeholder_workflow_events; auth_mail_jobs gains nullable request association/hash fields. Existing tables/records, document keys/envelopes, immutable versions, authentication identifiers and history are preserved. Callback and instruction payloads use existing AES-GCM key custody with owner/resource-bound contexts.

A request is scoped to a document type and collection condition (`clean` or `confirmed`). Current state is derived from authorized versions; a security-clean file is not called officially verified. New links supersede previous hashes; successful upload consumes the link. Stable server-created upload IDs allow recovery if the vault committed before a surrounding request response failed. Original vault validation, quota, malware quarantine and encrypted storage remain authoritative. No token can request another student/type or select a superseded file.

Rule creation is transactionally deduplicated with audit/in-app events. Automated rule/reconciliation/reminder audit events use a null system actor; explicit student/staff actions retain the authenticated actor. Request reconciliation uses deterministic row ordering without holding a user lock while waiting for a request lock; the existing vault owns its user/storage serialization. SMTP jobs recheck current request/token/expiry, consumption, recipient activity, verification/preferences and collection status before sending. External SMTP has unavoidable delivery races; queued cancellation cannot retract a message already accepted by a provider. Historical sent notifications are not fabricated or erased.

Links use `/document-upload#token`; fragments are removed from the address bar on capture and sent to authenticated POST APIs. The dedicated page is noindex/no-referrer. Tokens are not stored in localStorage or plaintext DB columns. Logged-out recipients sign in in another tab, return and refresh account status; they can reopen the original email link if they refresh the private page. Scanning/OCR are never skipped; local OCR is an explicit upload checkbox and confirmation is always separate.

## Configuration and operations

Approved support values are defaults plus documented environment configuration: SUPPORT_WHATSAPP_NUMBER=919024154995, SUPPORT_EMAIL=digiinksolutions2505@gmail.com, SUPPORT_HOURS=24/7. They are support contacts, not invented legal entity/jurisdiction details.

- `DOCUMENT_LINK_SECONDS=172800` (two days; bounded to seven days).
- `DOCUMENT_REMINDER_SECONDS=259200` (three days; minimum one day, bounded to thirty days).
- `DOCUMENT_REMINDERS_ENABLED=false` locally: state reconciliation still runs; scheduled email generation is off. Automatic rule-origin email requires completed onboarding; explicit collection requests can be sent independently. Explicit user/staff link requests can enqueue an email according to preferences.
- Existing `AUTH_EMAIL_ENABLED` controls the existing encrypted outbox delivery worker. SMTP credentials, mailbox, Google settings and DNS were not changed.

Local migration from repository root: `node --env-file=.env backend/scripts/migrate-stakeholder.cjs`. It rejects nonlocal/production targets and is idempotent. Then use existing `python scripts/acceptance-local.py restart` / `status`; local Docker is unnecessary. For scheduled real reminders, the operator must configure the documented flag and recipient preferences deliberately and complete one controlled owner inbox test before a broad rollout. No development bulk mail was sent. Synthetic request mail to example.test is discarded in acceptance mode before SMTP.

## Verification evidence

Actual evidence is synthetic/local only:

- Backend full regression: **43 suites / 439 tests passed**. Final backend build/lint passed; the **17 related workflow/email tests** were rerun after the final responsive email-template change and are included in that suite inventory, not an additional product total.
- Live local API: **29 checks / 61 requests passed**, including destination save, real published shortlist context, live conservative admission assessment, encrypted token/outbox/notes, recipient/role denial, concurrent one-use upload, malformed input, real ClamAV release plus native OCR, refresh without duplicate jobs, explicit confirmation, no automatic education import, reminder cancellation, private audit history, expiry/reissue/revocation and encrypted callback lifecycle/assignment denial. [Evidence](../testing/results/stakeholder-http.json).
- Real PostgreSQL automatic rule-input fixture: **10 checks passed**, including deduplicated required request/audit/in-app creation and no-longer-applicable cancellation; no global university/visa rule was fabricated or published. [Evidence](../testing/results/stakeholder-rule-sync.json).
- Existing isolated PostgreSQL regressions: **55 auth/security**, **43 vault/encrypted-filesystem**, **28 bounded profile** checks passed. Vault transport fixtures are not new malware-accuracy evidence. The live upload above separately used actual local ClamAV.
- Existing local OCR/parser/layout/inspection regression: **59 Python tests passed**, one existing Pydantic deprecation warning. No new real-document accuracy percentage is claimed.
- Frontend production build/TypeScript, lint and **74 form/navigation checks passed**. Scoped support browser workflow: **12 checks**, desktop/tablet/mobile containment, keyboard dialog focus, approved neutral contact URLs, unchecked contact consent, callback receipt, private link capture/upload and staff workspace passed; zero page errors and scoped axe zero violations/zero incomplete. [Evidence](../testing/results/stakeholder-browser.json). This is not a full accessibility certification.
- Responsive synthetic email rendering: **6 checks** at 320/390/768px passed, no SMTP or external network calls. Approved logo was served from local bytes in the test. [Evidence](../testing/results/stakeholder-email-browser.json). Mobile email, floating support dialog and support forms were visually inspected locally; screenshots remain ignored/private.
- Final native health: application 3000/4000, OCR 8000/8001/8002, PostgreSQL SELECT 1 and live ClamAV PONG healthy. Paid external generation remained disabled. No real bulk email, owner-document processing or WhatsApp conversation was performed.

Initial test setup exposed obsolete pre-rebrand email-subject expectations in the isolated auth smoke, missing native Python dependency paths in an ad-hoc invocation, a POST status-code assertion and overly exact implicit-select label / Next route-announcer assertions. These were corrected without changing auth throttles or security gates. Existing login limits were respected by pacing synthetic requests. Only final passing runs are reported above.

Broad production query-plan/storage/load/legal/provider/credential-rotation gates remain open. Fixed local batches, passing mocks and synthetic rendering do not establish production capacity, inbox receipt, issuer authenticity or final owner acceptance.

## Owner review workflow

1. Open `/support` or `/checklist`, select an existing shortlisted programme if desired, and inspect current requirement checks. Missing catalogue facts remain unknown/manual.
2. Create an appropriate document collection request. Use its private upload link or, when email is enabled by your own preference, the queued email link. Do not forward private links.
3. Upload an authorized file; optionally request local OCR. Open latest document status, wait for clean scanning, inspect original/evidence/candidates and explicitly confirm corrections. No values are automatically imported into profile records.
4. Refresh requests/checklist/dashboard. A clean-only request resolves on clean release; a confirmed request waits for confirmation. Reject/scan failure/deletion/confirmed expiry can reopen pending collection. Re-run visa preparation explicitly when relevant inputs change.
5. Use Talk to Expert, verify the approved WhatsApp/email destination and submit a consented callback. Staff open `/support` and the assigned student reference; unauthorized users must not see it.
6. Complete a single controlled real inbox test and owner visual/keyboard review before scheduled real reminders are enabled. This report does not claim delivery receipt or live WhatsApp conversation.

All deferred Phase 4 OCR, Phase 5 catalogue, Phase 6 immigration/FX/professional review and previous security/legal/infrastructure/shared-storage/load/production gates are retained. Paid external generation remains disabled. Phase 7 has not started.
