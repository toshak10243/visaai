# Phase 6.6.5 — OCR correction, multilingual recovery and owner acceptance

24 December 2026. Owner-authorized continuation from `0973744a05a173ba7d0f55bea491e31107aeab04`. **Functional quality improvements delivered for review; final OCR/RAG accuracy and production acceptance remain OPEN.** Phase 7/8 are not authorized. Historical results, provider ledgers, clean-version authorization, encryption, confirmation, queues and branding are preserved.

## Delivered changes

- Bounded local region recovery preserves the original reading and supplies separately labelled alternatives. At most three eligible regions per page, bounded crop/upscale pixels and a bounded recovery time are used. Long potential account/identity numbers are excluded from this helper. No value-specific `06`/`90` replacement, invented spaces, automatic confirmation or profile reconciliation.
- Cropped RapidOCR recognition disables the line orientation classifier for that alternative only; mutable engine options are restored under the existing lock, including on failure. Both upright and inverted hypotheses remain review evidence. Optional recognition failures do not erase primary extraction; job deadlines/memory failures are not swallowed. Short numeric readings can be confidently inverted, so confidence alone is not the final trigger.
- Review UI displays uncertain originals and local alternatives in keyboard-operable disclosure controls. Coordinate-frame limitations are explicit; crop coordinates are not falsely highlighted as original-document coordinates. Existing structured/table correction controls remain separate from immutable machine history.
- DOCX embedded raster discovery now includes first/even/default header and footer parts, while shared linked parts are processed once. Repeated image bytes retain occurrence references. Word separator machinery is excluded from note text. Native paragraphs/headings/lists, long text, notes, textboxes, nested/merged/empty/repeated tables and mixed-script preservation retain existing bounds. Word logical order is not rendered pagination; unsupported drawing/image/layout coverage is not universally certified.
- Finite reviewed lexical concepts and four compositional phrases align selected Hindi/Hinglish terminology symmetrically with source text. Original query, Unicode-normalized text, concept-normalized text and tokens remain distinct, request-local diagnostics. Devanagari digits receive one-to-one digit conversion; unknown entities, numbers, polarity and constraints survive. This is not a general translation/NLI model.
- Exact-history, qualification-location, experience-duration and selected Hindi financial questions route to existing authorized structured service contracts. They do not perform arithmetic through similarity or invent answers. Existing confirmed-version/review/assignment checks stay in place. Scoped structured conflict tests cover multiple predicates; arbitrary implicit contradictions remain unresolved.

## Actual OCR results

Fresh 180-file exposed regression: **495/498 scalar fields, 1206/1206 ordered cells, 84/84 numeric field associations and 180/180 parent classifications; zero failed files**. Primary correctness is unchanged, deliberately: alternatives are not silently substituted into benchmark values. Three primary interword-spacing errors remain. [Raw regression](../testing/results/phase665-exposed-documents.json).

Known-failure local diagnosis found upright region readings recovering all five inspected spacing occurrences and both inverted numeric occurrences across five synthetic files. The original `06` had approximately 0.99996 recognition confidence; upright crop read `90`, inverted crop read `06`. Confidence is not calibrated correctness. Diagnostic recovery is **not** seven automatic primary fixes or independent accuracy. [Original diagnosis](../testing/results/phase665-known-region-diagnosis.json); final trigger verification is recorded separately. No real document was accessed.

New frozen authored stress corpus: 12 distinct semantic records/layouts, six formats, four development/two validation/six final-heldout cases. It is not independently human-authored/adjudicated real evidence. [Manifest](../testing/results/phase665-document-manifest.json), [untuned first pass](../testing/results/phase665-new-documents-first-pass.json).

| Split | Scalar fields | Ordered table cells |
| --- | ---: | ---: |
| Development | 11/11 | 21/21 |
| Validation | 6/6 | 12/12 |
| Final heldout | **15/18** | **30/39** |

Heldout failures include an unconstructed loan fee table and a fee receipt classified UNKNOWN with three absent structured fields. Raw subtype classification differs from compatible parent-family grouping (`funding` vs financial; degree within academic); these distinctions are retained, not silently rewritten. All four annotated long-tail/mixed-script native DOCX spans were preserved; two genuinely repeated tables remain two. These sparse annotations do not establish complete DOCX or Hindi image OCR accuracy. Missing-field/source-value correctness and unannotated extras need broader adjudication.

