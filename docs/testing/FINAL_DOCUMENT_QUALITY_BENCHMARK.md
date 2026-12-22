# Final targeted document quality benchmark — acceptance pending

22 December 2026. Baseline `85de2cf`. [Machine-readable summary](results/phase662-summary.json), [old-corpus regression](results/phase662-documents-final.json), [new held-out observations](results/phase662-heldout.json), [frozen new manifest](results/phase662-heldout-manifest.json).

## Integrity and scope

The prior 120 files are now exposed **development** data. Their original observations, failures and denominators are unchanged. The new set was frozen with hashes before evaluation: 120 files = **20 authored semantic designs, ten families, two layout-relationship recipes, six encodings**. These are not 120 independent layouts or externally collected documents. No new held-out result was used for parser or threshold tuning. JPEG/PNG/scanned/mixed formats share each rendered design, reducing previous format/layout confounding; native PDF and DOCX retain logical rather than identical visual geometry. Rendering utilities are reused, not old case values or truth annotations. New random-world/mobile/Hindi layout coverage remains limited.

RapidOCR local primary route with secondary disabled matches the old route comparison. Actual isolated Paddle/Hindi smoke checks are separate routing/auth/cancellation evidence, not full corpus runs for every engine. No external provider requests, owner documents or paid calls.

The Hindi smoke's `sourceEvidencePreserved=false` remains explicitly open: routing and review-required candidates pass, but complete alternative-candidate provenance is not established. Its historical6.6.1 report also records false. Original page evidence remains; this is not a broad Hindi accuracy or provenance acceptance.

## Exposed development comparison

Overall exact annotated fields **283/344 → 328/344 (82.27% → 95.35%)**; ordered cells **432/504 → 492/504**. Classification **108/120 → 109/120**. This is targeted regression improvement, not independent accuracy improvement.

Before/after fields by format: JPEG 7/43→40/43; PNG43/43→43/43; scanned26/43→33/43; hybrid35/43→40/43; PDF86/86→86/86; DOCX86/86→86/86. PNG ordered cells3/63→63/63; native PDF114/126 remains unresolved. Historical raw recognition240/240 numeric tokens is preserved, not redefined as relationship accuracy.

| Format | Exact annotated fields | Ordered table cells | Classification |
| --- | ---: | ---: | ---: |
| docx | 86/86 | 126/126 | 28/30 |
| hybrid-pdf | 40/43 | 63/63 | 14/15 |
| jpeg | 40/43 | 63/63 | 14/15 |
| pdf | 86/86 | 114/126 | 28/30 |
| png | 43/43 | 63/63 | 14/15 |
| scanned-pdf | 33/43 | 63/63 | 11/15 |

## New held-out results

**618/624 exact annotated fields (99.04%)**, two wrong and four missing; annotated precision99.68%, recall99.04%, F1 99.36%. Classification **107/120 (89.17%)**. Ordered table cells **264/324 (81.48%)**. Correctly associated annotated numeric fields **168/168**. These denominators cover annotated fields only; they do not measure every spurious field or global false acceptance. Exact-match misses include spacing/value association differences; do not silently normalize truth after seeing output.

| Format | Exact annotated fields | Ordered table cells | Classification |
| --- | ---: | ---: | ---: |
| docx | 104/104 | 54/54 | 18/20 |
| hybrid-pdf | 103/104 | 39/54 | 18/20 |
| jpeg | 100/104 | 39/54 | 17/20 |
| pdf | 104/104 | 54/54 | 18/20 |
| png | 104/104 | 39/54 | 18/20 |
| scanned-pdf | 103/104 | 39/54 | 18/20 |

The high scalar field score does not hide weak image tables:39/54 cells per image/scanned/mixed format versus54/54 native. Table metric compares the best single table's ordered header/cell sequence against truth; it is stricter than bag-of-numbers recognition, but is **not a complete spatial/merged-cell relation metric**. Full per-family data remains in the summary. Student correction and original evidence are required. Broad missing-field-warning detection was not independently annotated; four missing expected values is not a missing-warning recall score. Complete-text CER/WER is diagnostic linear text order; it is not a visual completeness certification.

New mean CER1.17%, WER4.55%; all120 jobs returned, zero pipeline exceptions. The corpus is synthetic and lacks sufficiently varied actual mobile glare/crop/handwriting/Hindi/complex bank layouts. No universal accuracy, authenticity or final owner acceptance.

## Performance

Old recorded final p50/p95/max1972.90/9322.65/13511.20ms; same exposed-corpus rerun1927.48/7981.72/11205.36ms, CPU623.909→620.482s, sampled process peak904.46→930.85MiB. Host contention/cold state differ; **no causal OCR speedup**.

New held-out p50/p95/max5680.50/10355.66/14372.88ms, CPU949.234s. Completion process RSS maximum193.07MiB is **not sampled peak memory** and cannot be compared to the earlier sampled peak as a reduction. Per-file extraction/parsing timings are stored. No new controlled per-stage cold/warm, secondary, DB persistence or queue-wait distribution was established; those profiling items remain open rather than invented. Existing time/page/pixel/job limits stay enforced. No large-file/staging/10,000-user capacity claim.
