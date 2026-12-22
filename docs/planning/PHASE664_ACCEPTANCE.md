# Phase 6.6.4 — document intelligence and multilingual evidence quality

22 December 2026. Baseline `fb27410096c8259f191f019fe349963a7b6f93ad`. **Targeted implementation and local model research delivered for review; final OCR/RAG accuracy acceptance is not achieved. Phase 7/8 remain on hold.** No production-readiness declaration. Previous acceptance reports, source failures, provider ledgers, student data and production gates remain intact.

## Root causes and implementation

[Before audit](../testing/PHASE664_FAILURE_AUDIT.md), [all original failures](../testing/results/phase664-failure-audit-before.json) and [individual after outcomes](../testing/results/phase664-regression-summary.json) reconcile every one of 106 scalar observations, 113 ordered table cells, 22 numeric associations, two classifications and twenty valid-query rejections. Numeric/classification observations overlap scalar failures and must not be added as independent bugs.

- Generated OCR row separators leaked into 97 values. Field association now reconstructs evidence-backed label/value views from the original fragments; it does not strip arbitrary signs, identifiers or punctuation. Original page text/fragments remain immutable.
- Compact academic headings prevented six fields/two classifications from dispatching. Academic classification now requires a compact heading plus independent corroborating labels. Upload category remains a hint.
- Native PDF tables lacked generic headers and character-level cell fragments. Native extraction now retains actual character-box fragments and recognizes amount/currency/balance-style tables without rasterizing reliable PDF text.
- Empty cells shifted later rows; wrapped cells lost continuation text. Explicit empty positions and original token geometry now support bounded column alignment and nearby same-column continuation, with original and continuation evidence. Ambiguous spanning cells are not silently forced into a column.
- Full regression caught geometry incorrectly overriding complete native delimiter rows and suppressing marks-range validation. Complete explicit rows now retain their own column order. Both the failure and subsequent fix are retained in the delivery history.
- RAG previously ignored untranslated native-script constraints. Support screening now treats unknown constraints conservatively in every script and checks negation polarity in both directions, including Hinglish. A small reviewed linguistic concept normalizer remains separate from entity translation; unknown entities/numbers are preserved. This improves safety but materially reduces Hindi support recall.
- Confirmed structured employment/education chunks may now carry optional scoped relationship facts. Differing values for the same organization, predicate and complete date interval surface a possible conflict even without the word “conflict.” Different employers/intervals do not automatically conflict. Historical chunks remain readable; no automatic reindex/migration or private indexing was enabled. Conflict detection is limited to matching scoped facts in the authorized candidate window; it is not a scan of all owner records. Conflicts require review and are not proof that either source is false.

## Exposed regression outcomes

These are exposed development cases, not independent real-world accuracy. A final fresh same-source 180-file run completed with the results below; the earlier first-pass/native-refresh observations remain separately preserved. The final artifact has180 records and is not a merged refresh.

| Measure | Previous Phase 6.6.3 | Recorded corrected result |
| --- | ---: | ---: |
| Scalar exact fields | 392/498 | 495/498 |
| Populated wrong / missing fields | 100 / 6 | 3 / 0 |
| Ordered table cells, including headers/empty cells | 1093/1206 | 1206/1206 |
| Numeric field associations | 62/84 | 84/84 |
| Parent classification | 178/180 | 180/180 |
| Populated fields with a source reference | 554/554 | 560/560 |

Of the specifically audited original failures: **103/106 scalar, 113/113 cells, 22/22 numeric associations and 2/2 classifications** resolve. Three OCR interword-spacing errors remain (`Bank7` rather than printed `Bank 7`). No spaces or owner values were manually invented to satisfy annotations. Source-reference presence does not establish value correctness or issuer authenticity. Exact-field/cell metrics cover annotated values; unannotated extra outputs are not comprehensively adjudicated. [Current observations](../testing/results/phase664-exposed-documents.json), [original first pass](../testing/results/phase664-exposed-documents-first-pass.json), [staged native refresh](../testing/results/phase664-exposed-documents-staged-native-refresh.json).

## New frozen document evaluation

[Manifest](../testing/results/phase664-document-manifest.json) freezes 24 distinct synthetic records across PDF, DOCX, PNG, JPEG, scanned PDF and hybrid PDF. Six development, six validation, twelve final-heldout records share **six structural recipes**. These are not 24 independently designed layouts; annotation is authored, not independently adjudicated. No final-heldout error was tuned away. A later general balance-header correction came from exposed records; heldout observations retain their actual earlier code timing. Do not advertise this as final-source independent real-data certification.