## Actual multilingual retrieval/support results

Fixed historical candidate replay, not a new ranking benchmark:

| Language | Phase 6.6.4 valid accepted | Phase 6.6.5 valid accepted | Unsupported rejected |
| --- | ---: | ---: | ---: |
| English | 39/40 | 39/40 | 40/40 |
| Hindi | 2/40 | **28/40** | 40/40 |
| Hinglish | 15/20 | **18/20** | 20/20 |
| Total | 56/100 | **85/100** | **100/100** |

Of all 38 previously rejected Hindi positives, 26 recover and 12 still abstain. Of five rejected Hinglish positives, three recover and two remain. Every case, original query, normalization trace, absent source terms and actual outcome is retained in [the complete audit](../testing/results/phase665-exposed-support.json). No wrong positive source was accepted in this exposed replay. Topic relevance still does not establish facts.

New 300-query frozen evaluation used the existing authenticated offline E5 worker, keyword/hybrid ranking and support functions; vectors were transient, with **no persistent index**. There are 100 questions per language, 50 supported/50 hard-negative each, **30 authored scenarios with five positive/five negative surface variants each**, not 300 independent natural intents. Development, validation and final-heldout scenarios do not repeat across splits. [Frozen manifest](../testing/results/phase665-query-manifest.json), [unaltered first pass](../testing/results/phase665-new-retrieval-first-pass.json).

All 150 supported queries included a labelled gold source; all 150 unsupported queries abstained. **Ten supported Hinglish queries additionally accepted another record**, so exact accepted-source-set correctness is only **140/150**, not an unqualified 100% support result. Some broad topic questions have overlapping source meanings; those extra passages remain unadjudicated errors under the frozen single-source annotation. They were not removed after seeing results. Candidate Recall@1 is **134/150**. Final heldout: gold found 90/90, exact accepted-set correctness **85/90**, negatives 90/90 rejected, candidate top-one 80/90. These are correlated authored questions, not final independent natural-language acceptance.

## Verification and limitations

- Backend full regression: **46 suites / 510 tests passed**; build and lint passed. Later diagnostics-only changes receive focused final verification. Overlapping focused checks are not added to the total.
- Python full rerun: **214 tests plus four subtests passed**, one existing Pydantic deprecation warning. An earlier run had three controlled-provider mock failures because acceptance mode correctly blocked dispatch even for their mock transport; those tests now explicitly isolate their environment. Runtime provider restrictions were not weakened, and mock transport makes no external call.
- Frontend production build/TypeScript, lint and **74 workspace checks passed**. Ordinary synthetic browser inventory: **496 checks / 62 route-role pairs**, no overflow/page/server failures or reported axe-violation scopes. This does not certify every populated review or owner journey. A populated frontend-only review fixture is separately identified from actual backend persistence and the blocked full journey.
- PostgreSQL/encrypted-filesystem vault: **43 checks passed** with controlled parser/scanner fixtures, not new antivirus accuracy. Auth/profile and final runtime results are recorded in the delivery verification artifact. The initial auth fixture was affected by synthetic-mail acceptance suppression; no real message was sent.
- New OCR/retrieval timings include ordinary host contention and are not comparable speedup/capacity results. Exact controlled measurements, once recorded, have their own artifact. No 10,000-user or production claim.

Previously blocked full synthetic-index journeys and grouped expanded security/outage reruns were **not retried, split, disguised or rerouted**. Ordinary UI inventory, offline/pure component tests and transient embeddings do not close those gates. No pgvector/model/provider purchase, new weights, real indexing, real-document access, budget reset or paid call occurred.

## Owner actions and remaining work

