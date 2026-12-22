# Phase 6.6.2 — targeted quality improvements, final acceptance pending

22 December 2026. Continues `85de2cf`. Targeted code changes and synthetic evaluation are delivered for review; **not all proposed quality targets are met**. No architecture rewrite, Phase7/8, real-document access/indexing, external generation or paid call. Historical benchmarks, student records, encryption contexts, document versions, review history and provider ledgers remain intact.

## P1–P3 completion matrix

| Priority / requirement | Actual disposition |
| --- | --- |
| P1 JPEG root cause / field association | Fixed demonstrated multi-label fragment/value association; development7/43→40/43, new100/104. Original evidence unchanged. Arbitrary layouts remain limited. |
| P1 PNG table grouping | Fixed slope-sensitive row projection; development3/63→63/63. New image tables39/54 show broader reconstruction remains incomplete. |
| P1 scanned PDF | Compact known labels now parse; development26/43→33/43, new103/104. No engine replacement or unsupported text correction. |
| P1 irrelevant retrieval / explicit outcomes | Separate support screen/outcomes and partial semantic backoff implemented and tested. New53/75 negatives rejected;22 false acceptances remain. Proposed95% rejection not met. |
| P1 positive-query preservation | Development90/120 positives accepted, new75/75. Old valid paraphrases still have25% false rejection; not hidden by new easier technical-anchor queries. |
| P2 hybrid PDF | Same association fixes across native/scanned evidence; development35/43→40/43, new103/104. No destructive repeated-header deletion or universal reading-order claim. |
| P2 classification/parser routing | Compact heading signals fixed; development109/120, new107/120. Unknown hint remains untrusted. Broad classification hardening is incomplete. |
| P2 general association / text / review | Conservative fragment evidence, immutable originals and current review controls preserved. Literal search highlighting/trim added. Existing structured editors/report/history remain. Arbitrary merged/complex tables and unsupported layouts remain open. |
| P2 owner acceptance | Private checklist maintained. No current owner-document authorization or real samples exercised. Real indexing remains disabled. |
| P2 future evidence reliability | Owner/current clean version/review/consent gates and exact-service routing preserved. Candidate/partial/conflict/insufficient outcomes explicitly unverified. General entailment, unsupported attribute and cross-record contradiction resolution remain incomplete. No generation implemented. |
| P3 performance / resource limits | Existing bounded workers/page/pixel/time/chunk limits preserved; per-file CPU/duration/timings, sampled/completion RSS and bounded fallback/PG observations recorded. No new dependencies/model downloads/pgvector or speculative concurrency. |
| P3 controlled stage profiling | Not fully established: no new consistent per-stage cold/warm/secondary/serialization/queue/DB distribution. Observational timing changes are not causal speedups. Further profiling is local work, not an external blocker. |
| Security / browser / complete regression | Final recorded checks below; no relaxed auth/scan/consent or automatic profile imports. Synthetic-only browser evidence is distinct from owner/physical-device approval. |
| Documentation / memory / delivery | New benchmark reports, defect register, handoff, recovery memory and sanitized archive updated. Final Git delivery identified in completion message and Git history. |

## Root causes and measured results

JPEG OCR correctly recognized text but grouped two labelled columns into one row; anchored field parsing consumed the following label/value. `field_association.py` creates per-fragment parsing views only when multiple known labelled fragments exist, preserving original page text/coordinates. PNG's rotated columns missed y-only row clustering; grouping now projects baselines using bounded median near-horizontal box slope. Scanned/mixed PDF OCR joined spaces inside known labels; matching permits compact known labels and heading signals without rewriting arbitrary values. These are demonstrated parsing/layout fixes, not claims of better underlying recognition.

Complete by-format before/after and new results: [document benchmark](../testing/FINAL_DOCUMENT_QUALITY_BENCHMARK.md), [summary](../testing/results/phase662-summary.json). Exposed development fields283/344→328/344; new held-out618/624(99.04%). New numeric field associations168/168, but ordered table cells264/324(81.48%) and classification107/120(89.17%). Six scalar misses include two wrong/four missing. Missing-warning recall/global spurious-field false acceptance are not fully annotated. Synthetic field targets do not close real-document accuracy.

New120files are20 authored semantic designs/ten families/two relationship recipes/six encodings, not120 independent layouts. Old120files are development data. Hashes and truth were frozen before new evaluation; no tuning used new results. Native PDF/DOCX geometry differs from equivalent rendered image variants. Complete-text metrics are linear diagnostic measures, not exhaustive visual completeness. Broad multilingual/mobile/merged-cell coverage remains limited. Historical failures/metrics stay unchanged.

