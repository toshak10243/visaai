# Phase 4.4 consolidated OCR acceptance tracker

16 December 2026. Baseline `373f066`. **Final OCR acceptance remains pending. Phase 5 is not authorized. No production readiness is declared.** The requested filename is not a certification of completion.

## Architecture and delivered functionality

Private upload -> structural validation/quarantine -> live fresh ClamAV -> current clean version -> PostgreSQL jobs -> native PDF/DOCX or RapidOCR -> selective isolated English/Hindi Paddle -> parsing/validation -> encrypted immutable result -> encrypted correction revisions -> explicit confirmation. Existing authorized Gemini adapters, consent, approval ledger and uncertain reservations remain intact; ordinary external generation is disabled.

- Added bounded, strictly modelled `document-understanding-v1` metadata inside `ocr-v2`: competing page-category evidence, script/language candidates, printed sections, same-line/adjacent label-value candidates, dates, emails and currency amounts with sources. Printed relationships are preserved; unsupported person/employer/financial relationships are not guessed. Latin script does not prove English. Other scripts require review.
- Unknown forms expose up to 40 editable printed fields through existing draft/confirmation controls. Up to 80 pairs and 160 entity occurrences remain in the evidence index, with explicit bound warnings. Complete bounded page text remains available. Unknown remains PARTIAL; no mandatory fields or authenticity are invented. No uncontrolled database columns or destructive migration.
- Added generic spatial table candidates using printed headers and aligned fragment coordinates. At least two rows are required; missing cells do not shift, crossing/merged fragments remain ambiguous. Existing native/specialized tables take precedence. This is conservative reconstruction, not universal merged-table understanding.
- Upload can request automatic local extraction, persisted against that new version's existing processing slot. Dispatch repeats ordinary ownership, current-version, real clean scan, quotas and review restrictions with expected-version binding. Historical files are not swept. AUTO_BLOCKED requests show manual retry guidance. No automatic external processing, confirmation or profile update.
- Added private extraction/parsing/secondary and per-image preprocessing/recognition timings. Existing models remain reused in persistent workers.
- Added header-region Hindi re-reading for a single raster page only when existing academic rows pass their supported checks. Uncertain rows/missing geometry use full-document routing. Original EXIF-upright coordinates are preserved without resizing/origin translation. Regional coverage is displayed; primary rows are retained and regional agreement is not whole-document agreement.
- Review displays generic evidence and editable fields beside the existing original preview. Complete report snapshots contain original/effective fields and the new metadata. Raw machine evidence remains immutable.

## Coverage boundaries

Existing bounded searchable/scanned/hybrid PDF, JPEG, PNG and DOCX processing remains. Specialized parsers cover supported passport/MRZ, academic, resume/employment, English-test, financial/funding, university and immigration/narrative layouts. Other identity/tax/certificate/accommodation forms can receive generic printed evidence; their names in requirements do not establish specialized support for every layout.

DOCX native sections, headers/footers, nested tables/merge metadata and embedded supported raster processing remain from Phase 4.3. Logical Word blocks are not rendered pagination. Unrestricted semantic extraction, universally accurate multilingual recognition and arbitrary merged-table relationships are not solved. Unsupported content must be reviewed.

## Complete original 35-requirement reconciliation

Verified means documented bounded local evidence here or in historical reports, not issuer/production certification.

