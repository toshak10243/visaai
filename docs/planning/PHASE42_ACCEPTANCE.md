# Phase 4.2 acceptance tracker ? initial implementation batch, incomplete

15 December 2026. Baseline `1854dcc`. Phase 4.2 is started, not accepted or complete. Phase 5 remains on hold. No browser launch, billable request, real-document external upload, migration, scanner change, production deployment or credential rotation occurred.

## Delivered in this batch

- Context-supported academic-record classification, conservative adjacent stacked-label extraction with original value evidence, and exact decimal parsing of unambiguous European grouped amounts. Fields remain review-required. No locale inference from currency.
- The three known failed layout classes are now development regressions. Original Phase 4.1 artifacts remain unchanged. Reruns write a new Phase 4.2 development artifact rather than overwrite historical failures.
- Safe blank Gemini key/model placeholders in ignored local root env and examples. Existing values preserved, external fallback stays disabled.
- Offline Gemini configuration preflight and explicit bounded model-metadata discovery, with redacted failures and mocked transport tests. This is not live document inference or full orchestration.

## Executed evidence

- Full existing Python suite plus parser regressions: **96 passed, four subtests passed**; one existing Pydantic deprecation warning. Additional new Gemini preflight tests: **11 passed**. These are two runs, not a claimed full 107-test run.
- Actual native RapidOCR/direct-PDF development rerun: **12/12 annotated fields** across five promoted synthetic specimens, versus historical first-use 7/12. Two annotated employment relationships also matched. This improvement is tuned development evidence, not independent general accuracy. See [artifact](../testing/results/phase42-rapidocr-promoted-development.json).
- Offline preflight correctly reports missing GEMINI_API_KEY/GEMINI_MODEL and generation disabled. **Zero live Gemini requests, no measured provider cost, no live model discovery**. Metadata transport/error tests use mocks.
- No frontend/backend behavior changed in this batch; their prior evidence is historical, not newly rerun. No new browser, live PostgreSQL, Paddle or ClamAV verification claimed.

## Complete 35-requirement tracker

Classifications are carried forward from Phase 4.1 (19 verified, 15 partial, one verification pending). Historical verification is attributed to that report, not newly established by this batch. New parser/preflight evidence above does not close broad document coverage or live-provider requirements.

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

## Remaining Phase 4.2 work

Selective Rapid/Paddle routing and candidate conflict/evidence comparison; broader academic/financial/resume/table and multilingual calibration; complete consented Gemini orchestration and live approved-budget synthetic verification; persistent end-to-end cost settlement; new genuinely held-out dataset and 200-document target; per-engine/hybrid resource and accuracy measurement; review UI candidate presentation and pending visual checks; feasible storage/queue/load hardening and full cross-service regression. None of these are declared complete by the initial batch. Existing provider adapters and budget infrastructure remain partial, as recorded in Phase 4.1.

All eight previous acceptance gates and Phase 3 production operational gates remain OPEN: owner-deferred browser/keyboard/responsive checks, interactive OAuth, exposed credential rotation, representative database plans, production infrastructure/distributed throttling, private shared storage/multi-replica, staged 10,000-user testing, client-approved legal policies. Live scanner supervision, backups/restore, host isolation, streaming limits and large-inventory operations remain open. Authorized real documents, real mobile devices, approved issuer integrations and external infrastructure are still dependencies. No production readiness claim.

Gemini setup and primary-source references: [preparation guide](../operations/OCR_PHASE42_GEMINI_SETUP.md). Key/model will be supplied locally by the owner later. No spending approval is inferred from adding placeholders.
