# Final retrieval quality benchmark — acceptance pending

22 December 2026, baseline `85de2cf`. [New frozen corpus](results/phase662-retrieval-manifest.json), [held-out results](results/phase662-retrieval-heldout.json), [exposed development observations](results/phase662-retrieval-development.json).

## Separation and method

Old150-query/20-positive-intent set is development data. Final support policy was selected there, then frozen before new evaluation. New150queries contain75positive/75negative queries:25 positive and25 negative intents translated into English/Hindi/Hinglish,50 queries/language. Twenty-five new source passages cover projects, skills, education, employment, achievements, aspirations and fictional programme/immigration observations. Hindi/Hinglish queries often retain English technical anchors; translations are not150 independent intents. Synthetic programme/guidance text is not official catalogue/immigration evidence. No real document indexing or provider generation.

Actual pinned local E5 vectors plus compiled hybrid candidate ranking and final support screening were used. Thresholds are model/corpus-specific development observations, not calibrated truth probabilities. Lexical known category/numeric checks and query coverage precede a separated top-semantic backoff(score≥.82, margin≥.02). Backoff yields PARTIAL_SUPPORT. Lexical overlap and a similarity margin **do not prove entailment**.

## Results and tradeoffs

Old raw candidate ranking had hybrid Recall@1 .9333, Recall@3/5 1.0 and returned passages for30/30 negatives. It had no support gate; this is not directly the same metric as accepted-evidence recall.

Final exposed-development accepted-evidence Recall@1/3/5 .75, MRR .75; positives90/120, false rejection30/120(25%); negatives30/30 rejected. Initial lexical-only false rejection58.33% is retained in the bug register as a rejected policy observation. No claim that all old valid paraphrases are solved.

New held-out: **75/75 positive queries accepted**, Recall@1/3/5=1.0, MRR1.0, positive false rejection0/75. **53/75 negatives rejected (70.67%)**,22/75 false acceptance(29.33%). Accepted-evidence precision75/97=77.32%. Proposed95% negative rejection is **not met**. No post-heldout tuning was performed.

| Language | Positive Recall@1/3/5 | Negative rejection | Positive false rejection |
| --- | --- | --- | --- |
| English | 25/25 | 17/25 | 0/25 |
| Hindi | 25/25 | 19/25 | 0/25 |
| Hinglish | 25/25 | 17/25 | 0/25 |

Unsupported attributes sharing a real topic remain difficult; candidate retrieval is not answerability. In particular, an achievement, salary, qualification or technology cannot become a fact just because its topic has a nearby passage. Missing/deleted/foreign sources are enforced by service authorization and isolated PostgreSQL tests, not proven by text queries mentioning deletion.

## Consumer behavior and performance

Separate outcomes: RELEVANT_SUPPORT, PARTIAL_SUPPORT, CONFLICTING_EVIDENCE, NO_RELEVANT_EVIDENCE, INSUFFICIENT_EVIDENCE; unavailable index returns SOURCE_UNAVAILABLE. Every support outcome carries factualVerification=false. Legacy EVIDENCE means returned candidates only; evidenceSufficiency remains NOT_ESTABLISHED, untrusted-source-data and authenticityVerified=false. Exact structured queries route before embedding. Known textual conflict cues abstain; general cross-record contradiction/entailment is not implemented. Aspiration tagging is heuristic; it is not semantic proof of achievement status. No SOP/interview generation.

Held-out embedding p50/p95 25.39/53.05ms; this excludes HTTP/authorization/decryption/ranking and is not total API latency. Bounded encrypted in-memory fallback160chunks measured search p95 2.24ms and decrypt/parse p95 2.79ms, with request-process RSS92.66MiB. Eight isolated PG keyword reads1082.95ms aggregate under contention, not production throughput. No new per-route structured/keyword/vector/hybrid end-to-end latency distribution or multi-replica load claim. Existing160chunks/3documents/5passages/1.5MB/batch8 limits remain.

**Do not approve unsupervised real retrieval consumption.** Manual confirmed structured evidence can support future development after explicit owner authorization; generated claims still require a separately tested support policy. Real indexing stays disabled. Further tuning must consume this set as development and freeze another independent set.
