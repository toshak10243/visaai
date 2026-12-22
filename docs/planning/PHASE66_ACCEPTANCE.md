# Phase 6.6 — document intelligence and on-demand retrieval

22 December 2026. Continues `e20e390`. **Approved intermediate foundation phase; functional delivery for review within the recorded synthetic/local scope, not universal OCR, approved real-private indexing or production readiness.** Original 15 major phases remain. Phase 7/8 not started; earlier manual acceptance/research/legal/infrastructure gates remain open.

## Delivery and verification

Existing OCR is retained. Added canonical v1/source binding, native DOCX headers/footer tables, headings/lists/textboxes/notes, complete long-fragment evidence, explicit unsupported-layout warnings and financial block masking. Review adds complete text search and independent local knowledge availability/consent controls. Historical machine payloads/reviews are not rewritten or automatically confirmed/imported.

Retrieval is separate: pinned offline local embeddings, explicit specimen authorization, PostgreSQL durable/fenced jobs, encrypted chunks+vectors, current clean confirmed version/review/consent checks, bounded keyword/cosine/RRF, exact structured evidence, multi-document source-bound contexts and separate published university/immigration adapters. No chatbot, SOP generation, interview UI, local generative model, new permanent database, paid call or real-document external transfer.

Documentation: [document architecture](../architecture/DOCUMENT_INTELLIGENCE_ARCHITECTURE.md), [retrieval architecture](../architecture/RAG_ARCHITECTURE.md), [security](../security/KNOWLEDGE_INDEX_SECURITY.md), [setup](../operations/RAG_LOCAL_SETUP.md), [test matrix](../testing/PHASE66_TEST_MATRIX.md), [extraction](../testing/OCR_EXTRACTION_BENCHMARK.md), [retrieval](../testing/RAG_RETRIEVAL_BENCHMARK.md).

Actual recorded checks: backend 44 suites/449 tests; Python 184 tests + four subtests; frontend build/TypeScript/lint and 74 form/navigation checks; isolated auth 55, vault 43, current portfolio 28; live ClamAV 34; protected knowledge 32; synthetic browser journey 14 checkpoints. Full suites overlap individual unit tests. An obsolete profile smoke failed the legal-consent 403 and is not passed; production consent was not weakened. Final browser/secondary results and exact runtime health are recorded in the final checkpoint below after execution.

Primary known OCR 49/49 annotated fields unchanged across 24 files; eight new DOCX header/footer table cells improve 0/8 -> 8/8. Unknown specimens remain PARTIAL. Final known-corpus p95 6889.42ms versus baseline 6417.48ms; no speed gain claim, cold/host contention caveats and preserved contended run. Initial local E5 hybrid full-ranking Recall@1 .875 versus MiniLM .8333 at higher RSS; see actual-engine and per-language JSON rather than claiming universal retrieval quality.

## Requirement reconciliation (original 50 sections)

| Sections | Classification / evidence |
| --- | --- |
| 1–4 authority/context/separation/stack | Implemented as additive foundation; native stack, original history and disabled generation preserved |
| 5 audit/baseline | Source inspected; original package snapshot baseline and known-corpus measurements; limitations documented |
| 6 canonical representation | Additive canonical v1 + backend binding/legacy adapter; logical DOCX coordinates absent, explicit bounds/warnings |
| 7 routing/security | Existing actual signature/structure and clean-version gate preserved/tested |
| 8 DOCX | Native structure improvements verified; floating visual order, external relationships/unsupported drawings remain limited |
| 9 PDF | Existing searchable/scanned/hybrid/geometry routes preserved; actual scanned PDF journey verified. Arbitrary corrupted/hidden layers not universally solved |
| 10–12 preprocessing/hybrid/language | Existing selective Rapid/Paddle/Hindi retained and regression-tested; real mobile/Hindi calibration remains deferred |
| 13 generic | Existing unknown understanding retained; logical/source structure expanded, UNKNOWN stays partial; no invented semantics |
| 14–17 specialized accuracy | Existing category parsers/validation preserved; synthetic regressions pass. Independent diverse academic/financial/passport/resume acceptance remains open |
| 18–19 evidence/review | Original evidence + separate effective corrections, revision binding, complete text/search; no auto imports/confirmation |
| 20–21 retrieval/model | Actual offline ONNX multilingual embedding evaluation; no LLM indexing/generation |
| 22 vector storage | PostgreSQL 18.6, pgvector unavailable. No privileged install; encrypted bounded fallback implemented; DB ANN is blocked/deferred |
| 23 protected index | Both chunks/vectors encrypted; synthetic scope tested. Real private indexing deliberately disabled pending approval/host security |
| 24 domains | Private index separate from read-only published/fresh university/immigration adapters; no global private mixing |
| 25–26 chunks/metadata | Label/relationship-aware bounded parts; encrypted evidence, stable IDs, result/review/model/consent binding; no searchable bank/passport identifiers |
| 27 selective consent | Explicit per-document allow/revoke, highly sensitive categories excluded; ordinary students cannot activate private indexing |
| 28–31 retrieval/routes/permissions/citations | Bounded hybrid/exact APIs, deterministic route hints, current authorization/source checks, insufficient keyword evidence and source-cited contexts |
| 32–33 lifecycle/jobs | Version/review/source/consent denial, cleanup, idempotency, retries, lease/fencing/recovery; verified locally, not multi-replica load |
| 34–35 future contracts | Evidence-context-v1 for future-sop/future-interview, bounded and purpose labelled; neither future phase implemented |
| 36–38 injection/API/UI | Inert untrusted contexts, authenticated bounded no-store APIs and shared light review controls; no commands/URL fetching |
| 39 performance | Actual local extraction/model/queue/HTTP evidence; no production capacity/latency claim; not every worst-case resource boundary calibrated |
| 40–42 benchmarks | Existing 24 known files + four DOCX development cases; 12-source/24-query model/deployed-engine comparison. Genuinely independent held-out real-data gate remains open |
| 43–45 security/E2E/failure | Real PG/model tests and actual scan/OCR/browser journey; some worker failure objects synthetic, accurately labelled; broader host/OOM/production chaos remains open |
| 46–48 restrictions/regression/memory | No new paid/external AI; ledgers intact; regression and permanent memory updated |
| 49–50 acceptance/delivery | Scoped reviewable foundation with explicit blockers, not final universal/private-index/production acceptance; Git delivery identifies verified commit |

