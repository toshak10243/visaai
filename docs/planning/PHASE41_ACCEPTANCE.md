# Phase 4.1 OCR hardening — owner review pending

15 December 2026. Baseline `ff2c175`. Phase 4 core remains conditionally accepted; this report supersedes the earlier compatibility/backlog classifications while preserving historical evidence. Phase 5 has not started. Existing records, keys, clean-file malware gate, auth, bounded profiles and branded UI are preserved. No paid provider calls, global Python changes or bulk legacy-report migration were performed.

Current **35-requirement count: 19 implemented and verified, 15 partially implemented, one implemented with verification pending, zero compatibility-blocked**. This counts requirements, not effort or a completion percentage. Broad document universes and production validation are not declared complete.

## Updated complete tracker

| # | Requirement | Classification | Current evidence / limitation |
| --- | --- | --- | --- |
| 1 | Existing repository audit | Implemented and verified | Phase 4 baseline audited/reused; no replacement vault/queue. |
| 2 | Python compatibility | Implemented and verified | Native 3.14.2 preserved; official PSF-signed local 3.13.11 runtime/venv, isolated dependency checks pass. |
| 3 | Paddle installation/benchmark | Implemented and verified | CPU PaddlePaddle 3.3.1/PaddleOCR 3.7.0, actual inference and private HTTP plus identical fixture comparison. Former cp314 blocker resolved through isolation. |
| 4 | RapidOCR comparison | Implemented and verified | Both measured; RapidOCR remains default. Models/runtime configurations differ; this is not a pure framework comparison. |
| 5 | Searchable PDFs | Implemented and verified | Existing real PDFium extraction and visibility boundary regressions pass. |
| 6 | Scanned PDFs/images | Implemented and verified | Actual CPU OCR in native API and optional private Paddle transport. |
| 7 | Hybrid PDFs | Implemented and verified | Direct/rendered page routing remains version-bound and tested. |
| 8 | Quality/preprocessing | Partially implemented | Conservative page boundary/perspective, deskew, shadow normalization, crop-border warnings, inverse source homographies and pixel bounds. Glare cannot be established reliably from blank paper; camera thresholds not calibrated. |
| 9 | DOCX | Implemented and verified | Paragraphs/tables/header/footer extraction and nested resume via live API. Logical blocks, not rendered pages; embedded-image OCR remains unsupported. |
| 10 | Classification | Partially implemented | Additional evidence/Hindi labels supported; held-out academic-record heading remains UNKNOWN. No universal learned/calibrated classifier. |
| 11 | Passport/MRZ | Partially implemented | TD1/TD2/TD3 check digits, valid/corrupt fixtures and original strings retained. Other extended/nonconforming formats remain review-required; no issuer verification. |
| 12 | Marksheet layouts | Partially implemented | Additional labelled board/subject fixtures and Indian numeric grouping. First-use stacked labels still miss identity/roll fields. No universal board support claim. |
| 13 | Degree/transcripts | Partially implemented | Explicit semester context, grade/credit rows and continuation hints. Held-out academic-record classification and complex semester layouts remain limited. |
| 14 | English reports | Partially implemented | Additional IELTS/PTE/TOEFL/Duolingo labelled fixtures verified; diverse actual certificate layouts pending. |
| 15 | Structured resumes | Partially implemented | Typed multiple education/jobs, roles, companies, month dates, current status, responsibilities, skills/projects/certifications/awards/languages; union of overlapping intervals. Real scanned two-column, DOCX and held-out relationships verified. Unlabelled/year-only/free-form relationships stay incomplete. |
| 16 | Employment letters | Partially implemented | Additional employer/position/date aliases/fixtures; arbitrary prose relationships require review. |
| 17 | Financial/funding | Partially implemented | Supported statements, scholarship/loan fields, Indian grouping, supported identifier masking and transaction cells. Held-out decimal-comma amounts remain unresolved rather than guessed. |
| 18 | Offers/immigration | Partially implemented | Additional offer conditions/reference/fee/date fixtures; actual issuer/institution/immigration systems not connected. |
| 19 | Complex tables | Partially implemented | Header normalization, explicit semester context, consecutive-page continuation hints, DOCX merged-cell metadata and uncertain numeric columns. General multi-column/merged-cell reconstruction is not solved. |
| 20 | Confidence/evidence | Implemented and verified | Real recognition scores, nullable direct-text confidence, original evidence and inverse geometry. Synthetic line-confidence reliability proxy recorded; no calibrated field probability claim. |
| 21 | Deterministic validation | Implemented and verified | Existing decimal/date/marks/balance checks plus TD1/TD2 checksum and additional formats. Ambiguous numeric locales are not converted silently. |
| 22 | Profile comparison | Implemented and verified | Existing owned/grading-aware comparison preserved and regression-tested. |
| 23 | Cross-document comparison | Implemented and verified | Same-owner current clean/current-selected results; no historical/foreign inference. |
| 24 | Review UI | Implemented but verification pending | Existing shell plus nested resume/table warnings; build/lint/navigation pass. Browser/responsive/keyboard owner-deferred. |
| 25 | Controlled profile updates | Implemented and verified | Existing explicit field/record/revision checks preserved; nested records are not auto-imported or trusted interview data. |
| 26 | Authorized expert review | Implemented and verified | Assignment/owner isolation and encrypted revisions preserved; encrypted historical readers maintain authorization. |
| 27 | Optional AI infrastructure | Partially implemented | OpenAI/Gemini structured/vision contract adapters and closed budget-to-candidate coordinator tested with controlled transports. No public/live dispatch or provider verification; image-only unsupported evidence is rejected. |
| 28 | AI privacy/cost controls | Partially implemented | Persistent current-version consent and request/budget ceilings, integer USD pricing, concurrency/deduplication/uncertain-spend retention verified. Approved legal consent UI, real prices/model/region/retention and reviewed live orchestration still required. |
| 29 | Durable jobs/accounting | Implemented and verified | Terminal settlement covers success, queued/claimed cancellation, deletion, duplicate, reprocess, lease expiry/exhaustion and stale publication locally. Multi-host fault/load gates remain open. |
| 30 | Migrations/indexes | Implemented and verified | Additive settlement/AI/legacy tables and indexes applied. Development ORM metadata now preserves the settlement column and migration-owned indexes. Representative query plans remain open. |
| 31 | Security hardening/tests | Implemented and verified | Live clean-only gate preserved; supported masking expanded. Legacy audit and bounded encrypted archive/rollback/authorized-read/tamper tests on synthetic DB. Existing reports not migrated; backups/retention remain open. |
| 32 | OCR accuracy benchmark | Partially implemented | 45 expanded generated specimens per engine plus five first-use evaluation layouts per engine and a separate Hindi candidate. No authorized representative real-document dataset. |
| 33 | CPU/RAM/performance | Partially implemented | Actual per-case CPU/wall/sample-RSS/hardware, both engines. No OS memory sandbox, controlled production capacity or 10,000-user validation. |
| 34 | Complete regressions | Implemented and verified | Recorded local results below; provider/browser/production exclusions explicit. |
| 35 | Documentation/GitHub | Implemented and verified | Current reports/scripts/evidence delivered with tested code; exact commits and verified push are recorded in the delivery message/Git history. |

