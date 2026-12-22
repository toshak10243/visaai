# Phase 6.6.1 document evaluation

New authored synthetic evaluation, not independent human auditing or real-world accuracy. Continues `48a12f4`. The new generator imports no previous fixture corpus and no private documents. Its annotations and specimen hashes were frozen before evaluation. No extraction parser tuning is performed using these held-out results.

120 files cover 15 families: Class 10/12, university marks, transcripts, degrees, resumes, employment, internships, English certificates, specimen passports, bank statements, loans, scholarships, offers and unknown notes. Six formats: DOCX, searchable PDF, PNG, JPEG, scanned PDF and mixed native/scanned PDF. Eight shared layout recipes are reused across categories; **120 files are not 120 independent layouts**. Split: 15 development, 15 validation, 90 held-out. These are authored synthetic layouts, not a representative issuer sample. Development cases and the old 49-field corpus remain distinct from this holdout.

Frozen manifest: [annotations and SHA256](results/phase661-corpus-manifest.json). Binary specimens remain ignored under `.local-tools/phase661-corpus`. Reproduction: native Python dependencies in PYTHONPATH, then `python ai-service/scripts/benchmark_phase661_documents.py freeze`, `baseline` or `final`. Existing manifests are never silently regenerated. Generator version and binary hashes must accompany copied fixtures: DOCX ZIP timestamps can differ if regenerated on another machine.

Measurements: full-text character/word edit distance; exact annotated span presence; annotated-field exact matches, wrong and missing values; position-preserving flattened table-cell comparison; exact printed numeric-token presence; duplicate lines; actual duration, process CPU, sampled process RSS and external-request count. Field precision is conditional on annotated keys only, **not global false-positive precision**. Table flattening tests cell order, but does not establish merged-cell graph equivalence. Numeric token recognition does not establish correct financial meaning or row association. Whole-text CER/WER penalize order, whitespace, intentionally masked identifiers and metadata changes; they are not issuer authenticity.

Raw aggregates: [baseline](results/phase661-documents-baseline.json), [final](results/phase661-documents-final.json), [by format/family/split](results/phase661-summary.json). Weak categories stay visible. Classification is recorded per specimen; exact classifier label mapping across the 15 test families is not assumed. False acceptance and unsupported-layout warnings require separate interpretation; UNKNOWN/PARTIAL is not silently promoted.

The layout-based split is confounded with format: development is native Word, validation searchable PDF, heldout includes raster/mixed/complex Word. It is not a balanced statistical population sample. CER/WER are diagnostics against authored logical text, not a certified visual transcript: hybrid documents deliberately repeat page headers while the initial annotation lists the header once, and table serialization adds separators. Do not call `1-CER` a universal accuracy percentage. Span presence, field correctness and actual table associations are separately reported.

The original multi-table flattening score is retained for history. Final `alignedTableCellsMatched` instead compares a complete individual table in order, without injecting unrelated table headers among its rows; duplicate table candidates are reported separately. That corrected final measure has no retrospectively fabricated baseline. The new native Word duplication fix is based on development fixtures and has an explicit regression preserving two genuinely printed identical tables. [Six image-quality development variants](results/phase661-image-stress.json) and cold/warm same-input probes are additional diagnostics, not six new independent layouts or real-device calibration.

Primary/native route is measured with secondary orchestration disabled for comparability. This is not a claim that selective Paddle/Hindi improves these files. Their actual route checks and existing regressions are recorded separately. Logical DOCX order is not rendered page order. External hyperlink relationships remain rejected; internal hyperlink display text and supported notes have separate new development tests. Complex Word images/drawings, hostile/unreliable PDF layers, perspective/shadows and broad Hindi recognition remain coverage limits unless specifically evidenced.

All results remain synthetic. Real owner testing stays pending through the [private checklist](OWNER_DOCUMENT_ACCEPTANCE.md). No owner document is read, indexed or transmitted by this benchmark.

## Final recorded results

120/120 processed, zero execution failures;18PARTIAL. Exact annotated fields **283/344**;25wrong and36missing. Conditional annotated-key precision0.9188, recall0.8227, F10.8681. Held-out subset90files: **197/258** (76.36%), not the easier full-corpus score. Classification108/120 against broad family labels; unknowns are retained.

Complete annotated spans1694/1791; mean diagnostic CER0.0877, WER0.1755. Read the annotation/layout caveats above: these are not certified whole-document transcription accuracy or independently annotated reading-order scores. Printed table numeric tokens240/240; this is recognition, not field association. Corrected table-scoped ordered cells **432/504** (85.71%), zero identical table candidates in final corpus. This new metric has no valid old-baseline comparison. Original cross-table flatten counts remain recorded, not misrepresented as the corrected metric.

| Format | Files | Exact annotated fields | Mean CER / WER | Ordered table cells (aligned) |
| --- | ---: | ---: | ---: | ---: |
| docx | 30 | 86/86 | 0.1208 / 0.1670 | 126/126 |
| hybrid-pdf | 15 | 35/43 | 0.2970 / 0.4390 | 63/63 |
| jpeg | 15 | 7/43 | 0.0527 / 0.1803 | 63/63 |
| pdf | 30 | 86/86 | 0.0167 / 0.0618 | 114/126 |
| png | 15 | 43/43 | 0.0475 / 0.0873 | 3/63 |
| scanned-pdf | 15 | 26/43 | 0.0296 / 0.2402 | 63/63 |

| Family | Exact annotated fields | Classification matches |
| --- | ---: | ---: |
| bank | 28/32 | 8/8 |
| class10 | 26/32 | 8/8 |
| class12 | 23/32 | 7/8 |
| degree | 12/16 | 7/8 |
| employment | 14/16 | 8/8 |
| english | 20/24 | 0/8 |
| internship | 12/16 | 7/8 |
| loan | 20/24 | 8/8 |
| offer | 28/32 | 8/8 |
| passport | 14/16 | 8/8 |
| resume | 15/16 | 8/8 |
| scholarship | 21/24 | 8/8 |
| transcript | 27/32 | 8/8 |
| university-marks | 23/32 | 7/8 |
| unknown | 0/0 | 8/8 |

Native development/validation fields43/43each; holdout is weaker. Zero external requests. End-to-end missing-field-warning sensitivity, exhaustive false-positive precision, independent human reading-order adjudication and representative real-document accuracy are **not established** by these annotations. No100%accuracy claim. Parser change fixes demonstrated duplicate native Word tables; it does not fix all25wrong/36missing fields or raster table issues. Those are remaining local accuracy work, not falsely called external blockers.
