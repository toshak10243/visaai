# Phase 4.2 delivery and acceptance report - owner review pending

15 December 2026. Continues intermediate commit `d243e53`; initial batch retained in [historical report](PHASE42_INITIAL_BATCH.md). This is a substantial local implementation and verification delivery, **not final acceptance, representative real-world accuracy or production readiness**. Phase 5 has not started.

## Scope and delivered behaviour

- RapidOCR remains native primary. Selective private Paddle comparison runs for uncertain/missing/conflicting image extraction; explicit Hindi hints route to a separate Devanagari service. Direct text is not falsely counted as an independent second OCR reading. Original results stay immutable; alternative fields/tables, evidence and validation findings remain review-required.
- Parser additions cover explicit stacked academic labels, European printed numeric locale, accounting negatives, currency prefixes, academic whitespace rows and per-cell source spans. Broad unseen layouts remain incomplete. Original historical failures and first-run artifacts are preserved.
- Real Gemini Vision uses minimized excerpts or bounded server-created crops, fixed HTTPS host, no redirects/tools/retries, strict structured output and server field/evidence allowlists. Image-only readings carry IMAGE_REVIEW_REQUIRED with crop reference, never automatic profile changes. Suggestions are separately encrypted and version-bound.
- Existing PostgreSQL consent, serialized budget admission, measured settlement and deduplication are connected to actual generation. Consent expires, can be withdrawn, and binds current clean document version. A stable approval reference prevents resetting the lifetime cap through repricing. Uncertain delivery retains its full reservation. Receipt-backed administrator reconciliation exists but has not been used on actual provider billing.
- Student review exposes alternatives/source evidence, separate opt-in external suggestions, draft/confirm and explicit profile reconciliation. Assigned expert review preserves table corrections. File upload FormData handling and pending security-scan polling were corrected after real browser findings.
- Browser PDF iframe was blank in an initial check. Protected bounded PDFium page rasterization now supplies a real image through owner/assigned-reviewer authorization, clean-version checks, private service authentication, bounded concurrency and zoom. Original encrypted PDF remains unchanged and privately downloadable.
- Python 3.13 cancellation left an isolated Paddle pool unusable; owned-child cleanup now supports 3.13 and 3.14. Actual cancel/reuse private inference passed. New local start/status/stop helper manages only its own OCR processes, without Docker. It is not a production supervisor.

## Actual Gemini approval and costs

Owner approved **maximum US$0.25 and 20 generation requests**, synthetic SPECIMEN files only. Model metadata and official model/schema/pricing documentation were checked for `gemini-3.5-flash-lite` on 15 December 2026. No sensitive real documents were sent.

Persistent all-time approval ledger: **13 admissions: four successful, nine uncertain**. Successful responses recorded **4,797 input and 514 output tokens**, standard-rate estimate **US$0.00272410**. Uncertain attempts retain **US$0.21069720**, giving **US$0.21342130 accounted**. This is not a provider invoice. Earlier incompatible schema requests and a provider-unavailable response remain in history and are not refunded or hidden. Three successful API fixtures matched 7/7 sparse annotations; the fourth success was the actual browser suggestion workflow. This small sample cannot establish provider accuracy or latency distribution.

See [live attempts](../testing/results/phase42-gemini-live.json), [all-time approval aggregate](../testing/results/phase42-approval-ledger.json) and [live browser evidence](../testing/results/phase42-browser-live.json). Temporary owner allowlisting was removed and backend restarted with live dispatch disabled. Automatic fallback stays disabled; production dispatch is forbidden even with credentials configured.

## Accuracy and benchmark interpretation

Each local configuration processed **200 generated files**: 120 development variants from 14 known families and 80 first-use evaluation variants from eight additional families. Many are searchable PDFs/DOCX; only about 20 image cases per run. These are not 200 independent layouts. The evaluation was authored by the same engineering agent and is **not genuinely blinded independent validation**. No tuning was performed against the two held-out primary failures. Frozen manifest SHA256: `8d0a846c26851c9a26e451aec164710667275f3ce5389228729b49b0d51bca03`.

