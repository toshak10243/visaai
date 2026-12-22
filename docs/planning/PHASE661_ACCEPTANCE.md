# Phase 6.6.1 functional evaluation — final acceptance pending

Continues `48a12f4`, 22 December 2026. Scope: independent authored synthetic document/retrieval evaluation, targeted review/navigation/performance/failure fixes and future evidence handoff. No Phase7/8, external generation, paid services, privileged infrastructure or real private indexing. Existing student data, security/history and prior acceptance reports remain intact.

Evidence documents: [document evaluation](../testing/INDEPENDENT_DOCUMENT_BENCHMARK.md), [retrieval evaluation](../testing/INDEPENDENT_RETRIEVAL_BENCHMARK.md), [bug register](../testing/PHASE661_BUG_REGISTER.md), [private owner workflow](../testing/OWNER_DOCUMENT_ACCEPTANCE.md), [handoff](PHASE7_HANDOFF.md). Historical reports/results remain unchanged. Actual final run totals and runtime evidence are recorded below after execution; missing runs must not be inferred passed.

## Scope reconciliation

| Requirement | Delivered scope / remaining limitation |
| --- | --- |
| Recovery/preservation/local stack | Existing native stack/security/context reused; no architecture rewrite or new database |
| New document corpus | 120 generated files,15families,8 shared layout recipes,6formats;15development/15validation/90held-out; frozen hashes/annotations |
| Complex DOCX/PDF/images | Native/scanned/hybrid, logical blocks/notes/tables/Unicode regressions; arbitrary visual Word layout, damaged layers and difficult real camera/multilingual coverage remain limited |
| Complete text/structure/tables | Per-file/per-family/per-format raw metrics, no hidden weak categories or universal accuracy; annotated field precision is not exhaustive false-positive measurement |
| Performance | Fresh OCR observations and bounded decrypt/search baseline/final; demonstrated repeated tokenization removed, no claimed OCR speed improvement |
| Retrieval | New150queries/20positiveintents/three languages; actual compiled ranking and negative returns disclosed; no ranking tuning on heldout |
| Insufficient evidence | Exact route avoids embedding; passage contract explicitly unestablished support. Open-ended irrelevance/answerability remains unresolved |
| Security/lifecycle/fallback | Encrypted payload/current source/review/consent gates preserved; isolated PG race/failure and actual browser checks separate; no plaintext index/pgvector install |
| Future SOP/interview | Inert evidence-only document contracts tested; full profile/preferences/programme/motivation composition deferred to explicitly authorized future phase |
| Browser/UI/regression | Actual synthetic local journeys/widths and scoped accessibility, not physical-device/owner approval |
| Owner/production | No real owner documents accessed; private checklist ready. All previous owner/legal/research/credential/storage/staging/production gates open |

No universal OCR accuracy, independent real-world RAG accuracy, official document authenticity or production readiness is asserted. A completed benchmark is not automatic owner acceptance. Real indexing stays disabled. Final closure requires owner review of actual results and unresolved limitations.

## Final recorded delivery

**Functional testing/fixes delivered for owner review; final document/retrieval accuracy acceptance remains pending.** The new tests expose real limitations, not universal completeness. Corpus:120files/15families/8sharedlayouts (90heldout), plus6development perturbations of one image;150retrievalqueries/20positiveintents,50perlanguage.

| Format | Files | Exact annotated fields | Mean CER / WER | Ordered table cells (aligned) |
| --- | ---: | ---: | ---: | ---: |
| docx | 30 | 86/86 | 0.1208 / 0.1670 | 126/126 |
| hybrid-pdf | 15 | 35/43 | 0.2970 / 0.4390 | 63/63 |
| jpeg | 15 | 7/43 | 0.0527 / 0.1803 | 63/63 |
| pdf | 30 | 86/86 | 0.0167 / 0.0618 | 114/126 |
| png | 15 | 43/43 | 0.0475 / 0.0873 | 3/63 |
| scanned-pdf | 15 | 26/43 | 0.0296 / 0.2402 | 63/63 |

Overall exact annotated fields283/344(82.27%); heldout197/258(76.36%). Corrected ordered table cells432/504; table numeric recognition240/240. Diagnostic meanCER0.0877/WER0.1755 with explicitly documented annotation limits. Full category/split/precision/recall/F1 results stay in linked reports; no aggregate hides weakJPEG/tables. Classification108/120broad labels. Missing-warning detection/global false acceptance are not fully annotated. Remaining structured errors are local accuracy work, not external dependencies.