1. Review `http://localhost:3001/documents`. Authorize specific private real samples before agent access: resume PDF/DOCX, Class 10/12/BCA/MCA records, degree/employment, complex Word, mixed Hindi-English and mobile-image cases. Keep separate development and untouched evaluation cases; use [private acceptance operations](../operations/OCR_OWNER_ACCEPTANCE.md).
2. Compare full text, tables, original evidence, alternatives and corrections. Record expected/incorrect/missing values privately; do not auto-confirm or index. Local preview is not issuer authenticity. Broader real-device/visual/Google-linking acceptance remains open.
3. Local quality remains open: conservative Hindi paraphrase recall, 12 old Hindi/two Hinglish abstentions, source-set precision, arbitrary implicit conflicts, primary spacing/numeric ambiguity, loan/fee layouts, broader multilingual/mobile/DOCX geometry and independently adjudicated data. These are not infrastructure blockers merely because unresolved.
4. Preserve all previous legal/retention/credential/key, representative DB/resource, shared-storage/multi-replica, production proxy/distributed rate-limit, backup/off-host recovery and staged 10,000-user gates. Phase 5's 68-institution research backlog and Phase 6 immigration/evidence-admissibility/FX/source-maintenance research remain deferred.

**Recommendation: do not close final OCR/RAG accuracy acceptance or start Phase 7/8 automatically.** Confirmed structured inputs remain the preferred future contract; motivations/aspirations are not completed credentials. Final commit, timestamped safe runtime and sanitized documentation export are reported after verification. No production readiness is declared.

## Final verification checkpoint ? 25 December 2026

Final stable-source recovery tests: **9/9 passed**; focused backend support/routing: **57 passed**, included/overlapping with the full regression coverage above. PostgreSQL auth **55**, vault **43**, bounded portfolio **28** passed. No actual email or external provider request was sent. [Delivery verification](../testing/results/phase665-delivery-verification.json).

Populated review component: three viewports (1440/768/390), keyboard disclosure, complete long textarea tail, no horizontal overflow and scoped axe zero violations/incomplete checks. This fixture uses genuine synthetic account authentication but intercepted document responses; **it does not test upload/scan/persistence/confirmation end to end**. The agent inspected the private mobile viewport screenshot: region text wraps, the focused disclosure is visible and the fixed mobile navigation does not overlap the displayed card. Owner visual approval remains open. Earlier form/full-page screenshot timeouts are failed harness attempts, not passed observations. [Component evidence](../testing/results/phase665-review-ui.json).

A separate final sequential component sample measured cold JPEG **5.452 s**, warm JPEG recovery-on **2.795/2.886 s**, recovery-off **2.915/2.801 s**, native PDF **115.89 ms**, native DOCX **234.97 ms**, peak process RSS **785.96 MiB**. Region helper measured **17.68?20.74 ms** in these one-region samples. Host activity was not independently excluded; four warm samples do not establish an improvement, throughput or capacity. The much slower earlier contended run is preserved, not discarded. CPU seconds are retained per call. [Final sample](../testing/results/phase665-component-performance-final.json), [earlier contended sample](../testing/results/phase665-component-performance.json). Query normalization, evidence-assessment and local embedding batch timings are summarized in delivery verification; embedding peak memory was not measured.

Final trigger replay preserves all seven inspected correct crop alternatives across five synthetic files, with no primary replacement. [Replay](../testing/results/phase665-known-region-regression.json). New authored document parent-compatible classification is **11/12**, strict subtype **8/12**; these are different measures, neither universal classification accuracy. No independently human-adjudicated real-document result exists in this delivery.

Ordinary safe restart completed on 25 December: frontend **3001**, backend **4000**, OCR **8000/8001/8002** healthy; PostgreSQL SELECT 1 and ClamAV PONG passed. Offline embedding service **8003** is loopback/authenticated, generation false (weights lazy/not loaded at the health observation). Provider keys absent in backend; ordinary/synthetic indexing and generation disabled. Port 3000 was untouched. This is timestamped local health, not continuous availability or production approval. [Runtime evidence](../testing/results/phase665-runtime.json).

Permanent recovery records and handoff were updated. The dated sanitized Markdown archive is `.local-tools/documentation-exports/DigiAbroad_Project_Documentation_2026-12-25.zip`; its aggregate integrity/privacy audit is [export evidence](../testing/results/phase665-documentation-export.json). Private images/documents/annotations, credentials, uploads, database dumps and binaries are excluded. Delivery commit is the subsequent Git commit containing this report; no fabricated self-referential SHA is embedded.