| Split | Exact fields | Ordered cells | Numeric fields | Numeric cells | Classification |
| --- | ---: | ---: | ---: | ---: | ---: |
| Development | 17/18 | 57/57 | 3/3 | 16/16 | 6/6 |
| Validation | 16/18 | 57/57 | 3/3 | 16/16 | 6/6 |
| Final heldout | **34/36** | **112/114** | **6/6** | **30/32** | **12/12** |

[Raw observations and normalized scoring](../testing/results/phase664-new-document-summary.json) preserve original values. A development DOCX newline initially counted as one error; whitespace-only scoring was applied consistently to both sides without changing extraction or truth. Heldout failures include two interword-spacing errors and two `90`→`06` numeric cell recognitions. Printed numeric-token recall and source-presence counts were not separately measured for this new corpus. Do not substitute table-cell matching for raw OCR recognition accuracy. Hindi/mobile-camera generalization and genuinely independent/adjudicated layout evaluation remain open.

## Actual local model comparisons

All downloaded weights were official, immutable-revision pinned and hash-verified before use. Inference was local/offline, with no remote model code or pickle weights. The research environment is isolated from existing OCR dependencies. No new model is adopted as an always-on runtime service.

| Component | Actual result | Resource / decision |
| --- | --- | --- |
| PP-DocLayout-S | Three exposed full pages, no table-labelled detection | 358,100,992 bytes peak RSS; small negative component result, not a universal model verdict |
| Table Transformer | Ten full-page/oracle-region inferences; cached-token ordered cells 1/27 full-page, 15/27 oracle crops | 783,331,328 bytes peak RSS; oracle crop is not automatic table detection |
| Multilingual MiniLM reranker | Same exposed top-five candidates; Recall@1 remained 97% | 1,451,384,832 bytes peak RSS; extra cost without measured ranking improvement |
| Multilingual mDeBERTa NLI | 31/36 authored claims correct; English 11/12, Hindi 9/12, Hinglish 11/12 | 1,359,613,952 bytes peak RSS; too error-prone/slow for automatic support acceptance |

Detailed licenses, revisions, dependency versions, hashes, warnings, latency and rejected alternatives: [document models](../testing/LOCAL_DOCUMENT_MODEL_COMPARISON.md), [tables](../testing/TABLE_MODEL_COMPARISON.md), [retrieval](../testing/MULTILINGUAL_RETRIEVAL_COMPARISON.md), [entailment](../testing/EVIDENCE_ENTAILMENT_EVALUATION.md). Full Docling/PP-StructureV3 and larger BGE inference were not performed; they are not falsely classified as tested. Memory contention during the NLI run is disclosed in the comparison. Existing native/RapidOCR/selective Paddle/Hindi architecture remains; no magic model replacement or new paid infrastructure.

## Retrieval safety and recall

The exposed 200-query run retains candidate ranking; **56/100 valid positives accepted, 100/100 negatives rejected**. English 39/40, Hindi 2/40, Hinglish 15/20 positives accepted. Six of the original twenty valid rejections resolve; fourteen remain. Thirty Hindi queries previously accepted by untranslated semantic fallback now abstain. The first stricter run (50 positives) is preserved separately. This is a material recall limitation, not a completion claim.

[New claim-derived multilingual retrieval](../testing/results/phase664-retrieval-results.json) uses 12 positive/24 negative cases derived from the frozen claim families. Candidate Recall@1=12/12, positive support 7/12, negative rejection 24/24. These are translated/correlated claims, not independently authored natural questions. No persistent index was created.

The exact trusted `fb27410` support function was also evaluated in memory on the same new cases: **9/12 positives, 17/24 negative rejections, seven false acceptances**, versus current 7/12 and 24/24. [Baseline comparison](../testing/results/phase664-claim-support-baseline.json). This explains the safety tradeoff; it does not justify hiding rejected valid queries. Candidate relevance, established support, factual correctness and permission to generate remain separate. Scoped structured conflict unit checks pass. A pure support-component replay of the twelve historical conflict queries (gold candidates supplied, not retrieval/index testing) accepted zero as facts: five returned conflict, seven abstained without detecting conflict. [Raw replay](../testing/results/phase664-conflict-support.json). Arbitrary implicit natural-language contradiction remains unverified.

## Verification and operational evidence

