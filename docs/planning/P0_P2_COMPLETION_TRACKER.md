# P0–P2 completion tracker

Checkpoint: 10 December 2026. This is an implementation and acceptance tracker, not a claim that the commercial launch gates have passed. Countries: Canada, Australia, Germany. The user deferred final commercial quotas on this date; no quota values have been invented. Authenticator MFA remains excluded at the user's request.

## Demo refinement: 14 December 2026

See [DEMO_REFINEMENT_20261214.md](DEMO_REFINEMENT_20261214.md): complete role-aware navigation, separate student/staff dashboard, mobile full menu, shared visual treatment, document steps, clear empty/error states, confirmation dialogs and corrected signup country scope. Backend: 164 unit tests; frontend: full lint/types/build and 47 form/navigation checks pass. Existing interview/financial HTTP checks pass. Dedicated browser preview failed at tool initialization, so visual and keyboard/device acceptance is explicitly still open.

## AI interview follow-up: 11 December 2026

Initial interview studio implemented at `/interviews`; see [AI_MOCK_INTERVIEW.md](AI_MOCK_INTERVIEW.md). Persistent practice/AI session flow, consent-gated provider adapter, evidence-linked rubric feedback, bounded follow-ups, private transcript/history, browser voice controls and generic completion notifications are implemented. Live AI remains configuration/quality-validation pending. This does not complete SOP/LOR or post-arrival support, and does not close the earlier P0–P2 operational gates.

## Latest follow-up: document controls and quotas

The follow-up implementation is documented in [DOCUMENT_CONTROLS_AND_QUOTAS.md](DOCUMENT_CONTROLS_AND_QUOTAS.md). It adds evidence-linked TD3 MRZ/calendar/marks/bank-arithmetic checks, structural file inspection, AES-GCM encrypted binary storage, a ClamD scan adapter that fails closed in production, access events, retryable deleted-file cleanup, administrator policy publishing, purchase-version-pinned entitlements and concurrent usage reservations/releases. Actual company quota values remain undecided and unseeded. Production/live checkout is gated on approved policies. Development records usage without enforcing commercial limits unless explicitly configured.

110 backend unit tests, thirteen Python tests, nineteen isolated quota/recovery checks, forty-two isolated email/payment checks and updated encrypted document/HTTP security flows pass. This supersedes the older "usage enforcement not implemented" description below for the document metrics implemented here; provider pricing/cost accounting, academic session quotas and add-on/refund fulfillment are still separate work.

On 10 December the user explicitly deferred further visual verification. It remains unverified; do not claim desktop/mobile acceptance. Representative real-document OCR samples, actual Razorpay test credentials/public webhook, actual malware scanner deployment/signature checks, verified country-specific rules and production key/volume/database backup/restore configuration are still outstanding. Local key configuration and protocol/fake-provider tests do not close these operational gates.

## Official-country funding follow-up

See [COUNTRY_RULES_RESEARCH.md](COUNTRY_RULES_RESEARCH.md). Reviewed Canada/Australia/Germany bundles now power a separate native-currency financial comparison, dated/versioned owner-scoped snapshots and checklist guidance. 141 backend unit tests and 31 new HTTP/storage checks pass. This supersedes blanket statements below that all country funding rules are pending: the explicitly documented routes are implemented; individual exceptions, document-evidence acceptance, university admission data and dated FX remain separate. Source freshness is gated after 31 December 2026. Visual verification remains deferred.

## Added in this checkpoint

