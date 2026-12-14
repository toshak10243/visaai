# Phase 4 acceptance report — owner review pending

**Current status:** [Phase 4.1 updated complete 35-requirement tracker and evidence](PHASE41_ACCEPTANCE.md) supersedes the baseline compatibility/backlog entries below. The original report is retained as historical delivery evidence; its Paddle blocker and earlier counts are not current classifications. Phase 5 remains on hold and all prior gates remain open.

Date: 15 December 2026. Existing baseline `16d5a73`; Phase 3 core/live local ClamAV remain accepted. Phase 4 local functional implementation is delivered with the classifications below. Phase 5 has not started. No production readiness or universal document authenticity/accuracy claim is made.

## Acceptance tracker — all 35 requirements

“Implemented and verified” refers to the bounded local fixtures and paths described here, not arbitrary real-world templates or production infrastructure.

| # | Requirement | Classification | Evidence / remaining limitation |
| --- | --- | --- | --- |
| 1 | Existing OCR repository audit | Implemented and verified | [Audit](PHASE4_AUDIT.md); existing RapidOCR, queue and encrypted vault inspected and reused. |
| 2 | Python dependency compatibility | Implemented and verified | Existing Python 3.14.2 preserved; project-local dependencies and critical observed pins recorded. Full hashed transitive lock remains operational work. |
| 3 | PaddleOCR installation and benchmark | Blocked | No compatible official Windows Python 3.14 PaddlePaddle wheel. Official cp313 wheel resolved, but no separate runtime/inference or comparative benchmark executed. |
| 4 | RapidOCR comparison | Partially implemented | Real RapidOCR benchmark recorded; comparative Paddle metrics unavailable. RapidOCR remains the working default, not declared universally superior. |
| 5 | Searchable PDF extraction | Implemented and verified | Actual PDFium direct text with visible-content checks; generated marksheet and other types. |
| 6 | Scanned PDF OCR | Implemented and verified | Real rendering and CPU RapidOCR; HTTP scanned marksheet/passport fixtures. |
| 7 | Hybrid multi-page PDF | Implemented and verified | Per-page direct/OCR routing, combined version-bound result and real progress. |
| 8 | Image preprocessing/quality | Partially implemented | EXIF, blur/contrast/ink metrics, conditional CLAHE and bounded rotation search tested. Cropping, glare, perspective and camera-quality thresholds need calibration. |
| 9 | DOCX extraction | Implemented and verified | Real paragraphs, tables, headers/footers. No rendered pagination; embedded image OCR/layout is unsupported. |
| 10 | Classification | Partially implemented | Supported label groups and explicit UNKNOWN/disagreement; no trained universal classifier or calibrated class probability. |
| 11 | Passport/MRZ | Partially implemented | Label fields and TD3 check digits tested, including invalid MRZ. Other MRZ formats and diverse passport layouts pending. No issuer verification. |
| 12 | Academic marksheets | Partially implemented | Label/row extraction, decimal totals/percentage/ranges; bounded supported tables. Diverse boards and complex layouts pending. |
| 13 | Degree/transcript | Partially implemented | Qualification/institution/date and supported grade/credit labels; complex semester/merged-cell layouts require review. |
| 14 | English proficiency | Partially implemented | IELTS/PTE/TOEFL/Duolingo labels and score checks tested; diverse actual certificate layouts pending. |
| 15 | Resume | Partially implemented | Contact and section text from real DOCX/scans. Nested multi-employer/education/date relationship extraction is incomplete. |
| 16 | Employment | Partially implemented | Supported employer/job/date labels and date checks; free-form relationship inference incomplete. |
| 17 | Financial | Partially implemented | Supported bank/balance/currency/period/table labels, arithmetic and account masking. Diverse banking formats, merged cells and numeric locales pending. |
| 18 | University/immigration | Partially implemented | Supported offer/course/fee/reference/refusal labels; not official university or immigration integration. |
| 19 | Tables | Partially implemented | Actual DOCX cells and supported PDF/OCR row/header mapping with separate corrections. General multi-column/merged tables unsupported. |
| 20 | Confidence/source evidence | Implemented and verified | Real recognition confidence where available; nullable direct-text confidence, original/normalized/calculated distinctions and page/span/box evidence. No invented field probabilities. |
| 21 | Deterministic validations | Implemented and verified | Dates, decimal marks/percentages, ranges, balances, missing/conflicting values and TD3 checks in local tests. Coverage is documented, not universal. |
| 22 | Profile comparison | Implemented and verified | Owned profile identity and explicitly linked record comparisons; grading-aware, missing values distinct. |
| 23 | Cross-document comparison | Implemented and verified | Bounded same-owner current clean/current-selected results only. Historical/unrelated sources excluded. |
| 24 | Student review/correction UI | Implemented but verification pending | Backend encrypted revisions verified; frontend build/lint/navigation pass. Browser/responsive/keyboard checks owner-deferred. |
| 25 | Controlled reconciliation | Implemented and verified | Existing owned record and allowed field only, revision conflicts and protected identity denial; real PostgreSQL/API checks. |
| 26 | Authorized human review | Implemented and verified | Foreign/unassigned denial, assigned consultant decision and retained student corrections verified. Interactive browser check remains open. |
| 27 | Optional fallback architecture | Partially implemented | Strict provider-neutral boundary and disabled dispatcher; no working provider adapter, persistent provider budget ledger or external calls. Cannot enable merely by setting a flag. |
| 28 | AI privacy/cost controls | Partially implemented | Startup refuses enablement; no paid calls. Consent, minimized payload, pricing, retention and persistent cost enforcement must be implemented/tested before any provider use. |
| 29 | Durable background processing | Implemented and verified | Existing queue, actual progress, leases, retry query, cancel, expired claim, replacement/deletion fences and client-abort resource recovery. Multi-host failure/load validation remains open. |
| 30 | Migrations/indexes | Implemented and verified | Additive migration applied locally; result/review/reconciliation tables and indexes tested. Representative plans remain open. |
| 31 | Security/authorization tests | Implemented and verified | Clean-only gate, private microservice, encrypted payloads, ownership, assigned reviewer, immutable source and stale revision tests. Not a security certification. |
| 32 | Real OCR accuracy benchmark | Partially implemented | Actual local engine on 23 generated SPECIMEN documents, all cases retained. Representative consented real documents unavailable. |
| 33 | CPU/RAM/performance | Partially implemented | Real sampled host/process metrics recorded. No OS-enforced per-job memory ceiling, representative capacity or 10,000-user validation. |
| 34 | Regression tests | Implemented and verified | Results below. Live provider/browser/production evidence explicitly excluded. |
| 35 | Documentation/GitHub | Implemented and verified | Documentation completed; tested code commit `197e50b`. Final documentation commit and remote push confirmation are supplied in the delivery message/Git history. |