[Retrieval benchmark](../testing/FINAL_RETRIEVAL_QUALITY_BENCHMARK.md): new150queries with75positives/75negatives,25+25intents across three languages. Positive Recall@1/3/5=1.0, MRR1.0, false rejection0/75. Negative rejection53/75(70.67%), false acceptance22/75(29.33%), accepted evidence precision77.32%. English/Hindi/Hinglish negative rejection17/25,19/25,17/25. Their positives25/25 each. These translations often retain technical English anchors; development positives remain90/120. Do not compare raw old ranking recall directly to accepted-evidence recall or claim independent real-world RAG accuracy.

## Evidence sufficiency and future modules

Support outcomes are RELEVANT_SUPPORT, PARTIAL_SUPPORT, CONFLICTING_EVIDENCE, NO_RELEVANT_EVIDENCE, INSUFFICIENT_EVIDENCE; missing index reports SOURCE_UNAVAILABLE. All carry `factualVerification=false`. The existing `EVIDENCE` transport status remains candidate-only: `evidenceSufficiency=NOT_ESTABLISHED`, untrusted source and no authenticity assertion. Numeric/category guardrails and separated local E5 backoff are heuristics, not entailment verification. Known conflict cues abstain; general contradiction detection is not solved. Aspirations are heuristically tagged separately, not proved facts. Exact academic/financial/catalogue answers must use their deterministic confirmed/source-backed services. Foreign/stale/deleted/revoked sources remain denied.

**Progression recommendation:** a separately authorized Phase7 functional effort may use explicit student-confirmed structured facts with manual review and its own support/security acceptance tests. Do **not** approve unsupervised retrieval-to-SOP/interview claims, real private indexing or final OCR acceptance. The open unsupported-attribute/table/classification defects affect students and future generated claims; their severity and owner/research/infrastructure/production classifications are in the [defect register](../testing/PHASE662_BUG_REGISTER.md). Phase7/8 have not started and require explicit owner authorization.

## Performance and operational evidence

Same exposed corpus old/new p50=1972.90/1927.48ms,p95=9322.65/7981.72ms,max=13511.20/11205.36ms; CPU623.909/620.482s and sampled process peak904.46/930.85MiB. Variable host/model contention prevents causal speed claims. New corpus p50/p95/max5680.50/10355.66/14372.88ms, CPU949.234s; maximum completion RSS193.07MiB is not peak and cannot establish reduced RAM. Full stage profiling remains open.

New embedding-only p50/p95=25.39/53.05ms; bounded160-chunk in-memory search p95=2.24ms/decrypt-parse2.79ms. Eight isolated PG keyword reads took1082.95ms aggregate. These are different workloads and exclude components; no overall API SLO, throughput, multi-replica or10,000-user capacity. Existing160chunks/document,3documents/context,5passages,1.5MBpayload,batch8/single inference remain. PostgreSQL/ClamAV/nativeRapidOCR/isolatedPaddle/Hindi/offlineE5 are preserved; no privileged pgvector install or infrastructure purchase.

Port3000 was occupied by another repository. The restart guard correctly refused to stop it. The helper now accepts explicit `--frontend-port 3001`; DigiAbroad is tested at **http://localhost:3001/documents**. Configured origin is set consistently; no CORS/state/cookie guard relaxation or unrelated process termination. Startup/shutdown/restart/health commands:

```powershell
python scripts/acceptance-local.py start --frontend-port 3001
python scripts/acceptance-local.py status --frontend-port 3001
python scripts/acceptance-local.py restart --frontend-port 3001
python scripts/acceptance-local.py stop --frontend-port 3001
python scripts/knowledge-local.py start
python scripts/knowledge-local.py status
python scripts/knowledge-local.py stop
```

Shared PostgreSQL/Redis Windows services are preserved by stop. Scanner stays mandatory/fail-closed, with project-owned fresh-definition supervision. External generation and ordinary real indexing remain disabled. Test-only synthetic indexing is restored disabled before delivery. Do not infer current health from this static report; consult final runtime evidence.

## Remaining owner and production gates

Use [owner checklist](../testing/OWNER_DOCUMENT_ACCEPTANCE.md) for authorized private images/academic/financial/complex Word/Hindi samples, corrections and explicit confirmation. No real sample was read, transmitted or indexed this session. Keep documents/annotations/screenshots/results private. No automatic profile imports or issuer verification.

