# Phase 6.6.1 retrieval evaluation

New frozen synthetic corpus: 20 positive intent families, six authored queries per intent (two English, two Hindi, two Hinglish), plus 30 insufficient/exact-route queries: **150 queries, 50 per language**. This is not 150 independent users or externally authored adjudication. Twenty passages cover projects, education, employment, skills, achievements, aspirations, fictional public guidance, conflicting job records and untrusted instructions. Public test text is explicitly fictional, not new immigration or programme data.

[Manifest](results/phase661-retrieval-manifest.json) was frozen before running the existing pinned E5 model and compiled deployment ranking engine. No ranking threshold/model tuning uses this corpus. Baseline and final reuse identical annotations and vectors generated from the same pinned model. Source IDs are checked against the manifest; valid IDs alone do not establish semantic citation support.

[Baseline](results/phase661-retrieval-baseline.json), [final](results/phase661-retrieval-final.json) report Recall@1/3/5, fixed-denominator Precision@5, MRR, language slices, failures, warm embedding latency and model initialization. Positive queries have one annotated source; related alternatives are not exhaustively labelled. Negative queries include requests that belong in existing exact services. Engine-level negative return rates are therefore reported separately from backend route enforcement.

Important observed limit: cosine threshold/RRF can return passages for irrelevant queries. A retrieved passage is **not proof that an answer exists**. The context contract now explicitly reports `evidenceSufficiency=NOT_ESTABLISHED` and `relevanceIsFactualConfidence=false`; consumers must validate support/conflicts and abstain. No LLM or fabricated answer is used. This does not solve open-ended answerability. Exact English grade/funding/checklist requests recognized by the existing deterministic router now return `STRUCTURED_SERVICE_REQUIRED` before embedding, after authorization. Multilingual routing coverage remains limited; do not claim complete Hindi/Hinglish exact intent recognition.

Future context preserves untrusted-source boundaries, current version/review/consent IDs, citations and corrected versus confirmed-machine provenance. It supplies document passages, not a complete Phase 7/8 application context composer. Selected programme/preferences/motivations need separately authorized typed integration in the future phases. Aspirations must never become achievements merely because retrieved. No SOP/LOR, interview, chatbot or generation implementation is included.

Bounded fallback performance: [baseline](results/phase661-bound-baseline.json), [final](results/phase661-bound-final.json), 10/40/80/160 generated chunks. AES-GCM microbenchmark measures encryption size/decrypt+parse/search separately, not DB network/key-envelope overhead. PostgreSQL concurrent scoped reads are a separate isolated harness measurement. No ANN, scalable vector DB or 10,000-user claim. No privileged pgvector installation.

## Final recorded results

150queries/20sources, frozen model/annotations unchanged. Keyword R@1=.5917; vector=.9500; hybrid=0.9333, R@3=R@5=1.0000, MRR=0.9667, fixed-denominatorP@5=0.2000. CitationIDs valid, not independent semantic citation adjudication. Warm embedding p50=19.72ms,p95=40.20ms; initialization=8580.65ms under shared host load. Full rankings/threshold unchanged from baseline, as expected after a semantics-preserving tokenization optimization.

| Language | Positive / negative queries | Hybrid R@1 | R@3 / R@5 | Negative queries returning passages |
| --- | ---: | ---: | ---: | ---: |
| English | 40 / 10 | 0.9250 | 1.0000 / 1.0000 | 10/10 |
| Hindi | 40 / 10 | 0.9250 | 1.0000 / 1.0000 | 10/10 |
| Hinglish | 40 / 10 | 0.9500 | 1.0000 / 1.0000 | 10/10 |

**All30negative queries returned vector/hybrid candidates**; keyword returned7. Some exact requests are now intercepted by the actual backend router, but the ranking benchmark deliberately measures the unchanged engine and does not relabel this failure as success. Eight positive hybrid top1 misses include near-neighbour/conflicting-role/language phrasing; all annotated positives appear within top3. Full failure IDs/returned candidates are in JSON. Hindi/Hinglish measures test cross-language retrieval against English sources, not Hindi image OCR. No tuning on this corpus, no general answerability claim.