| Route | Development annotated fields | First-use evaluation fields | Total annotated fields | Labelled evaluation classification |
| --- | --- | --- | --- | --- |
| RapidOCR/direct | 174/174 | 158/160 | 332/334 | 80/80 |
| Paddle/direct | 174/174 | 160/160 | 334/334 | 80/80 |
| Selective hybrid, primary retained | 174/174 | 158/160 | 332/334 | 80/80 |

Hybrid retained primary values rather than claiming automatic accuracy improvement. It produced six comparisons, 152 not-needed decisions and 42 direct-text/manual-review decisions. [Rapid](../testing/results/phase42-200-rapidocr.json), [Paddle](../testing/results/phase42-200-paddleocr.json), [hybrid](../testing/results/phase42-200-hybrid.json), [initial hybrid run](../testing/results/phase42-200-hybrid-initial.json).

Additional safety work: 40/40 annotated missing fields detected across 20 generated cases; duplicate-name conflict flagged. Explicit table cells improved from 12/18 to 18/18 after targeted development fixes; [initial failure](../testing/results/phase42-safety-metrics-initial.json) and [rerun](../testing/results/phase42-safety-metrics.json) remain separate. Twelve Hindi specimens across two fonts, sizes and controlled degradations matched 36/36 selected fields; CER/WER are recorded individually in [Hindi evidence](../testing/results/phase42-hindi.json). Neither result establishes representative accuracy. Zero automatic acceptance is an enforced review policy, **not zero false extraction**. Sparse annotations do not measure full-field precision/recall, high-confidence false positives or all table cells. A 99% real-world critical-field target is not proven.

## Resource measurements

| Route | Median / p95 wall ms | Maximum wall ms | Aggregate measured CPU seconds | Sampled peak RSS MiB |
| --- | --- | --- | --- | --- |
| Rapid/direct | 93.28 / 4,719.84 | 15,460.08 | 207.89 | 864.11 |
| Paddle/direct | 66.17 / 14,614.75 | 26,646.84 | 485.75 | 627.78 |
| Hybrid client/native | 201.05 / 12,177.61 | 86,899.65 | 259.61 | 824.86 |

Shared busy Windows development host, different models/configurations, startup/cancellation and concurrent checks affect timings. Hybrid figures exclude separate Paddle workers, so they are not total system usage. Samples are not hard memory limits. No 10,000-user capacity claim, staged load or production sizing follows from these runs. Gemini was tested on three simple generated layouts plus one browser workflow, not all 200 files; a statistically comparable four-way accuracy/performance benchmark remains open.

## Executed checks

- Backend: production build/lint and **26 suites / 238 tests** passed.
- Python: **117 tests plus four subtests** passed; one existing Pydantic class-config deprecation warning.
- Frontend: production build, TypeScript, lint and **61** form/navigation checks passed.
- Real local HTTP OCR: **130 checks**, including protected PDF raster signature/no-store, unauthorized/foreign denial and page bounds. Isolated PostgreSQL/encrypted storage/live OCR: **60 checks**, including lifetime cross-pricing cap, duplicate admission and receipt/reconciliation authorization. Serial rerun passed after shared single-worker contention in parallel attempts.
- Existing auth PostgreSQL **55**, modern profile HTTP **23**, bounded portfolio PostgreSQL **28** checks passed. An obsolete profile/settings fixture failed the current consent/account guard; the guard was preserved and current harnesses verified instead.
- Private Paddle transport/auth/cancel recovery and actual Hindi routing passed. Real ClamAV follow-up passed 34 live checks; existing vault regression passed 43 isolated checks. Scan bypass was not enabled in the running application; the isolated vault harness uses explicitly labelled controlled scanner fixtures.
- Browser executed student login/upload/live clean scan/OCR/draft/confirm, cancel/retry/history, tablet/mobile overflow, keyboard focus/labels, protected PDF raster/zoom, actual live external suggestion/consent withdrawal. A separate provider-failure scenario is an explicitly labelled browser simulation, not a live outage measurement. Final synthetic browser run passed 19 checks including explicit profile reconciliation, assigned expert PDF review and student feedback; [artifact](../testing/results/phase42-browser.json). An earlier scoped run verified live Gemini/consent with a later test-fixture failure, preserved separately without calling it a complete run. Rendered PDF and mobile screenshots were privately inspected. Private screenshots stay ignored; no student files or credentials are published.