## Measured engine selection

Both engines processed the same 45 generated inputs/annotations, including the original 23 cases, extra layouts, camera simulations, two-column resume and an English-engine attempt on Hindi. All failures are retained. Expanded layouts were exercised during implementation and are development data, not independent held-out accuracy proof. Five separate first-use layouts were added after parser development; their observed failures were not used to retune extraction.

| Expanded dataset metric | Native RapidOCR | Isolated Paddle English |
| --- | ---: | ---: |
| Documents | 45 | 45 |
| Annotated fields matched | 76 / 79 | 74 / 79 |
| Annotated supported table cells matched | 46 / 46 | 39 / 46 |
| Classification labels matched | 43 / 45 | 43 / 45 |
| Processing exceptions | 0 | 0 |
| Sampled process RSS peak | 798.88 MiB | 574.93 MiB |
| Accumulated process CPU | 232.64 s | 693.03 s |
| Maximum document wall time | 11.90 s | 73.70 s |

RapidOCR remains the measured default for this tested configuration: more annotated field/table matches and less CPU while preserving the working native runtime. Paddle is an explicit local alternative and handled the shadow specimen better, while its blurred specimen missed more fields. No universal winner or automatic per-country/template routing is established. Paddle uses PP-OCRv5 mobile English models; RapidOCR uses its existing PP-OCRv6 small model configuration. Different dependencies/models and shared development-host activity limit latency comparisons. These are observed runs, not capacity certification.

The five first-use evaluation layouts yielded **7/12 annotated fields for each engine**, with **2/2 annotated employment relationships matched**. Both missed the unseen academic-record classification, stacked name/roll labels and decimal-comma balance. These are explicit unsupported cases. `COMPLETED` means computation finished; REVIEW_REQUIRED/missing/numeric findings remain authoritative for uncertainty and do not imply document completeness, authenticity or approval.

An explicit Paddle Devanagari candidate read one generated Hindi specimen with CER approximately **0.0164**, WER **0.10**, extracted the printed name/420/500 and classified academic content. This is one generated font/layout, not Hindi/mobile-document accuracy certification. Native default English recognition does not become Hindi-ready through that result. Language selection remains explicit in the isolated runtime.

Source artifacts: [engine comparison](../testing/results/phase41-engine-comparison.json), [RapidOCR expanded](../testing/results/phase41-rapidocr-benchmark.json), [Paddle expanded](../testing/results/phase41-paddleocr-benchmark.json), [RapidOCR first-use](../testing/results/phase41-rapidocr-heldout.json), [Paddle first-use](../testing/results/phase41-paddleocr-heldout.json), [Hindi candidate](../testing/results/phase41-hindi-candidate.json). Per-case CER/WER, classification, fields/cells, latency/CPU/RSS and synthetic line-confidence proxy observations are retained. The confidence proxy is not calibrated student-facing field certainty.

