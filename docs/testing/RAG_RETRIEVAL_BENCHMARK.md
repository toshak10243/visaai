# Phase 6.6 retrieval evaluation

Synthetic 12-source / 24-query annotated development corpus: education, employment, skills, projects, public programme/guidance specimens and untrusted instruction text. English/Hindi/Hinglish queries include literal terms and paraphrases. No LLM evaluation/generation or paid API. Script: `ai-service/scripts/benchmark_knowledge.py`; [aggregate results](results/phase66-retrieval.json).

Initial full-ranking comparison:

| Model | Hybrid Recall@1 / Recall@5 | Hybrid MRR | Query p50 / p95 | Observed process RSS |
| --- | --- | --- | --- | --- |
| Quantized multilingual MiniLM | .8333 / 1.0 | .9063 | 8.68 / 12.78ms | 465,563,648 bytes |
| multilingual E5-small | .875 / 1.0 | .9271 | 8.09 / 12.54ms | 814,571,520 bytes |

These are initial-run local observations; reproducible final JSON also evaluates the actual compiled backend engine (thresholded candidates, empty results and fusion), with by-language metrics. Full-ranking numbers must not be substituted for deployed-engine results. Query timing includes local embedding/ranking in the benchmark, not HTTP/auth/database/queue latency. Process RSS includes allocator retention, not a clean independent per-model peak or host capacity. The larger E5 improved synthetic semantic ranking enough to justify a provisional optional isolated runtime; it is not a permanent accuracy claim. MiniLM remains an evaluated candidate, not loaded alongside E5 in normal runtime. BGE-M3's larger resource/download requirements were not justified by this local foundation.

One relevant source per labelled query supports Recall@K, MRR, binary nDCG and Precision@5; the latter divides by five even for short result lists. No broad field precision/F1 is inferred. JSON includes actual-engine per-language results, so weak Hindi/Hinglish or vector-only performance is not hidden by aggregate averages. Synthetic missing-information behavior, current-version denial, unconfirmed/deleted/foreign sources, revoked assignment/consent and citation bindings are checked separately in [security](results/phase66-security.json) and [actual journey](results/phase66-journey.json).

Final actual deployed-engine E5 hybrid results: Recall@1 .875, Recall@5 1.0, Precision@5 .20, MRR .925 and nDCG@5 .9437. Top-1 by language: English14/16, Hindi5/5 and Hinglish2/3. These tiny counts are retrieval fixtures, not Hindi OCR accuracy or a universal language claim. The E5-oriented .72 similarity threshold performs poorly with MiniLM's different score distribution (actual vector Recall@1 .0417); full-ranking MiniLM metrics above are not a substitute. Switching models would require calibration/reindexing, not just changing a name. No threshold is currently an independently calibrated answerability score. Empty exact/keyword results explicitly show insufficient evidence; semantic passages remain candidates requiring relevance review, not generated answers.

Exact academic values use confirmed structured APIs, financial gaps use the existing deterministic engine and missing documents use the checklist. These are not vector/LLM arithmetic tests. Public domains read existing published fresh records by ID, not a newly built global semantic corpus. There is no reranker; it adds no measured necessity here. No score is calibrated confidence or proof a passage answers a question; ambiguous/unsupported evidence requires review. Independent held-out retrieval, real private indexing/security approval, production scale and full answer-quality evaluation remain open.