## Detailed implementation evidence

1. **Discovered/reused:** prototype RapidOCR/ONNX extraction, private FastAPI, PDFium/Pillow inspection, encrypted vault, version security, existing PostgreSQL jobs, usage ledger and consultant assignment. Historical reports are preserved; no key/data rewrite.
2. **New:** hybrid pages/DOCX, strict `ocr-v2` schemas, provenance, supported classifiers/parsers/tables, validations, comparisons, encrypted immutable results/reviews, controlled reconciliation, progress/cancel/history and review UI. The legacy synchronous verification path is closed; legacy confirmation/decision cannot write new v2 plaintext results.
3. **Runtime/models:** Python 3.14.2; RapidOCR 3.10.1, ONNX Runtime 1.32.0, PDFium 5.15.2 and python-docx 1.2.0 recorded in the critical pin file. Existing PP-OCRv6 small detection/recognition and mobile-v2 orientation model hashes/bytes are recorded in `models.json`. This is a local integrity baseline, not independent publisher attestation. Models are not committed or downloaded on requests.
4. **Engine choice:** actual installed RapidOCR CPU is retained. Paddle comparison is blocked; no fabricated Paddle results or global downgrade. Paid fallback is disabled and costs from paid provider calls are zero; infrastructure costs are excluded.
5. **Formats/types:** direct PDF, scanned PDF/image, mixed PDF and text/table DOCX are verified. Supported labels cover passport, academic, degree, English tests, resume, employment, financial/funding, offers and immigration. UNKNOWN yields review/missing data, not invented fields. See tracker for partial layouts and fields.
6. **Evidence/confidence:** source text, logical page, span/box where actually available, method, original/normalized values and real OCR confidence. Direct extraction confidence is nullable; calculated values are marked and cannot be overwritten as machine observations. DOCX logical blocks are not rendered pages. Image source overlays exist; native PDF zoom-overlay alignment and DOCX preview are not claimed.
7. **Checks/comparison:** decimal arithmetic, score ranges, date ambiguity/order, supported balances, missing/duplicate/conflicting values and TD3 checks. Profile and cross-document mismatches are reasons for review, not fraud/authenticity verdicts. Printed values remain immutable.
8. **Review/reconciliation:** encrypted draft/confirm/request/human-review revisions and table corrections preserve originals. Review-history is authorized. New results supersede earlier review/reconciliation authority without deleting history. Profile writes are explicit, validated, revision-controlled and limited to existing owned education/language/experience records.
9. **Persistence/jobs:** additive migration applied locally; encrypted payload tables with metadata indexes, same queue extended with claim fencing, one CPU job, bounded attempts/backpressure and no long OCR transaction. Actual client-abort leaked-slot and PostgreSQL retry parameter-type defects were found and fixed during integration. Cancel/delete/replacement deny stale publication. Cancellation/deletion/crash-exhaustion **usage-ledger reconciliation still needs additional verification**.
10. **Security/privacy:** source must be current READY+clean; checks before byte read and publication. Private authentication precedes multipart parsing, bounded bytes/pages/pixels/text/time, private temporary path, account masking for supported financial labels, no raw OCR in ordinary audit events. Arbitrary unrecognized account identifiers are not guaranteed redacted. Host isolation, process memory enforcement, large-file streaming, retention and operational key management remain open.

## Verification — local evidence only

