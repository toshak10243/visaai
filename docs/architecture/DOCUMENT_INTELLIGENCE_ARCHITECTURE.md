# Document intelligence — Phase 6.6

22 December 2026, from `e20e390`. This extends the existing [OCR architecture](OCR_ARCHITECTURE.md), not a replacement engine. Supported inspected formats remain PDF, DOCX, JPEG and PNG. Existing signature/structural inspection, quarantine/live ClamAV, current immutable version checks, authenticated internal transport, encrypted results/review revisions and explicit profile reconciliation remain authoritative.

## Extraction versus interpretation

Native PDF/DOCX parsing reads available text; RapidOCR reads raster content; selective isolated Paddle/English/Hindi offers bounded alternatives. Existing quality analysis, visible-text-layer checks, page routing, geometry inverses and deterministic parsers remain. RAG is not OCR and does not calculate grades, balances or eligibility. No new generation calls occur.

`ocr-v2` receives an optional `canonical-document-v1` adapter. It records actual detected format, stable block identifiers/order, block type/heading level, text parts/offsets, source page or logical section, method, original geometry where present, review state, completeness/truncation and references to existing pages/full text/fields/tables/engines. Backend response binding adds document/version/result IDs and latest review revision/status. Reviewed fields/tables/resume references point to effective results, while raw text/evidence remain machine-original. Historical v2 records receive a labelled legacy adapter without mutating stored payloads.

`GET /api/v1/documents/:id/extractions/:result/canonical` reuses ordinary authorized result access, no-store and current/historical semantics. An adapter is not confirmation. Retrieval separately requires current confirmed clean results. No DOCX page coordinates or rendered pagination are invented.

## Native DOCX changes

`docx_structure.py` preserves paragraph/heading/list blocks, body tables, explicit nested/merged table relationships, distinct section header/footer variants and their tables, XML textbox text and supported footnote/endnote text. Shared header/footer parts are deduplicated by part name. Long paragraphs are split into bounded source fragments rather than silently cutting evidence at 2,000 characters. Full text remains bounded at 50,000 characters for native Word content; exceeding limits fails explicitly. Structure is capped at 2,000 Word blocks and canonical output at 3,000 parts; canonical omission is flagged.

Embedded raster processing is retained from the existing pipeline with logical image references and original-image coordinates. Financial logical-block strings now pass the same identifier masking as ordinary financial text, preventing a new metadata path from bypassing minimization.

## Explicit limits

- Existing security policy rejects external Word relationships, including externally linked hyperlinks, before parsing; this phase does not relax it merely to expose link metadata.
- Word floating drawings/layouts are not rendered. Textbox/XML order and note references do not establish visual reading order. Unsupported alternate content is not executed/imported and produces a warning.
- PDF text layers are not issuer authenticity or an independently authenticated visual transcription. Existing raster-background/ink checks are retained, not a proof against every hidden/suspicious layer.
- Arbitrary merged/spatial tables, unfamiliar languages, damaged/low-quality mobile scans and unsupported structures still require review. English/Hindi routing is not universal multilingual accuracy.
- Original fields, review history and existing exports remain compatible. Complete extraction is not assumed from a successful job or from a canonical adapter.

Measured evidence: [extraction benchmark](../testing/OCR_EXTRACTION_BENCHMARK.md). Private indexing security is a separate [decision](../security/KNOWLEDGE_INDEX_SECURITY.md).