| # | Requirement | Current classification and limit |
| --- | --- | --- |
| 1 | Repository audit | Verified; existing architecture reused. |
| 2 | Python compatibility | Verified native RapidOCR and isolated compatible Paddle. |
| 3 | Paddle install/benchmark | Verified local historical engine/API comparisons; diverse real advantage unestablished. |
| 4 | RapidOCR comparison | Verified bounded comparisons; retain model/configuration differences and failures. |
| 5 | Searchable PDFs | Verified native extraction, owner resume and exports. |
| 6 | Scanned PDF/image | Verified synthetic and owner academic image; representative real coverage pending. |
| 7 | Hybrid PDFs | Verified per-page native/render routing. |
| 8 | Quality/preprocessing | Partial: existing geometry/illumination candidates; physical-camera/glare calibration open. |
| 9 | DOCX | Verified bounded text/tables/embedded raster; not full Word rendering. |
| 10 | Classification | Partial: competing evidence and abstention, no universal/calibrated classifier. |
| 11 | Passport/MRZ | Partial: checksum/printed comparisons; representative identity layouts and issuer services open. |
| 12 | Marksheets | Partial: owner Class 10 and synthetic rows; other boards/years need acceptance. |
| 13 | Degree/transcripts | Partial: supported explicit grades/credits/semester/tables; arbitrary institutional relationships open. |
| 14 | English reports | Partial: supported labelled tests; representative actual layouts pending. |
| 15 | Resumes | Partial broad coverage: searchable owner resume verified locally; diverse scanned resumes pending. |
| 16 | Employment | Partial: supported labels/paragraphs; unrestricted prose relationships not inferred. |
| 17 | Financial/funding | Partial: Decimal checks, supported masking/amounts/rows; representative bank/tax/salary/GIC layouts pending. |
| 18 | Offers/immigration | Partial: supported labels/generic evidence; diverse actual layouts and issuer systems open. |
| 19 | Tables | Partial: academic/native Word/spatial candidates; ambiguous merged/multi-page relationships require review. |
| 20 | Confidence/evidence | Verified observed sources; no calibrated probability claim. |
| 21 | Deterministic validation | Verified implemented dates/numbers/marks/words/balances/MRZ, not every institutional policy. |
| 22 | Profile comparison | Verified existing supported fields; no generic automatic imports. |
| 23 | Cross-document comparison | Verified same-owner/current/clean scope. |
| 24 | Student review | Implemented; current targeted browser evidence below; full owner/device/accessibility acceptance open. |
| 25 | Controlled reconciliation | Verified explicit field/record/revision checks; no unconfirmed imports. |
| 26 | Human review | Verified assigned-consultant/revision controls; no fabricated approval. |
| 27 | Optional AI adapters | Historical offline/live synthetic evidence retained; new free-only live tests blocked. |
| 28 | AI privacy/cost controls | Existing consent/reservation/settlement/uncertain holds retained; production privacy/legal approval open. |
| 29 | Durable jobs/recovery/accounting | Existing local checks retained; new version-bound automatic dispatch tested; multi-host exercises open. |
| 30 | Schema/indexes | Existing schema preserved; additive concurrent sparse auto-dispatch index applied/valid locally. No new arbitrary columns; representative production plans open. |
| 31 | Security | Existing clean/current/owner/encryption preserved; new masking/region tests; production isolation/key custody open. |
| 32 | Accuracy benchmark | Partial: historical 200-file corpus retained, 24 new development forms; independent real held-out set missing. |
| 33 | CPU/RAM/performance | Partial: stage metrics and synthetic CPU/RSS/latency; no capacity/10,000-user claim. |
| 34 | Regressions | Actual counts below; mocks are not issuer/provider proof. |
| 35 | Documentation/GitHub | This tracker and aggregate evidence; delivery commit recorded in handoff. |

## Verification evidence

- Backend build/lint: passed; **33 suites / 280 tests** passed, including automatic-request version binding and restricted dispatch.
- Frontend build/TypeScript/lint and **67 form/navigation checks** passed. [Final targeted browser run](../testing/results/phase44-generalized-browser.json): **37 checks passed**, including actual synthetic academic OCR/corrections, automatic post-scan unfamiliar-form extraction, generic source/draft/export, desktop/tablet/mobile and consultant/student feedback. No uncaught page errors. The initial resume branch passed its recorded checks before a later failed navigation; that attempt is not counted as a full pass.
- Python: full run **178 tests plus four subtests** passed; repeated-label hardening then passed **10 focused tests**. Final table-bound/partial-status hardening passed **40 focused spatial-table, actual extraction and multi-engine tests**. One existing Pydantic config deprecation warning remains.
- [Live document API](../testing/results/phase44-generalized-http.json): **332 checks**, real loopback ClamAV/native/Paddle/PostgreSQL, encrypted report round trips, generic drafts and version-bound automatic dispatch without manual extraction.
- Profile/auth HTTP regression: **23 checks**, disposable synthetic identities/photos, no emails.
- [Unfamiliar forms](../testing/results/phase44-unfamiliar-forms.json): **24 development documents, eight title variants of one simple label-value layout x PDF/DOCX/PNG, 48/48 annotated fields, 24/24 correct UNKNOWN abstentions despite wrong upload hints**. These are not eight independent layout families and do not satisfy the requested new diverse-layout evaluation by themselves. Only two fields annotated per document. Median **168.535 ms**, p95 **5,236.53 ms**, maximum **5,713.04 ms**. Per-document CER/WER, CPU, sampled RSS and timings retained. Secondary disabled for isolated measurement. Not independent/representative real accuracy or complete-field precision/recall.