- Backend build/lint passed; **22 suites / 218 tests passed**.
- Python **61 tests plus four subtests passed**. One existing Pydantic class-config deprecation remains.
- Isolated real PostgreSQL, encrypted filesystem, live ClamAV and private OCR: **19 checks passed**, including client cancellation/recovery, stale claims, lease recovery, replacement/history and deletion.
- Live OCR HTTP: **104 checks passed**, including encrypted review-history retrieval and foreign-owner denial; [aggregate API evidence](../testing/results/phase4-http.json). Synthetic users/files only, notifications disabled for those identities, no mail/paid calls.
- Existing vault **43 checks**, live ClamAV service **34 checks**, live ClamAV HTTP **23 checks** passed again after integration. Existing authentication/profile real PostgreSQL regressions passed **55 + 28 checks**.
- Frontend production build/TypeScript/lint passed; **61 form/navigation checks passed**. Browser visual, responsive and keyboard verification was not performed.
- Actual OCR benchmark: **23 generated documents**, 47/47 annotated field matches and 46/46 annotated supported table-cell matches on this bounded dataset. These sparse annotations and shared templates do not establish general accuracy. UNKNOWN remains partial; blurred/low-resolution cases remain review-required even when annotated values match. All per-case CER/WER, outcomes and failures are retained in [benchmark JSON](../testing/results/phase4-synthetic-benchmark.json).
- Benchmark host: Windows, eight logical CPUs, about 16 GB RAM. Sampled process RSS peak **795.18 MiB**, accumulated process CPU **144.55 seconds**, document wall time **35.95–14,072.79 ms** on this run. Shared development host; sampled RSS is not an enforced memory bound or universal peak. No capacity certification.
- k6 harness extended with guarded optional queue/result requests, but no k6 or 10,000-user staging run executed. Independent Hindi/mobile-camera/institution-template datasets remain pending.

## Required end-to-end scenarios A–P

| Scenario | Classification / evidence |
| --- | --- |
| A searchable marksheet | Implemented and verified: actual PDF extraction, marks/calculation and encrypted review. |
| B scanned marksheet | Implemented and verified: actual rendering/CPU OCR and fields/table. |
| C passport fixture | Implemented and verified for supported labels/TD3; diverse formats partial. |
| D resume DOCX | Partially implemented: real contact/section/table extraction; nested employment/education relationships incomplete. |
| E hybrid PDF | Implemented and verified: direct and OCR pages combined. |
| F low quality | Partially implemented: blur/resolution/rotation checks; real-camera calibration pending. |
| G incorrect totals | Implemented and verified: deterministic conflicting calculated/printed values. |
| H profile mismatch | Implemented and verified with owned synthetic profile. |
| I unauthorized access | Implemented and verified: foreign student/unassigned consultant denied. |
| J quarantine | Implemented and verified: no extraction before real clean release; existing malware HTTP regressions pass. |
| K worker failure | Implemented and verified locally: client abort/slot recovery, expired lease and stale fencing. Full process/host/resource-failure staging pending. |
| L replacement | Implemented and verified: new clean version, old bytes/history retained, stale result cannot publish/reconcile. |
| M deletion | Implemented and verified: access denied and in-flight result cannot publish. Retention/backup erasure approval pending. |
| N AI unavailable | Implemented and verified: disabled fallback denies external dispatch; local results/manual review remain available. Real provider failure path not implemented. |
| O financial | Partially implemented: supported statement extraction, masked account and tables; diverse banking layouts pending. |
| P unsupported | Implemented and verified: UNKNOWN/review-required, no fabricated data. |

## Open acceptance gates — unchanged

1. Browser visual, responsive and keyboard verification (owner-deferred).
2. Interactive Google OAuth signup/login/link/cancellation.
3. Exposed credential rotation, including controlled document-key migration where applicable.
4. Representative database plans, cardinalities, locks and resource measurements.
5. Production infrastructure, distributed rate limiting, proxy trust and connection-pool budgets.
6. Authorized private shared storage and multi-replica validation.
7. Staged realistic workload up to 10,000 concurrent website users.
8. Client-approved legal policies, retention/operator information and deployment approval.

Remaining Phase 3 operational gates also remain open: automated scanner updates/supervision, shared-provider/IAM validation, host ACL/isolation, backup/restore, large-file streaming/memory/reverse-proxy limits and large-inventory orphan operations. Malware scanning was not disabled; no unscanned bypass was enabled for the new OCR pipeline.

Phase 4 additionally needs Paddle execution/comparison on a compatible isolated runtime, representative authorized document accuracy/calibration, broader complex templates, failure-ledger reconciliation validation and any future approved provider's full privacy/budget implementation. These are not marked completed. Final Git hashes and push confirmation are supplied in the delivery message; owner review is required before any Phase 5 work.

## Delivery references

Tested implementation commit: `197e50bcd20680c34efc3b08f944b49466ccaaf5`. This report and aggregate measurements are delivered in a following documentation commit. The delivery message records that final hash and verified `origin/main` push outcome; this document does not substitute for remote verification. No `.env`, OAuth secret, upload binary, model weight or database dump is included.