## Complete 35-requirement tracker

Twenty requirements have bounded local implementation/verification classification and fifteen remain partial. A verified row means the stated local scope, not universal coverage or production certification. Original Phase 4/4.1 evidence remains attributed to those reports; latest new evidence is listed above.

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
| 10 | Classification | Partially implemented | Additional evidence/Hindi labels supported; academic-record contextual heading now supported in development regression; unfamiliar headings remain limited. No universal learned/calibrated classifier. |
| 11 | Passport/MRZ | Partially implemented | TD1/TD2/TD3 check digits, valid/corrupt fixtures and original strings retained. Other extended/nonconforming formats remain review-required; no issuer verification. |
| 12 | Marksheet layouts | Partially implemented | Additional labelled board/subject fixtures and Indian numeric grouping. Adjacent stacked labels supported with label/table/column guards; general multi-column associations remain limited. No universal board support claim. |
| 13 | Degree/transcripts | Partially implemented | Explicit semester context, grade/credit rows and continuation hints. Contextual academic-record classification supported; complex semester layouts remain limited. |
| 14 | English reports | Partially implemented | Additional IELTS/PTE/TOEFL/Duolingo labelled fixtures verified; diverse actual certificate layouts pending. |
| 15 | Structured resumes | Partially implemented | Typed multiple education/jobs, roles, companies, month dates, current status, responsibilities, skills/projects/certifications/awards/languages; union of overlapping intervals. Real scanned two-column, DOCX and held-out relationships verified. Unlabelled/year-only/free-form relationships stay incomplete. |
| 16 | Employment letters | Partially implemented | Additional employer/position/date aliases/fixtures; arbitrary prose relationships require review. |
| 17 | Financial/funding | Partially implemented | Supported statements, scholarship/loan fields, Indian grouping, supported identifier masking and transaction cells. Unambiguous dot-grouped decimal-comma amounts supported; ambiguous decimal-comma-only amounts remain unresolved. |
| 18 | Offers/immigration | Partially implemented | Additional offer conditions/reference/fee/date fixtures; actual issuer/institution/immigration systems not connected. |
| 19 | Complex tables | Partially implemented | Header normalization, explicit semester context, consecutive-page continuation hints, DOCX merged-cell metadata and uncertain numeric columns. Per-cell original spans and bounded explicit whitespace reconstruction added. General multi-column/merged-cell reconstruction is not solved. |
| 20 | Confidence/evidence | Implemented and verified | Real recognition scores, nullable direct-text confidence, original evidence and inverse geometry. Synthetic line-confidence reliability proxy recorded; no calibrated field probability claim. |
| 21 | Deterministic validation | Implemented and verified | Existing decimal/date/marks/balance checks plus TD1/TD2 checksum and additional formats. Ambiguous numeric locales are not converted silently; explicit printed locale, accounting negatives and currency prefixes have additional regressions. |
| 22 | Profile comparison | Implemented and verified | Existing owned/grading-aware comparison preserved and regression-tested. |
| 23 | Cross-document comparison | Implemented and verified | Same-owner current clean/current-selected results; no historical/foreign inference. |
| 24 | Review UI | Implemented and locally verified | Existing shell, conflicting engine candidates, separate AI suggestions, nested resume/table warnings, protected raster PDF preview and zoom; build/lint/navigation pass. Synthetic browser verification is now authorized; executed scenarios are recorded below. Full accessibility and physical-device checks remain open. |
| 25 | Controlled profile updates | Implemented and verified | Existing explicit field/record/revision checks preserved; nested records are not auto-imported or trusted interview data. |
| 26 | Authorized expert review | Implemented and verified | Assignment/owner isolation and encrypted revisions preserved; encrypted historical readers maintain authorization. |
| 27 | Optional AI infrastructure | Partially implemented | Real Gemini generation verified for approved synthetic owners only, fixed HTTPS transport and strict schema/field/evidence checks. Image-only crop suggestions are separately marked unconfirmed. OpenAI remains contract-only; no ordinary-student/production dispatch. |
| 28 | AI privacy/cost controls | Partially implemented | Persistent version-specific consent, unchecked opt-in and withdrawal UI, lifetime approval cap independent of price versions, serialized reservations, token settlement and retained uncertain spend verified. Provider invoice reconciliation and approved real-data terms/retention remain open. |
| 29 | Durable jobs/accounting | Implemented and verified | Terminal settlement covers success, queued/claimed cancellation, deletion, duplicate, reprocess, lease expiry/exhaustion and stale publication locally. Multi-host fault/load gates remain open. |
| 30 | Migrations/indexes | Implemented and verified | Additive settlement/AI/legacy tables and indexes applied. Development ORM metadata now preserves the settlement column and migration-owned indexes. Representative query plans remain open. |
| 31 | Security hardening/tests | Implemented and verified | Live clean-only gate preserved; supported masking expanded. Legacy audit and bounded encrypted archive/rollback/authorized-read/tamper tests on synthetic DB. Existing reports not migrated; backups/retention remain open. |
| 32 | OCR accuracy benchmark | Partially implemented | 200 generated files per local engine/hybrid, including 80 first-use evaluation variants from eight families; 12 Hindi specimens and missing/table safety cases. Agent-authored synthetic evaluation is not an independent representative real-document dataset. |
| 33 | CPU/RAM/performance | Partially implemented | Actual per-case CPU/wall/sample-RSS across 200 cases per route. Separate Paddle resources are excluded from hybrid client RSS/CPU; shared host contention present. No OS memory sandbox, controlled production capacity or 10,000-user validation. |
| 34 | Complete regressions | Implemented and verified | Current cross-service results below; representative real-data and production exclusions explicit. |
| 35 | Documentation/GitHub | Implemented and verified | Current reports/scripts and aggregate evidence prepared; final commit/push status is recorded in the delivery message and Git history. |