- Financial readiness at `/financial`, linked from dashboard: explicit cost period labels, one currency per assessment, integer minor-unit calculations, separate confirmed/unconfirmed funding, unique funding source references, transfer reconciliation acknowledgment, shortfall/surplus, incomplete-input states and owner-scoped immutable snapshots. This is user-input budget arithmetic. Country thresholds, proof-of-funds acceptance and FX are not automatically verified.
- Private document preparation reports: owner-only download at `/documents/:id/report`; escaped self-contained HTML, printable to PDF, containing OCR output, corrections, findings, latest consultant decision and revision history. No scripts, external resources or storage keys. It is not an authenticity certificate. Export holds a shared document row lock while taking the history snapshot.
- Durable extraction queue: `/documents/:id/extract` submits idempotently while a job is active; `/documents/extraction-jobs` returns owner-scoped job history. UI polls every five seconds. PostgreSQL claims serialize workers across replicas, a four-minute lease recovers abandoned jobs, failures retry with backoff for at most three attempts, and result writes require the current lease token. An account/document state change cancels the job. No OCR content is copied into the job table. The underlying document processing token protects against superseded results. The old synchronous `/verify` endpoint is development-only; production returns 410.
- Removed stale hardcoded visa/funding requirements from the checklist. It now clearly exposes suggested preparation items and `rules_pending`; no static GIC amounts, blanket PAL claim, country validity period or invented issuer timing is presented as verified. Removed private storage keys from checklist responses. Loan evidence now uses the same supported `loan_letter` category as document upload.
- Business email and initial Razorpay implementation documented separately in `Email_Razorpay_Initial_Integration.md`. Live-key checkout additionally requires explicit `LIVE_SALES_ENABLED=true` and a published `COMMERCIAL_POLICY_VERSION`; development test checkout remains available when all test credentials are configured. These flags are an operator gate, not a substitute for implementing usage credits or refunds.

## Verification evidence

- Backend production build passes; 96 unit tests across 13 suites pass; backend lint passes.
- Frontend production build passes; targeted lint for changed dashboard, documents, checklist and financial screens passes. Full frontend lint still has pre-existing auth/resolver issues documented in the earlier checkpoint.
- 28 local HTTP/PostgreSQL financial/report checks pass, including invalid amounts, country scope, duplicate funds, forged owner IDs, unauthenticated access, cross-owner isolation, escaped report content and download headers. Disposable accounts/files removed.
- 14 isolated-schema extraction queue checks pass: cross-worker claims, duplicate enqueue, foreign ownership, lease recovery, retry limit, cancellation, accepted-document protection and safe history. Fake extractor only.
- 31 actual local synthetic-document checks pass using the durable queue and real local OCR: upload, duplicate click, extraction, student corrections, scoped consultant correction/resubmission/acceptance, audit history, dashboard feedback and file isolation. Synthetic results do not establish real-student accuracy.
- 37 isolated email/Razorpay checks pass using fake provider responses and local capture only. Existing 178 consultant/notification checks passed in the preceding checkpoint.
- New visual checks were not completed: the prior dedicated guest test window is closed and the browser connection host remains unavailable. Existing desktop/mobile observations are described in the email/Razorpay checkpoint; do not extrapolate them to the new screens.

## Gates still open

| Phase | Remaining work / dependency |
|---|---|
| P0 | Company-approved document/page/retry/review quotas, session allocations, service/refund terms, acceptance criteria and operational ownership. User explicitly deferred quota decisions. |
| P1 | Real Razorpay test-mode capture and public HTTPS webhook round trip; email inbox receipt verification; complete populated desktop/mobile journey; production file scanning, storage encryption/access audit/backup configuration; published entitlements and fulfillment policies. |
| P2 | Authorized representative real-document holdout benchmark; measured extraction accuracy/provider decision; evidence-linked advanced country-specific checks (including passport MRZ/bank arithmetic/coverage); verified financial rules and dated FX; end-to-end immutable usage/cost ledger and concurrent quota enforcement; report presentation validation and production load/recovery acceptance. |

No phase is marked complete while its exit gate is open. The financial arithmetic and document report additions do not close missing verification evidence, official rules, antivirus/storage controls or entitlement enforcement. These are explicit remaining engineering tasks, not just missing API keys.

## Migration / operations

Apply the additive SQL migrations before deploying with TypeORM synchronization disabled:

1. `20261210-email-razorpay.sql`
2. `20261210-financial-readiness.sql`
3. `20261210-extraction-queue.sql`

Run backend workers with PostgreSQL access and matching backend/AI `OCR_SERVICE_KEY`; keep AI HTTP access internal. Existing local OCR limits remain five pages per PDF and ten MB per upload; these are processing safety limits, not agreed commercial allowances. The job timeout is bounded by the underlying 120-second OCR request. Provider failures do not produce a successful verification or authenticity verdict.

Validation commands (from backend, development/loopback database only): `npm test -- --runInBand`, `node --env-file=.env scripts/smoke-financial-reports.cjs`, `node --env-file=.env scripts/smoke-extraction-queue.cjs`, `node --env-file=.env scripts/smoke-documents.cjs`, and `node --env-file=.env scripts/smoke-email-razorpay.cjs`.
