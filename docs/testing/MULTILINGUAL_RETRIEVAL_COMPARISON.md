# Phase 6.6.4 — multilingual retrieval comparison

The [actual MiniLM cross-encoder run](results/phase664-model-reranker.json) reranked the same exposed Phase 6.6.3 top-five candidates for 200 queries. Positive Recall@1 remained 97%, matching the candidate baseline. No unsupported claim was accepted by this experiment: it performs relevance ranking only, not support validation or generation.

Warm batch-of-up-to-two latency: median 92.89 ms, p95 157.06 ms, maximum 450.09 ms across 600 batches. Sampled peak RSS 1,451,384,832 bytes. Input limit 192 tokens uses truncation; truncation frequency was not separately measured. These are CPU component measurements, not concurrent application latency. No runtime adoption is justified by equal Recall@1 with added memory/latency.

The old benchmark's Hindi negatives contain English anchors and cannot establish fluent Hindi rejection quality. New natural Hindi/Hinglish claim tests are reported separately in [NLI evaluation](EVIDENCE_ENTAILMENT_EVALUATION.md); claim classification is not end-to-end multilingual retrieval. Unknown native-script constraints now trigger conservative support abstention, just as Latin constraints do. This can reduce paraphrase recall; do not claim all twenty prior valid rejections are resolved.

Official pinned model: [multilingual MiniLM cross-encoder](https://huggingface.co/cross-encoder/mmarco-mMiniLMv2-L12-H384-v1), upstream Apache-2.0 declaration. Existing E5 and retrieval architecture remain intact; real indexing and external generation stay disabled.

Final deterministic support results: exposed positives56/100 (English39/40,Hindi2/40,Hinglish15/20), negatives100/100rejected; six old false rejections resolve, fourteen remain. On the new36claim-derived retrieval cases, baseline fb27410 accepted7unsupported claims versus0current, while positives fall9to7/12. See [exact baseline](results/phase664-claim-support-baseline.json), [current](results/phase664-retrieval-results.json). This is a documented safety/recall tradeoff, not completed multilingual understanding.
