# Local performance baseline

## Phase 6.6.2 checkpoint — 22 December 2026

Read [current acceptance](../planning/PHASE662_ACCEPTANCE.md) for scoped results and unresolved defects. Current DigiAbroad URL is http://localhost:3001/documents because3000 belongs to another repository. Use `python scripts/acceptance-local.py status --frontend-port 3001`. Keep real indexing and external generation disabled; no new owner-document authorization or real sample was exercised. All prior gates remain open.

Separate support outcomes are unverified heuristics, not entailment or factual confidence. New retrieval heldout rejects53/75negatives but accepts22unsupported queries; positives75/75, while old development rejects30/120valid queries. New OCR fields618/624 coexist with264/324ordered table cells and107/120classification. Future consumers require explicit confirmed facts and manual support checks; no Phase7/8 or final accuracy/production approval. Observed timings do not establish controlled per-stage speedups, peak RAM reductions or capacity. Historical reports below stay unchanged.

## Phase6.6.1 — separate new observations

The dated baseline below is preserved. New120-file corpus timings are in [phase661 summary](results/phase661-summary.json); results use different documents from the old24-file corpus and must not be compared as a model speedup. Baseline/final runs include variable host load/cold initialization and shared local services. Native Word duplicate-table parsing is fixed; no broad OCR acceleration is asserted.

[Bounded encrypted-fallback baseline](results/phase661-bound-baseline.json) and [final](results/phase661-bound-final.json) isolate synthetic AES-GCM decrypt/parse and compiled search for10/40/80/160chunks. Query-time keyword tokens are now computed once per chunk, with no shared decrypted cache. Median search improved in this sample; p95 varies with contention and does not establish an SLO. The payloads omit real key-envelope/DB costs; see actual8-concurrent scoped PG reads in [security](results/phase661-security.json), not a production load claim. [Image probes](results/phase661-image-stress.json) distinguish first-process call and repeated identical warm input; sampled/completion RSS is process-wide, not per-document allocation or system capacity.

Limits remain160chunks/document,3documents/context,5returnedpassages,1.5MB encrypted index payload, embedding batch8/token checks/single worker inference. No pgvector/ANN, full queue throughput, production query distributions, multi-replica or10,000-user validation. No speed gain may be inferred from reduced work alone without the associated recorded timings.

17 December 2026. One Windows development host, live PostgreSQL/ClamAV/native OCR plus isolated Paddle/Hindi workers. Background verification competes for resources. No staging or 10,000-user claim.

`results/stabilization-performance.json`: 44 actual HTTP requests, up to three concurrent, six samples for each of seven read operations. Aggregate p50 26.40ms, p95 101.54ms, maximum 333.43ms. Dashboard p95 333.43ms, profile 101.54ms, vault listing 32.59ms, checklist 73.87ms, catalogue 76.86ms, visa context 93.05ms, document requests 39.23ms. These six-sample p95 values are maxima, not stable service SLOs. Login and policy calls are included in the aggregate.

Read-only EXPLAIN ANALYZE: synthetic-owner document/request queries 0.058/0.090ms and small published catalogue query 0.189ms execution. Existing OCR plan harness separately uses 50,000 synthetic rows per table; owner-history/jobs/ready-queue execution 0.119/0.268/0.062ms. No source records changed. Production distributions, contention and multi-replica pool budgets remain unverified.

`results/stabilization-ocr.json`: 24 known development specimens across searchable PDF, five image categories, blur/rotation/skew/low resolution and DOCX; 49/49 annotated fields matched. p50 98.05ms, p95 7,468.51ms, max 10,848.32ms. This is primary/native RapidOCR timing, not an independent accuracy dataset or comparative engine ranking. Sampled peak RSS 803.38MiB and maximum case CPU 15.062s. Exact per-case CPU/RSS and native/page/parse timings are in JSON. Sampled RSS is process-wide and includes retained model memory; separate workers are excluded. Table rows are recorded without falsely claiming unannotated table-cell accuracy. Partial outcomes and missing/incorrect counts remain visible.

The full Python regression reports 180 tests plus four subtests, not 184 unique test functions. Real document accuracy, Hindi calibration, difficult camera layouts, full queue end-to-end latency distributions and throughput require further acceptance evidence. Local service restart health does not measure production boot/recovery SLOs. No demonstrated bottleneck justifies a new framework or rewriting the bounded profile architecture.