## Safety/accounting and migration evidence

Failed/cancelled jobs refund delivered-page reservations. Queued cancellation also refunds its unclaimed attempt; once processing is claimed, one attempt stays consumed across retries as an admission/abuse metric. Success retains delivered pages and one attempt; explicit reprocess creates a new reservation; duplicates reuse one. Durable bounded terminal sweeps and idempotent release references recover after crashes/deletion/exhaustion. This defines accounting semantics, not approved commercial quotas; unpublished limits stay unpublished.

The first live startup exposed development ORM synchronization dropping an unmodelled settlement column. It was corrected by explicit entity metadata plus preserved migration-owned indexes, followed by migration/build/restart and regressions. The scanner was never disabled to fix a test. No unscanned-document bypass was enabled.

Legacy migration is explicit/operator-only, bounded and transactional; it round-trip verifies existing-key ciphertext before replacing plaintext with safe metadata, excludes active workflows, checks hash/stage on rollback and refuses tampered/changed archives. Authorized historical readers decrypt only after ownership/assignment checks. Existing live reports were only audited: **zero eligible and zero total unencrypted legacy reports** at that check. No statement is made about backups/other environments. Synthetic encryption, rollback, tamper rejection, idempotence and compatibility reads passed. No key rotation or destructive live migration occurred.

External AI remains disabled. Contract adapters validate strict allowlisted/evidence-bound candidates, minimized excerpts/crops, fixed hosts, bounded responses/timeouts and sanitized token usage. Persistent admissions bind current source/consent/provider, exact USD ceilings and pricing versions. Controlled coordinator tests cover reservation -> validated result -> measured settlement, duplicate reuse and uncertain-spend retention. One physical attempt per admission; retry needs a new bounded reservation. Actual provider calls, real price approval, legal consent UI, live coordinator enablement and operational usage reconciliation remain open. Mock/controlled responses are never described as paid-provider evidence.

## Local verification

- Backend build/lint: pass. **23 suites / 221 tests passed**.
- Python: **91 tests + four subtests passed**; includes actual merged DOCX uncertainty, repeated-header multi-page source continuity and scanned two-column relationships. One existing Pydantic class-config deprecation remains.
- Real isolated PostgreSQL/encrypted files/live ClamAV/private OCR plus controlled AI transport: **52 checks passed**. Controlled AI pricing/output fixtures are not real provider calls.
- Live native OCR API: **117 checks passed**, including nested resume DOCX (two education/two jobs/48 non-overlapping month coverage), security, immutable results, corrections, consultant authorization and explicit profile updates. [API aggregate](../testing/results/phase4-http.json).
- Existing vault **43**, live scanner **34**, scanner HTTP **23**, auth PostgreSQL **55**, profile PostgreSQL **28** checks passed. Synthetic identities/files only; no real emails or paid AI calls.
- Frontend production build/TypeScript/lint and **61 form/navigation checks passed**. Browser visual/responsive/keyboard verification not performed.
- Actual isolated Paddle inference, dependency check, model integrity and private loopback HTTP/auth/stream extraction verified; [private HTTP aggregate](../testing/results/phase41-private-paddle-http.json). This verifies the reused private router locally, not multi-replica deployment.
- No real-document benchmark, independent confidence calibration, representative query-plan/load exercise, S3 validation or production certification was substituted by these checks.

## Unchanged open gates and remaining work

1. Browser visual, responsive and keyboard verification (owner-deferred).
2. Interactive Google OAuth signup/login/link/cancellation.
3. Exposed credential rotation, including controlled document-key migration when applicable.
4. Representative database plans/cardinalities/locks/resource measurements.
5. Production infrastructure, distributed rate limiting, proxy trust and pool budgets.
6. Authorized shared private storage and multi-replica validation.
7. Staged realistic workload up to 10,000 concurrent website users.
8. Client-approved legal policies, retention/operator details and deployment approval.

Remaining Phase 3 operations also stay open: automated ClamAV updates/supervision, private-provider/IAM checks, host ACL/isolation, backup/restore, large-file streaming/memory/reverse-proxy limits and large-inventory orphan handling. Phase 4.1 additionally needs representative authorized documents, broader complex/free-form layouts, calibrated camera/Hindi/confidence evidence and reviewed live provider enablement if later authorized. No issuer/bank/government authenticity, perfect accuracy, visa prediction, capacity or production-readiness claim is made. **Phase 5 stays on hold for owner review.**

## Delivery references

Tested implementation commit: `cf45fe0a4fe20a1c03d3e64bc5515066a6395d40`. This report, schema export and aggregate evidence are delivered in a following documentation commit. Its exact hash and verified remote push are recorded in the delivery message/Git history. Credentials, model weights, runtime binaries, original student documents and database dumps are excluded.