Baseline/final new-corpus p501858.16->1972.90ms,p959847.65->9322.65ms,max15164.87->13511.20ms. CPU606.198->623.909s; sampled process peak913.01->904.46MiB. Different host contention/cold effects: **no causal OCR speedup claim**. Three120-file observations retained, including before-table-fix. Image-quality6variants24/24annotatedfields; first cold call14851.36ms,same-input warm4280.10/4868.19ms. One layout is not real-camera calibration.

Retrieval hybridR@1=0.9333,R@3/5=1.0,MRR=0.9667; English/Hindi/HinglishR@1=.925/.925/.950. All30negatives returned candidates at engine level; exact backend routing and explicit unestablished-support metadata mitigate misuse, **not a solved answerability detector**. No threshold tuning on frozen heldout. General production retrieval acceptance remains open.

- Backend final build/lint passed;44suites/452tests. Focused tests are included, not an extra total.
- Python final188tests+4subtests passed; one existing Pydantic deprecation warning. Native Word duplicate-table regression preserves genuinely distinct identical tables.
- Frontend final production build/TypeScript/lint passed;74workspace checks. Final spacing-only change rechecked through the actual populated journey.
- Isolated PostgreSQL:55auth/security,43encrypted-vault,28bounded-profile checks passed. Auth uses fake mail; no inbox delivery claim. Initial acceptance-suppression failure and safe test-process correction are in the bug register.
- Protected knowledge37checks passed: encryption, current source/review/model/scan, owner/staff, consent races, replacement/deletion, fenced jobs/retries/recovery,8parallel scoped keyword reads.8requests took1116.35ms under local contention; not throughput/capacity.
- Actual optional embedding worker outage/restart6checks passed; RedisPING, sanitized503, OCR/login health during outage and actual384-dimensional recovery. Other DB/worker failure fixtures remain scoped/injected, not a shared Windows database shutdown.
- Actual private Paddle auth/stream/cancel-recovery and native-to-Hindi selective routing passed generated specimens. Both pinned embedding model artifacts verified. Not broad multilingual accuracy.
- Browser496checks/62role-route pairs/eightwidths;25scopedaxe audits report zero violations/incomplete checks. Actual same-student journey16checkpoints passed, including clean image/DOCX/scannedPDF, corrections/confirmation/reconciliation/report, source navigation,eightwidths,exactrouting,localindex,citations,revocation,replacement/versionhistory/deletion,university/visa/support/sessionrestore. Final populated desktop screenshot inspected privately after shared spacing fix; original preview/text controls readable. Physical devices,screenreader and owner acceptance remain separate.

Source/security boundaries preserved: ordinary real indexing disabled even in synthetic mode, no external/private transfer or paid generation, no usage-ledger reset, no plaintext vector store/pgvector install, existing encryption/history/ClamAV/legal/auth untouched. Internal listeners verified loopback-only. [Final runtime](../testing/results/phase661-runtime.json) timestamps actual health and confirms ordinary/synthetic indexing off and provider keys absent from backend runtime. Required services remain running at **http://localhost:3000/documents**.

### Consolidated owner actions and remaining work

1. Use [private document checklist](../testing/OWNER_DOCUMENT_ACCEPTANCE.md) for authorized resumePDF/DOCX,school/university/degree/employment/complexWord/Hindi-English samples; no real samples were opened this session. Explicitly review/correct/confirm; never index real samples or transmit externally.
2. Review known local extraction/table/reading-order/annotation and irrelevant-query weaknesses before acceptance. Further fixes must reclassify consumed heldouts and use new evaluation cases. A universal accuracy claim is unsupported.
3. Preserve ownerGoogle secure-link/login,physical-device/keyboard/screenreader,approved legal/retention/operator,credential rotation and inbox acceptance gates.
4. Catalogue22institutions/52programmes and remaining68institutions/deeperfacts remain deferred. Five immigration bundles remain incomplete; evidence admissibility/professional review/FX/source monitoring remain deferred.
5. Host/key/backup/privacy approval for real indexing,approved sharedS3/multi-replica,pgvectorstrategy,productionproxy/pool/distributedrates/streaming/off-hostDR and10,000-user staging remain externally dependent. No privileged installation or purchase attempted.
6. Read [Phase7 handoff](PHASE7_HANDOFF.md): document-evidence contract is reusable, but full profile/preferences/programme/motivation composer and support adjudication are not implemented. **Phase7/8 not started; explicit owner approval still required.**

Permanent context,session/architecture/lessons,pending work,roadmap and documentation inventory updated. Final commit/push is identified in the delivery message/Git history; no self-referential commit hash is fabricated in this report. Sanitized Markdown archive remains local/ignored. No production-readiness or final accuracy acceptance declaration.
