# Document controls and usage enforcement

Implementation checkpoint: 10 December 2026. This adds engineering controls; real-document accuracy, actual scanner configuration, commercial quotas and external payment validation are not certified by the synthetic tests.

## Evidence checks

`document-consistency-v1` produces evidence-linked `consistent`, `mismatch` or `unknown` findings. Student extraction review, consultant review and report exports expose the checks separately from corrected fields. Checks never set authenticity verified or predict visa approval.

- Passport: exact two-line TD3 MRZ check digits, including composite; no silent OCR substitution. Partial/other formats and extended passport numbering need human review. A matching digit does not verify an issuer, identity or authenticity.
- Explicitly labelled ISO calendar birth/expiry dates: invalid dates, future DOB and already expired documents. Ambiguous date formats remain unknown; no country-specific future validity period is assumed.
- Explicit percentage or earned/maximum marks: basic numeric range consistency. No grading conversion or institution verification.
- Bank arithmetic: unambiguous labelled opening balance, total credits, total debits and closing balance. Uses integer minor units. It does not parse arbitrary bank tables, verify currency, certify coverage or identify suspicious deposits. Missing/ambiguous fields require review.

MRZ implementation reference: [ICAO Doc 9303 Parts 3/4](https://www.icao.int/publications/doc-series/doc-9303), particularly [TD3 specifications](https://www.icao.int/publications/documents/9303_p4_cons_en.pdf). Source links, check version and source-check date are retained with passport findings. This is not a qualified immigration rule approval.

## Private binary files

New file uploads are structurally inspected by the internal authenticated AI `/documents/inspect` endpoint before storage. It parses PDF page count/dimensions and loads image pixels with existing limits: ten MB, one to five PDF pages, PNG/JPEG, twenty megapixels. It does not run OCR or claim content disarm. Malformed files are rejected. The endpoint has bounded local concurrency and backend timeout; missing inspection service blocks storing the upload.

Files are AES-256-GCM encrypted with random nonces and a sixteen-byte tag. Owner and random storage filename are authenticated as additional data, preventing encrypted-file swapping between owners or file keys. A versioned envelope records key ID for rotation. Keys remain outside Git. Local environment key material was generated without printing it.

Configure `DOCUMENT_ENCRYPTION_KEYS` as a JSON key-ID-to-base64-32-byte-key map and `DOCUMENT_ENCRYPTION_KEY_ID` as the write key. Retain old keys while their files exist. Back up these keys separately and securely; losing the key makes encrypted files unrecoverable. Local private filesystem remains the storage backend; production requires a private durable volume, operator-controlled permissions, key management and independently tested encrypted backup/restore. This does not encrypt OCR text or database records at application level; database/volume encryption and retention are separate operational controls.

`PRIVATE_DOCUMENT_ROOT` optionally selects an operator-owned directory outside all static/public serving paths. Upload files use exclusive creation and restrictive POSIX mode requests; Windows deployments need appropriate directory ACLs. New keys are validated UUID filenames. Raw documents are served through existing owner/assigned-consultant authorization, decrypted in memory and scanned before release. File download, extraction reads, consultant downloads and report export record access metadata without duplicating document text. Access metadata is retained until an approved retention process handles it.

ClamAV scanner configuration: `CLAMAV_HOST`, `CLAMAV_PORT` (3310 default). The client uses bounded `INSTREAM` with strict clean-response handling and a timeout. Production blocks uploads/downloads if the scanner is absent, unavailable, returns an error or detects a signature. Development may operate without a scanner but records `development_unscanned`; that state must not be called malware-cleared. Keep ClamD on an internal trusted network: the socket protocol has no application TLS/authentication. Signature freshness and actual engine deployment still require operational validation. Protocol reference: [ClamD INSTREAM](https://docs.clamav.net/manual/Usage/ClamdProtocol.html). Encryption reference: [Node crypto authenticated encryption](https://nodejs.org/api/crypto.html).

Legacy plaintext is denied by default. An explicit `ALLOW_LEGACY_PLAINTEXT_DOCUMENTS=true` is honored only in development. `node --env-file=.env scripts/migrate-private-document-encryption.cjs` is a local dry run; `--apply` performs verified round-trip encryption and atomic file replacement. No plaintext backup or key material is emitted. Local dry run found zero active legacy files. Deleted originals are unserved immediately; periodic bounded cleanup retries physical deletion and clears storage pointers after success/absence. This does not invent a business retention duration for audit or OCR metadata.

## Quotas and policy versions

No real commercial allowance was seeded: the company deferred decisions. Admin-only `/documents/policies` publishes a unique immutable policy version, HTTPS service terms and positive integer allowances for accepted document uploads, OCR attempts, OCR pages and correction resubmissions. The API requires an explicit company-approved flag. Student/consultant accounts cannot publish or enumerate the admin policy list. Policy publishing records the approving admin; it does not constitute an agent-generated business approval.

Published terms and limits are shown with the plan before checkout. Policy changes invalidate reuse of a different-version unpaid order; the browser stops before checkout if its displayed policy differs from the returned order version. Production/live checkout requires an approved policy. The order pins its version; verified capture copies those limits into the purchased period. Later policy versions cannot silently change that period. Existing unversioned purchased periods need manual support reconciliation in production.

Production always enforces active paid plan periods. Development records usage without enforcing commercial limits unless `USAGE_ENFORCEMENT_ENABLED=true`. This keeps current local demos usable while policies are undecided; it is not a production bypass.

Usage events are append-only through application APIs. Reservations and negative release events are written under a user row lock in the relevant database transaction, with unique operation references. Concurrent actions cannot overspend the same limit. Accepted uploads are counted even if later deleted. An OCR attempt is counted when processing starts; network or extraction failure does not erase the attempt. Inspected page count determines page reservation; legacy uninspected PDFs conservatively reserve up to five. Unused pages or failed/interrupted attempts release page reservations idempotently. Stale processing recovery also updates document status and audit history, allowing a retry after a crash. Correction-round allowance is consumed when the student resubmits after a correction request. No extra quota is consumed just by replaying an already active enqueue request.

Automatic retry attempts count against the configured attempt allowance, so published policy must account for that behavior. Real quotas, overage sales, refunds, retention terms and academic session entitlements remain business/implementation dependencies outside this document ledger.

## Validation and deployment

- 110 backend unit tests across fifteen suites pass, including encrypted round-trip, randomized ciphertext, tamper/owner/file-context rejection, missing-key/production-scan denial, three local fake ClamD protocol cases and seven evidence-check cases.
- Thirteen Python tests pass, including internal inspection authentication, valid image/two-page PDF parsing, malformed PDF and six-page rejection, and existing real synthetic OCR extraction/benchmark tests.
- Nineteen isolated-schema quota checks pass: concurrent overspend prevention, duplicate-operation safety, page release idempotency, forged release denial, version pinning, expiry, new periods, abandoned extraction recovery and user-cascade cleanup.
- Forty-two isolated Razorpay/email checks pass using fake provider responses/local email capture; order/capture policy pinning remains on the purchased version even after another policy is published. No financial transaction or real email occurred in that script.
- Updated local HTTP financial/report checks pass, including student denial on policy management. Local document/OCR/review checks pass with encrypted originals downloaded back to their exact original bytes. Poll-count-dependent totals are printed by each smoke run.
- Full desktop/mobile visual verification was explicitly deferred by the user on 10 December. Browser access host was unavailable and automatic review had rejected binding an unrelated CRM window. No new visual acceptance is claimed.

Apply `backend/scripts/migrations/20261210-document-controls.sql` after previous migrations before deploying with synchronization disabled. Restart backend and AI service to load their matching inspection interfaces. Do not enable live sales until approved policies, real Razorpay test/webhook verification, scanner deployment, representative OCR benchmark and release checks are complete.
