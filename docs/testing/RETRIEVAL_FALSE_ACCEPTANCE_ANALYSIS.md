# Retrieval false acceptance analysis - Phase 6.6.3

## Phase6.6.4 new natural-language claim counterexamples

On36frozen claim-derived queries, trusted baseline fb27410 support accepted seven unsupported cases (English2,Hindi3,Hinglish2). Current support rejects24/24negatives; positives fall9to7/12. Exact [baseline](results/phase664-claim-support-baseline.json), [current](results/phase664-retrieval-results.json) and [limits](../planning/PHASE664_ACCEPTANCE.md). Unknown script constraints and negation require evidence, not high cosine. This small correlated component sample is not universal precision or a full natural-question corpus. Existing exposed200negative acceptance remains0/100, while Hindi recall worsens; both dimensions must remain visible.

The twenty-two previous errors were unsupported relationships, not failures to find a related topic. See every query and before/after outcome in the [complete register](PHASE663_BUG_REGISTER.md) and [machine matrix](results/phase663-failure-audit-after.json).

Root: the old lexical 60% overlap gate and separated semantic backoff could accept a source about a project while ignoring an absent technology, institution, employer, award, financial amount or guarantee. Similarity is not evidence sufficiency. The support constraint guard now runs on both paths. Numeric quantities must be present; aspiration is not completed qualification; negation cannot be silently discarded. Candidate ranking remains separate.

All twenty-two now abstain in exposed regression. All 100 new negative formulations also abstain. This does not prove universal false-acceptance elimination: the new negative set has only twenty relationship intents and Hindi framing retains English anchors. All 100 new positives are retained in the denominator; twenty still reject. The initial overly strict guard rejected 64/120 old positives; it was corrected using exposed development data before new evaluation. No global cosine threshold was raised to manufacture the result.

Conflicting role records are visible as separate source-bound conflict candidates and never approved facts. Raw quoted instructions remain untrusted data; no action/generation is authorized by retrieved content. General multilingual entailment, implicit contradiction detection and real private-corpus acceptance remain open. Do not enable autonomous SOP/interview generation from these results.

[Full metrics and model preflight](FINAL_RAG_EVIDENCE_REPORT.md). Paid/external generation, new infrastructure and real indexing remain disabled.