- Backend full regression: **46 suites / 492 tests passed**, production build/lint passed. Final support/provenance/routing checks passed **3 suites / 51 tests** after adding request-local query traces and own-property dictionary lookup hardening. These overlap the full regression and must not be added to it. No production schema migration was introduced.
- Python final parsing regression: **205 tests plus four subtests passed**, one existing Pydantic deprecation warning. Its elapsed wall time includes the owner pause/background period and is not usable performance evidence.
- Frontend production build/TypeScript/lint and **74 workspace checks passed**. No product UI redesign was added in this phase.
- Ordinary synthetic browser inventory: **496 checks / 62 role-route pairs** over eight viewports. No overflow/page/server failures or reported axe violation scopes. This is scoped automated checking, not blanket accessibility or owner acceptance. Synthetic admin mobile and student document-vault desktop screenshots were visually inspected; private screenshots stay ignored.
- [Controlled five-run profile](../testing/results/phase664-controlled-performance.json): first JPEG 17,459.74 ms, two warm JPEG runs 9,645.64/9,558.97 ms, native PDF 209.40 ms, DOCX 636.09 ms. Maximum sampled process RSS 790.71 MiB. Background build/test activity was not independently excluded; sequential refers to these five calls, not an exclusive host. No equivalent controlled old-code baseline, multi-worker memory, throughput, queue/database decomposition or 10,000-user capacity claim.
- [Final runtime evidence](../testing/results/phase664-runtime.json): frontend3001/backend4000/OCR8000–8002/embedding8003, PostgreSQL and ClamAV checked. Internal listeners are loopback; provider keys absent from backend; generation and ordinary/synthetic indexing disabled. Final ordinary restart, repeated496-check browser inventory and runtime verification passed before delivery. Port3000 is untouched.

Earlier automatic approval review blocked the final full synthetic-index journey and expanded grouped security/outage reruns with only `blocked-by-policy` detail. **These were not retried, split, disguised or rerouted.** The allowed browser inventory and transient, non-persistent embedding/function experiments do not pass those blocked gates. Live real-document upload→scan→review→confirmation, recovery/backup-restore, distributed/storage/staging and owner acceptance are not newly certified by these unit/browser results.

## Remaining work and owner actions

Local quality work remains: three exposed OCR spacing errors; heldout numeric/spacing failures; high-recall Hindi/Hinglish support without ignoring constraints; broader table/layout/multilingual/mobile data; complete provenance/false-acceptance measurements; arbitrary implicit relationship conflicts; full model-to-table end-to-end comparisons where justified. These are **not externally blocked merely because unresolved**. No universal supported-layout or 100% accuracy claim follows from this delivery.

Owner-dependent actions remain consolidated: authorize and provide separate development/adjudicated-heldout real samples through the private acceptance workflow; perform visual/device/keyboard and Google-linking acceptance; approve legal/retention/external-processing policies and credential/key operations; supply approved shared storage/staging and authorize realistic load/recovery checks. Do not send secrets or real documents to external AI. Production restrictions, Phase4 acceptance, Phase5 catalogue research (22 institutions/52 programmes; 68-institution backlog), Phase6 immigration/financial/FX research and all previous production gates remain open.

Recommendation: **do not close OCR/RAG accuracy acceptance or automatically start Phase7/8**. Confirmed structured records can be manually reviewed now; unrestricted retrieval-to-claim generation remains unsuitable. The final commit and sanitized Markdown ZIP are identified in the delivery message. No owner file, annotation, screenshot, credential or provider budget reset belongs in Git.

Original versus normalized query terms are separately auditable on236synthetic records in [normalization trace](../testing/results/phase664-query-normalization.json). Production code keeps this request-local; no private query logging was enabled. Model integrity was rechecked offline for23artifacts across four pinned revisions: [verification](../testing/results/phase664-model-integrity.json).

## Explicitly uncompleted measurement coverage

The layout experiment does not comprehensively score title/list/figure/caption/header/footer regions or reading-order completeness. Model-to-OCR cross-page/merged/adjacent table relationships, full complex-DOCX/mixed-script/mobile-camera accuracy, model crash-recovery exercises and full queue/database stage attribution are not newly established. Existing bounded parsers/review controls and regression coverage remain; missing measurements are not passed by proxy. Parent-compatible document classification is reported separately from specialized subtype identity. Unannotated extra outputs and complete source-value association require broader adjudication. These limits prevent final universal accuracy acceptance.

[Created/updated Markdown inventory and link/secret-pattern check](../testing/results/phase664-documentation-checks.json), [verification scope](../testing/results/phase664-verification.json). The sanitized ZIP contains Markdown only; referenced JSON/artifacts require the repository. Research components and local quality work remain distinct from external infrastructure/owner approval gates.

Local sanitized export: `.local-tools/documentation-exports/DigiAbroad_Project_Documentation_2026-12-22.zip` —143Markdown documents plus export manifest (144entries),11documents conservatively redacted. ZIP integrity and sanitized-payload checks passed; original Markdown files are unchanged by export. The ignored ZIP is not committed.
