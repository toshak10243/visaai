# Phase 6.6 extraction benchmark

22 December 2026. Reproducible generated development specimens only; no private owner documents or independent real-world accuracy claims. Source baseline is `e20e390`'s unchanged app package in ignored local snapshot, with the same existing fixture generator/dependencies. New wrappers write Phase 6.6 files rather than overwriting historical reports.

| Known development corpus | Baseline | Final recorded run |
| --- | ---: | ---: |
| Documents | 24 | 24 |
| Annotated field matches | 49/49 | 49/49 |
| Completed / partial | 21 / 3 | 21 / 3 |
| p50 document time | 71.12ms | 108.265ms |
| p95 document time | 6417.48ms | 6889.42ms |
| Maximum time | 7522.29ms | 13555.85ms |
| Sampled peak RSS | 804.05MiB | 804.18MiB |
| Maximum case CPU | 12.312s | 18.156s |

The first final run was contended by other local verification (p95 8405.95ms); its [aggregate](results/phase66-final-ocr-contended.json) is retained. The repeat is still about 7.4% slower at p95 than baseline, with variable model initialization/host scheduling. No speed improvement or throughput/capacity claim follows. No new default double-OCR route was introduced to chase fixture scores. Native/Rapid pipeline timings, per-case CER/WER/missing/incorrect counts and formats are in [baseline](results/phase66-baseline-ocr.json) and [final](results/phase66-final-ocr.json). These are small non-isolated local observations; cold/warm effects and background services remain confounders, not proven production regression causes.

## Targeted native DOCX improvements

Four new synthetic development cases expose previously omitted structure; they were not independent held-out tests. [Baseline](results/phase66-docx-baseline.json), [final](results/phase66-docx-final.json).

| Case | Baseline supported evidence | Final supported evidence |
| --- | --- | --- |
| Header table | 0/4 annotated cells/text spans | 4/4 cells/text/source spans |
| Footer table | 0/4 annotated cells/text spans | 4/4 cells/text/source spans |
| Textbox | Printed text/evidence absent | Printed logical text/evidence preserved |
| Long paragraph | Full raw text existed, tail source evidence missing | Full raw text and tail source evidence preserved |

All four remain PARTIAL/UNKNOWN because an unfamiliar record is not forced into an official category. Native heading/list/source relationships, no invented DOCX coordinates and new financial logical-block masking have regression tests. No broad table precision/F1 or reading-order score is invented from eight cells. Existing category parsers and multilingual/preprocessing tests remain; actual Paddle/Hindi route checks are separate from the primary benchmark.

Independent held-out student documents, representative Hindi/mobile scans, financial/academic layout diversity, calibration and real-world classification/field/table precision/recall remain owner/sample-dependent. Current development corpus cannot prove universal extraction. No scanned owner resume or new private document was processed in this phase.