## Remaining work and acceptance dependencies

The 200-file local target and feasible integration work are delivered; **Phase 4.2 is not fully accepted**. Independent representative accuracy, complex unseen academic/bank/merged-column layouts, arbitrary resume relationships, Hindi/real camera calibration and comparable Gemini-on-held-out evaluation remain open. Further parser work should be driven by authorized annotated samples; do not tune the published evaluation and relabel it independent. Provider billing reconciliation requires actual billing evidence. Ordinary-student external processing requires approved privacy/age/region/retention policy and separate authorization. OpenAI is not live-verified.

All eight earlier gates remain open: (1) complete visual/responsive/keyboard/assistive-tech verification, with the newly executed synthetic subset recorded above; (2) interactive Google OAuth; (3) exposed credential rotation; (4) representative DB plans/cardinalities/locks; (5) production infrastructure and distributed rate limiting; (6) shared private storage and multi-replica validation; (7) staged realistic load to 10,000 users; (8) client-approved legal policies. Browser is no longer owner-deferred for the approved synthetic scope, but limited automated checks do not close the whole gate.

Phase 3 operational gates also stay open: automated ClamAV definitions/restart/monitoring, live authorized S3/IAM/private policies, host ACL/isolation, backup/restore/key custody, large-file streaming/proxy limits and large-inventory cleanup. Local supervisor and resource bounds are not production orchestration or an OS sandbox. No bulk processing of historical documents, live legacy migration, key rotation, paid cloud provisioning or Phase 5 work occurred.

Run/setup and primary-source references: [operations guide](../operations/OCR_PHASE42_GEMINI_SETUP.md), [external-AI boundary](../security/AI_FALLBACK_SECURITY.md). Credentials and private test artifacts are excluded from Git. Final delivery commit and remote synchronization are reported separately after checks.

## Owner-assisted real-document acceptance preparation - 15 December 2026

