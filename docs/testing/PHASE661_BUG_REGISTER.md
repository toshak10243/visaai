# Phase 6.6.1 findings and fixes

All examples are synthetic. No private owner samples were opened. Baseline is `48a12f4`.

| Finding | Root cause and change | Verification / limitation |
| --- | --- | --- |
| Text search has no result navigation | Component filtered groups but supplied no next/previous controls. Added keyboard-focusable group navigation, automatic opening and focus/scroll to selected source. | Populated review journey across eight widths; group navigation, not word-by-word hit highlighting. |
| Keyword retrieval repeats tokenization | Same chunk normalized/tokenized once per query term. Build request-local token set once per chunk. No shared decrypted cache. | Stable tie/technical term regression and measured 10–160 chunk comparison. OCR itself unchanged. |
| Exact queries unnecessarily embed | Router previously exposed only a hint; retrieve/context still embedded every vector/hybrid query. Apply existing structured route after authorization and before embedding. | Unit assertion forbids embed/index read; real PG and browser verify structured-required response. No automatic decision or widened access. |
| Embedding transport/parse errors become unexpected 500 | Fetch/JSON/vector errors could escape as ordinary exceptions. Wrap optional embedding boundary in sanitized retryable503. | Injected transport/malformed response tests; actual stopped-worker verification recorded separately. No OCR dependency added. |
| Retrieval implies more support than measured | Similarity/RRF thresholds admit irrelevant passages. Add explicit unestablished-support contract; preserve scores as relevance only. | Frozen negative-query results remain disclosed. General answerability is **unresolved**, not fixed by a new flag. |
| Native Word tables duplicated | The generic separator parser reparsed native Word table serialization. Skip that fallback for logical Word text when native table structures exist. Distinct identical native tables remain distinct by XML path. | New two-table development regression; native source/evidence/history preserved. Final corpus rerun, no layout-specific rule. |
| Shared action spacing missing | An unstyled `ws-actions` container joined adjacent buttons. Use the existing design system `button-row`. | Privately inspected populated review, final targeted browser retest. |

Table benchmark correction: the original flattened measure concatenated every table's headers before every table's rows, penalizing correct tables when unrelated native tables existed. Preserve that original metric/results for history; the final run additionally reports `alignedTableCellsMatched` against an individual complete ordered table and duplicate-candidate counts. Do not compare the corrected final measure to the old baseline as a product accuracy improvement.

New benchmark harness initially used a nonexistent pypdfium2 convenience constructor; generator was corrected to standards-based PDF text streams before corpus freeze. This was a fixture implementation error, not an OCR product defect. A simultaneous log-file writer briefly prevented a redundant backend build; final builds/tests use distinct logs. Historical failures/results are not overwritten or counted as passes.

Additional harness failures: first outage probe used the wrong health URL, then recovery raced HTTP readiness; corrected to the authenticated capabilities route and a bounded worker-health wait. A dependent security run overlapped the stopped worker and another fixture block referenced a later const; corrected ordering/scope. The isolated fake-mail auth smoke initially inherited acceptance-mode suppression of reserved emails; rerun with `LOCAL_OCR_ACCEPTANCE=false` **in that isolated fake-mail test process only**, never the running application, passed55checks. No real SMTP transport is constructed by that harness; runtime suppression/consent guards were not weakened.

No held-out extraction failure has been promoted into a tuned development fixture. Future fixes based on these cases must reclassify them and reserve a new holdout. See [document results](INDEPENDENT_DOCUMENT_BENCHMARK.md) and [retrieval results](INDEPENDENT_RETRIEVAL_BENCHMARK.md).