Preserve OAuth/linking and physical-device/keyboard/screenreader/visual approval, legal/retention/operator approval, exposed credential rotation, actual inbox acceptance, catalogue22institutions/52programmes plus68remaining/deeper research, five incomplete visa bundles/admissibility/FX/source monitoring/professional review. Host/key/off-host backup/sharedS3/multi-replica/productionproxy/pool/distributedrate/streaming/10,000-user staging gates remain open. No universal accuracy, official authenticity, full phase acceptance or production readiness.

## Final verification checkpoint

- Backend production build/lint passed; **45 suites / 464 tests passed**. Twelve support-screen tests are included, not additional totals. Python **191 tests +4subtests passed**, one existing Pydantic deprecation warning.
- Frontend production build/TypeScript/lint passed; **74 workspace checks passed**. Changed harnesses pass syntax checks.
- Real isolated PostgreSQL: **55 auth/security,43 encrypted-vault,28 profile checks passed**. Auth uses fake transport in the isolated process; no real inbox delivery. Existing scan transport fixtures are not live antivirus accuracy evidence.
- Protected knowledge **37 checks passed**: encrypted payloads, current source/model/review/clean scan/consent/owner/assigned staff boundaries, fenced retries, races/revocation/deletion and bounded8parallel keyword reads. [Evidence](../testing/results/phase662-security.json).
- Actual optional embedding-worker stop/restart **6 checks passed**, RedisPING, sanitized503, OCR/login health and real384-dimensional recovery. [Evidence](../testing/results/phase662-outage.json). No shared Windows PostgreSQL shutdown.
- Actual isolated Paddle auth/stream/cancellation recovery passed its generated specimen. Hindi routing/candidate/review-required assertions passed; **alternative sourceEvidencePreserved=false remains open**, matching historical observation. These are not representative engine/Hindi accuracy benchmarks. [Paddle](../testing/results/phase662-paddle.json), [Hindi](../testing/results/phase662-hindi.json).
- Browser inventory **496 checks /62role-route pairs /8widths**, zero recorded overflow/page/server errors;25scopedaxe audits with zero violations/incomplete checks. [Evidence](../testing/results/phase65-phase662-browser.json). Not blanket accessibility or physical-device certification.
- Actual same-student journey **19 checkpoints passed**, including registration/email challenge/onboarding, clean image/DOCX/scannedPDF/JPEG and true mixed native/OCR PDF, correction/confirmation/controlled reconciliation, complete current report, literal highlighting/trim and group navigation, exact routing, local offline indexing/encryption/citations, irrelevant-query abstention, revocation/idempotency, replacement/version history/deletion, university shortlist, visa/private report, support and session restoration. [Evidence](../testing/results/phase662-journey.json). Explicit confirmation was only for disposable synthetic accounts; no owner extraction was confirmed.
- Final populated desktop screenshot inspected privately: original preview, source text, literal highlights and navigation readable in the retained navy/light shell. Screenshots/downloads remain ignored.
- Initial journey attempts timed out under OCR contention, exposed one stale hardcoded test origin and then revealed a duplicate-filename harness race selecting the previous scanned upload. Distinct filenames and consistent test origin fix the harness; mixed-method assertions were retained. Only final passing run counts. See bug register; no failed run is relabelled passing.
- Both120-file document runs and new150-query retrieval evaluation completed with zero external requests. All Markdown links in23changed/new Markdown files resolved; local credential-pattern scan of changed public source/artifacts found no matches. This is scoped hygiene, not a security certification.

Counts are separate scoped observations; do not add them into a product-certification total. Final Git commit/push is identified in delivery/Git history, with four new Markdown reports and19updated Markdown documents. Sanitized complete Markdown archive uses the existing export workflow. No previous acceptance report or ledger was overwritten.

Final live checkpoint: [runtime evidence](../testing/results/phase662-runtime.json) at2026-12-22T07:52:56Z verifies frontend3001,backend4000,native8000,Paddle8001,Hindi8002 healthy; PostgreSQL SELECT1 and live ClamAV PONG. Optional8003 loaded/local-only/generationfalse. Project internal listeners loopback-only, provider keys absent in backend, ordinary **and synthetic indexing disabled**. App is left running for owner review at http://localhost:3001/documents. No additional paid AI calls, external generation, real indexing or usage-ledger reset occurred.
