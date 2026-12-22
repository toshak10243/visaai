# Controlled local performance report - Phase 6.6.3

## Current Phase6.6.4 sequential profile

[Five actual sequential runs](results/phase664-controlled-performance.json): JPEG cold17459.74ms, warm9645.64/9558.97ms; nativePDF209.40ms; DOCX636.09ms. Maximum sampled processRSS790.71MiB. Eight logical CPUs/16GiB host; active application/OS remain. Background build/test activity was not independently excluded; sequential refers to these calls, not an exclusive host. No equivalent controlled baseline, speedup, queue/DB decomposition, total-worker RSS or10,000user claim. Model experiments have their own batch/load timings and contention caveats in [comparison](LOCAL_DOCUMENT_MODEL_COMPARISON.md). Full pytest wall time included the owner pause/background period and must not be used as a performance regression.

22 December 2026. Current implementation only; **no equivalent controlled old-code baseline and no speedup/RAM-reduction claim**. [Sequential raw measurements](results/phase663-controlled-performance.json), [earlier concurrent sample explicitly excluded](results/phase663-concurrent-profile-not-controlled.json).

## Method

Five sequential exposed-synthetic extractions in one process after the 180-file OCR run completed. Eight logical CPUs, approximately16GiB physical RAM. Three JPEG repetitions (first cold OCR engine, then reused process) plus native PDF and DOCX. Idle application/OS/background processes remain, but no other project benchmark ran during this final sample. CPU is process CPU seconds and can exceed wall seconds because native kernels use multiple threads. Sampled process RSS every50ms is not total-machine or multi-worker memory and can miss short peaks. Import/process startup is not included in the cold-engine label.

The first attempted profile overlapped the large OCR run because a wait command had a quoting error. It is preserved as concurrent/uncontrolled and excluded from the table below. A separate completed sequential rerun supplies this report. No timing was silently replaced as a speed improvement.

| Case | Condition | Wall ms | CPU s | Sampled peak MiB | Preprocess ms | Recognition ms | Parsing + validation ms |
| --- | --- | --- | --- | --- | --- | --- | --- |
| bank-1-jpeg | cold-engine | 6788.15 | 11.234 | 541.83 | 356.32 | 6066.75 | 45.69 |
| bank-1-jpeg | warm-process | 4487.49 | 8.672 | 791.46 | 281.73 | 4176.97 | 5.83 |
| bank-1-jpeg | warm-process | 4747.84 | 9.297 | 792.09 | 240.32 | 4476.71 | 8.48 |
| academic-0-pdf | warm-process | 81.18 | 0.141 | 174.51 | not separated | not applicable | 14.48 |
| resume-0-docx | warm-process | 212.88 | 0.234 | 182.57 | not separated | not applicable | 12.87 |


Observed highest process RSS is approximately792MiB. Warm image extraction remains seconds, while native PDF/DOCX avoid image OCR in these cases. The small sample does not support stable p95/p99, sustained throughput, simultaneous-user capacity, production pool sizing or10,000-user readiness.

## Stage coverage and missing measurements

Actual instrumentation covers image preprocessing/recognition, aggregate local extraction, aggregate parsing/validation and secondary orchestration. PDF rendering, native extraction, row grouping, field extraction, table reconstruction and validation are not each separately isolated. Canonical/result serialization and job queue wait, encrypted persistence, download/network latency and database load are not profiled by this script. Do not present an aggregate as a measured individual stage. Live browser/API checkpoints exercise the workflow but are not controlled queue/persistence benchmarks.

The 180-file accuracy runs and repeated OCR measurement pass overlapped other verification; one detailed process was paused. Their duration/completion-RSS columns are diagnostic only. The initial output remains preserved; no controlled resource comparison can be inferred from a lower later median.

## Retrieval

Final 200-query embedding pass observed p50 17.71ms and p95 29.38ms. It overlapped OCR and is **not controlled latency evidence**. The grouped expanded bound/outage rerun was blocked by automatic approval review; no new result is claimed. Existing historical numbers are not reused as current measurements.


## Resource and acceptance limits

Initial concurrent E5/OCR loading caused an allocation failure; stopping optional project-owned idle workers and separating model-heavy jobs allowed completion. Original process pause/concurrent attempts are documented, not counted as passing performance evidence. Current model metadata preflight does not establish larger reranker/NLI inference memory or quality; no new weights adopted.

Retain existing bounded page/pixel/text/file/queue policies, fencing, retries, scan gate, encryption and loopback services. No global security limit was relaxed to pass tests. Host isolation, worker pool budgeting, representative query plans/cardinality, large-file streaming, distributed throttling, shared storage/multi-replica recovery and realistic staged load remain open. This is local operational evidence, not production readiness.

## Reproduce

From the repository root, use the existing native Python package path documented in local setup. Freeze/evaluate `ai-service/scripts/benchmark_phase663_documents.py` only against synthetic specimens; do not overwrite historical releases. After other benchmarks finish, run `python ai-service/scripts/profile_phase663.py`. Its input is the exposed frozen Phase662 synthetic corpus, never owner files. Run `python ai-service/scripts/report_phase663_results.py` only after all180 detailed records exist. For local services, use `python scripts/acceptance-local.py status --frontend-port 3001`; do not interfere with port3000.
