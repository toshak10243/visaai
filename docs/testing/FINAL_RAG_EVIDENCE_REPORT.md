# Final RAG evidence report - Phase 6.6.3

## Current Phase 6.6.5 evidence — 24 December 2026

[Detailed evaluation](MULTILINGUAL_RAG_FINAL_EVALUATION.md), [acceptance](../planning/PHASE665_ACCEPTANCE.md). Fixed historical candidates:85/100 supported positives (English39/40,Hindi28/40,Hinglish18/20),100/100 unsupported rejected. All38 old Hindi rejects are individually traced:26 recover,12remain. New300 authored surface variants/30scenarios:150gold inclusions and150negative rejections, but ten positive cases have extra accepted sources; strict source-set correctness140/150, candidateR@1=134/150. Heldout85/90 exact source sets,90/90 negative rejections. Do not turn gold inclusion into100% factual support. No persistent index or generation; lexical normalization is not a translation/NLI model. Unknown constraints and scoped conflicts remain fail-closed; broad natural-language/implicit conflict accuracy is open.

## Current Phase6.6.4 evidence and recall limitation

[Acceptance](../planning/PHASE664_ACCEPTANCE.md), [exposed results](results/phase664-exposed-retrieval.json), [new claim-derived results](results/phase664-retrieval-results.json). Exposed positives56/100, negative rejection100/100; Hindi positives2/40 and Hinglish15/20. Six old valid rejections fixed, fourteen unresolved;30previously accepted Hindi queries now abstain. New12positive/24negative claim cases: candidateR@1=100%, positive support7/12, negatives24/24. Exact baseline support on same inputs accepted9/12positives but falsely accepted7/24negatives; current0false acceptances in this sample. Do not call ranking support or hide recall loss. Optional scoped structured conflict metadata is not arbitrary NLI. No real/private index or generation activated. [Model/NLI comparison](EVIDENCE_ENTAILMENT_EVALUATION.md).

22 December 2026. Synthetic, local, no generation. Final evidence acceptance remains open. Baseline `11b56d2`. Ranking and usable support are measured separately; neither establishes real-world factual truth.

## Implementation

The existing pinned local E5 and hybrid ranker are retained. A bounded domain vocabulary, morphology normalization and explicit query constraints screen both lexical and semantic candidates. Missing concrete attributes, quantities, negation mismatches and completed-credential claims against aspirations cannot be supplied by semantic similarity. Exact marks, dates, duration, money and checklist queries use deterministic structured-route contracts, including selected Hindi/Hinglish forms. Those routes are service hints, not invented answers or new generation endpoints.

Conflicts return no accepted evidence. Authorized, current, source-bound conflicting candidates are returned separately for human resolution. Current-version/consent/owner/assignment/scan checks remain mandatory before and after embedding. Future SOP/interview context remains inert and human-reviewed; no Phase 7/8 code or automatic claim generation was introduced.

This is not a general-purpose entailment model. Domain synonyms were calibrated on exposed development cases. A topical passage passing this deterministic screen is still unverified; arbitrary names, unseen language constructions, negation scope and implicit contradictions need further independent evaluation.

## New frozen evaluation

[Manifest](results/phase663-retrieval-manifest.json), [results](results/phase663-retrieval-heldout.json): 200 formulations, 20 positive and 20 negative semantic intents, five variants per intent. This is not 200 independent intents. Policy was frozen before evaluation; new errors were not used for tuning.

Positive Hindi includes natural translated queries without English topic anchors. Negative Hindi-labelled variants retain the English unsupported relationship plus Hindi framing. They are anchored mixed-language negatives, not proof of native Hindi negative reasoning. No real/private corpus was indexed.

| Metric | Result |
| --- | --- |
| Candidate recallAt1 | 97.00% |
| Candidate recallAt3 | 100.00% |
| Candidate recallAt5 | 100.00% |
| Candidate mrr | 98.50% |
| Accepted support positive | 100 |
| Accepted support negative | 100 |
| Accepted support negativeRejection | 100.00% |
| Accepted support falseAcceptance | 0.00% |
| Accepted support positiveFalseRejection | 20.00% |
| Accepted support recallAt1 | 80.00% |
| Accepted support recallAt3 | 80.00% |
| Accepted support recallAt5 | 80.00% |
| Accepted support mrr | 80.00% |
| Accepted support evidencePrecision | 100.00% |

Evidence precision here means returned IDs match authored gold IDs. It is not an entailment, issuer or factual-confidence measurement.

| Language label | Positive / negative | Accepted Recall@1 | Positive rejection | Negative rejection |
| --- | --- | --- | --- | --- |
| English | 40 / 40 | 97.50% | 2.50% | 100.00% |
| Hindi | 40 / 40 | 75.00% | 25.00% | 100.00% |
| Hinglish | 20 / 20 | 55.00% | 45.00% | 100.00% |


All 100 negatives abstained; 20/100 positives also abstained. Do not interpret abstention as successful usable retrieval. Candidate rankings and accepted evidence are distinct. Further multilingual support preservation remains open; the new corpus is now exposed.

## Exposed regression

Old Phase 6.6.2 set: 75/75 positives preserved and 75/75 negatives rejected, including all 22 historical false acceptances. Old Phase 6.6.1 set: 106/120 old-labelled positives accepted, 30/30 negatives rejected. Twelve of the fourteen non-accepted positives explicitly ask about conflicting records; they remain unusable and their bound candidates are visible. Of 108 non-conflict positives, 106 are accepted and two still abstain. Preserve the historical denominator and report conflict adjudication separately. The previous 30 rejected cases are individually listed in the [failure register](PHASE663_BUG_REGISTER.md).

## Optional local models

Metadata/license preflight only: [BGE reranker v2 m3](https://huggingface.co/BAAI/bge-reranker-v2-m3) (Apache-2.0, approximately 2.27 GB safetensors) and [mDeBERTa MNLI/XNLI](https://huggingface.co/MoritzLaurer/mDeBERTa-v3-base-mnli-xnli) (MIT, approximately 558 MB). Exact revisions, file sizes and hashes are in [preflight](results/phase663-model-preflight.json). No weights downloaded, inference run, measured latency/peak RAM or quality benefit established. Relevance reranking does not itself establish entailment. Host memory pressure was observed with simultaneous OCR/E5 work; a larger unmeasured model was not adopted. This is not a model-comparison benchmark.

## Acceptance

Candidate retrieval: implemented and measured within synthetic scope. Deterministic support guard: improved, not complete entailment. Negative rejection: passes this bounded corpus. Positive preservation: incomplete on new queries. Conflict abstention: retained. Safe unsupervised retrieval-to-claim generation: **not accepted**. Owner private-document retrieval acceptance and production gates remain open; ordinary and synthetic indexing are disabled after testing.