## Owner actions and genuine dependencies

1. Review `/documents/:id/review` complete text/search/long records on desktop/mobile; real indexing must show disabled. Do not confirm inaccurate owner data.
2. Supply independently annotated authorized held-out samples privately for OCR/retrieval accuracy; tuned/development samples are not independent evidence.
3. Decide approved private indexing use cases/retention and arrange host/key/backup/legal review. Current encrypted local fixture tests do not authorize real sensitive indexing.
4. Provide approved native pgvector/staging/shared storage infrastructure if scalable DB vector search is required. No purchase/privileged install performed.
5. Preserve prior Google/linking/inbox/manual/device, catalogue 68-institution research, complete immigration/admissibility/FX/source monitoring, credential rotation, approved legal and production/10k gates.

Future SOP/LOR and interview consumers can use the explicit inert evidence contracts after their own owner authorization. No new generation permission follows from this phase. Final delivery must leave main and optional embedding services running with external generation off and ordinary indexing disabled.

## Final verified checkpoint

Final backend build/lint and 44 suites/449 tests passed after the source/response-bound checks; protected knowledge PostgreSQL suite passed32 checks including consent-generation changes during multi-document assembly and published source adapters. Python184 tests + four subtests and frontend production build/TypeScript/lint/74 checks passed. Current profile28, auth55, vault43 and liveClamAV34 are separate scoped results. Existing Pydantic deprecation remains; backend dev-tool advisories remain the earlier recorded open tooling work, not newly audited/cleared.

[Final actual browser inventory](../testing/results/phase65-phase66-browser.json):496 checks/62 route-role pairs/eight widths; zero overflow/page/server failures,25 scoped axe audits with zero violations/incomplete checks. [Actual synthetic journey](../testing/results/phase66-journey.json):14 checkpoints passed, including scanned PDF/native DOCX, real ClamAV, corrections/confirmation, encrypted indexing/citations/exact academic data, context assembly and revocation, existing catalogue/visa/support/session restoration. No mock is counted as a live scan. New populated-review scope had no axe violations and its desktop screenshot was privately visually inspected; physical devices/manual screen readers remain pending.

Actual isolated [Paddle](../testing/results/phase66-paddle.json) auth/stream/cancellation recovery and [Hindi](../testing/results/phase66-hindi.json) generated route checks passed. Final actual-engine E5 hybrid Recall@1 .875/Recall@5 1.0/MRR .925; English14/16, Hindi5/5, Hinglish2/3 top-1 on the tiny synthetic corpus. Scores are not calibrated answerability; source snippets require relevance review. The encrypted two-chunk PG fixture occupied16,557 payload bytes; this is not a general storage estimate. No reranker/DB vector index is claimed.

Main stack was restarted with synthetic-index activation removed. [Runtime evidence](../testing/results/phase66-runtime.json) confirms ports3000/4000/8000/8001/8002 HTTP200, ClamAV PONG, PostgreSQL SELECT1, separate embedding8003 health, provider keys absent from backend runtime, ordinary **and synthetic** indexing disabled and generation off. Services are left running for owner review at http://localhost:3000/documents. Optional embedding stop/start is independent; no production readiness.

Permanent context, all nine requested architecture/security/operations/testing/acceptance/provenance documents and documentation index are updated. Historical acceptance/benchmark artifacts remain preserved; new aggregate evidence uses phase66 names. Git delivery is the commit identified in the final message (or `git log -1`), avoiding a self-referential report hash. All earlier owner/research/production gates remain open; Phase7/8 await explicit authorization.