The small unfamiliar-form corpus had CER/WER 0 against its annotated generated text and sampled peak RSS ~847.5 MiB; these simple synthetic readings do not establish difficult-layout accuracy. Spatial-table tests use generated coordinate fixtures, not an independent image-table benchmark. [Automated accessibility subset](../testing/results/phase44-accessibility.json): zero violations, one check requiring manual review. The synthetic mobile academic screenshot was visually inspected locally; screenshots remain ignored/private. This is not a full device/assistive-technology audit.

Historical 200-file engine benchmarks and failures remain unchanged. Previously inspected/tuned samples remain development evidence. The 99% critical-field/98% table/95% classification targets are not claimed achieved on an independent representative set. Unannotated missing fields, relationships and high-confidence errors are not assigned invented metrics. Mandatory review does not establish recognition accuracy.

## Owner regressions and measured bottleneck

The same authorized resume and academic image were reprocessed locally, with no re-upload or external transmission. Structured values and table cells remained equal. Resume sources gained empty `fragments` defaults: an initial strict equality assertion failed; sanitized path comparison confirmed additive schema defaults, not changed employment/education. This failed assertion is not called an initial pass.

Resume: 10 populated fields, records preserved, observed native pipeline **190.78 ms**. Academic before region optimization: 12 populated fields/five rows, **95,721.56 ms** total; primary extraction **12,430.06 ms**, parsing **34.05 ms**, secondary **83,252.01 ms**. Primary recognition made one call (~11,479.82 ms); secondary initialization metadata ~3,925.58 ms. Most delay was secondary-path work; it was not all initialization. Shared-host contention/queue delay are not controlled SLA evidence.

Both remain unconfirmed; complete exports retain evidence. These owner samples are development cases, not independent held-out evaluation.

Final region-aware owner rerun preserved all structured fields, table cells and prior encrypted payload, but its guard selected **FULL_DOCUMENT**, not a crop. Observed total **73,975.65 ms**, secondary orchestration **63,022.84 ms**; secondary recognition **59,196.82 ms**, one call. This is not evidence of a crop speedup. Region selection/coordinate bounds are verified by synthetic tests; further real-region performance remains open. No resolution reduction or Hindi gate bypass was used to meet a target.

Two browser attempts stopped on account bootstrap after earlier successful checks. Their artifacts are retained as `phase44-browser-initial-failure.json` and `phase44-browser-retry-failure.json`, both `completed:false`. The latter recorded expected initial anonymous refresh 401 and a later refresh 409. The harness issued redundant full navigations immediately after returning to a protected page, allowing an in-flight rotating-cookie response to be lost. It now waits for protected-page bootstrap before the next navigation and uses the current in-memory bearer for synthetic API assertions. No application auth validation, cookie security, reuse detection or rate limit was weakened. Full rapid-reload/cross-tab session robustness remains an open auth acceptance gate; these failures are not counted as successful full runs.

The corrected targeted run completed with 37 passing checks, only the expected initial anonymous refresh 401, and no refresh 409. This supports the tested settled-navigation workflow, not universal race recovery.

## Open gates and consolidated owner actions

Additional Gemini testing is blocked: key/model metadata cannot establish exact free-tier eligibility/remaining quota. Phase 4.4 authorizes only verified free usage. No new generation/billing/upgrade or real-document transmission; previous ledgers/reservations remain intact.

All eight earlier gates and Phase 3 operational gates remain OPEN: complete owner visual/responsive/keyboard/device checks; interactive Google linking/login; exposed credential rotation and document-key migration; representative DB plans; production/distributed rate limiting/proxy/pool sizing; authorized shared storage/multi-replica validation; staged realistic 10,000-active-user load; approved legal policies. Scanner operations, host ACLs/isolation/streaming, off-host/PITR disaster recovery, retention and issuer integrations remain required. Previous local recovery/query-plan evidence is not production proof. No resources purchased or public deployment.

1. Open `http://localhost:3000/documents`; new uploads can request automatic local extraction. Compare original and candidates before explicit confirmation.
2. Retest existing resume/academic result, especially academic personal/Hindi text and calculation basis; never assume an absent maximum denominator.
3. Supply authorized additional academic, scanned-resume and financial samples. Keep separate development/held-out cases and private expected values via [owner workflow](../operations/OCR_OWNER_ACCEPTANCE.md). Never commit samples/annotations/screenshots.
4. Complete existing-password Google linking in Settings/Security and physical-device/accessibility acceptance.
5. For additional external synthetic tests, provide verified free-project/model quota evidence or separate scoped authorization. Sensitive real documents still require separate permission/privacy review.
6. Approve legal/privacy/retention, infrastructure and credential/key-rotation decisions before production.

Startup/shutdown/health commands remain in owner operations. **No Phase 5 without explicit owner approval.**