Owner accepted `1ef929c` as a substantial intermediate milestone only. Final OCR acceptance and Phase 5 remain on hold. [Exact operating commands and private workflow](../operations/OCR_OWNER_ACCEPTANCE.md). No owner-provided real document or expected-value annotation has been evaluated in this follow-up.

- Local-only launcher now starts/stops/restarts verified repository app/OCR/scanner processes and checks frontend/backend/private native and both Paddle HTTP services, ClamAV PONG and PostgreSQL SELECT 1. Restart was executed successfully. Shared PostgreSQL/Redis Windows services are preserved on project stop; starting stopped services may require owner service permissions. No Docker or Windows service installation.
- LOCAL_OCR_ACCEPTANCE blocks backend Gemini and Python Gemini/OpenAI provider dispatch before transport. Launcher strips provider keys, clears the test-owner allowlist and binds app ports to loopback. Actual readiness reports externalGenerationDisabled=true. No new generation or model-discovery requests occurred.
- Private operator tool captures explicitly selected current clean version/result, preserves hashes/immutable readings, creates opt-in restricted annotation scratch files, seals annotation/report revisions with AES-GCM and removes scratch files after scoring. All files remain ignored under .local-tools/ocr-acceptance, protected by current-user ACL. Readable editor/report scratch copies are explicitly not encrypted while open; owner must keep editor history/private backups secure.
- Metrics cover annotated critical/present fields, incorrect/missing values, absent-field detection, nested records and manually aligned table cells, denominators, unsupported layouts and saved/queue-inclusive timings. Unreviewed defaults and empty denominators do not count as successful. Failed/cancelled jobs can be recorded without a fabricated result. No profile/database write or automatic confirmation/import is performed by this utility.
- Hash-based split isolation and explicit heldout-to-development promotion preserve historical reports; the tool cannot prove human blinding or population representativeness. No reproducible real-sample extraction fix is claimed without an authorized sample.
- Existing saved duration excluded secondary comparison; new pipeline timings now include that stage, with a deterministic regression. Historical result/benchmark artifacts are unchanged and retain their original timing scope.
- Restricted encrypted case backup/hash/decrypt-on-restore-read and two bounded read-only query-plan probes were verified with synthetic fixtures. This is not a full database/storage backup/restore exercise or representative query-plan acceptance. Full recovery/key custody, OS resource isolation and production gates remain open.
- Offline uncertain-call audit: four schema-configuration failures, one other HTTP 400, one HTTP 503, three without recorded reason. Unknown historical categories remain unknown. Existing ledger still has 13 admissions (four successful/nine uncertain), US$0.21342130 accounted. No reset, refund, release or reconciliation; no assertion that all uncertain attempts were billed. [Read-only evidence](../testing/results/phase42-uncertain-offline-audit.json).

Executed follow-up checks: backend production build/lint passed; 18 targeted provider/admission/origin tests passed, including denial before transport. Python full suite **120 tests plus four subtests passed**, one existing Pydantic deprecation warning. Seven metric tests and **15 private workflow checks** passed (synthetic capture, absent/incorrect/failed annotations, split/promotion, encryption tamper, private backup restore-read and bounded plans). Existing full student/consultant browser workflow passed **19 synthetic checks**, external generation not requested; [separate current artifact](../testing/results/phase42-owner-browser.json). Frontend source/branding was unchanged; previous production build evidence is retained, not relabelled a fresh frontend build.

All eight earlier acceptance gates and Phase 3 operational gates remain open. Newly executed local subsets do not close independent real-document accuracy, interactive OAuth, exposed-key rotation, full browser/assistive-tech/real-device coverage, representative plans, full recovery, shared storage, production/distributed limits, legal approval or staged 10,000-user capacity. Authorized real samples and independent expected-value annotations are the immediate owner dependency.

Current preparation evidence: [aggregate checks](../testing/results/phase42-owner-preparation.json), [fresh Hindi routing](../testing/results/phase42-owner-hindi-routing.json). Final read-only ledger fingerprint comparison was unchanged after local verification; no new generation or settlement changes.
