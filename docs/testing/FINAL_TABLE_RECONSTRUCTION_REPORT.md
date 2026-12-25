# Final table reconstruction report - Phase 6.6.3

## Current Phase 6.6.5 evidence — 24 December 2026

Fresh exposed regression retains1206/1206 ordered cells. New authored12-case corpus:63/72 cells overall; finalheldout30/39. A native loan table is absent; the fee receipt's table9/9 coexists with missing structured fields/UNKNOWN classification. Each table cell is scored at its original ordered position; numeric token recognition is not table correctness. Two printed identical DOCX tables remain two outputs; best-table annotation scores one table rather than pretending both copies were fully independently annotated. [Current report](../planning/PHASE665_ACCEPTANCE.md), [first pass](results/phase665-new-documents-first-pass.json). Historical evidence below remains unchanged.

## Current Phase6.6.4 evidence

Exposed ordered cells1206/1206 after evidence-preserving empty/wrapped/native-header fixes; all113original cell failures reconciled. New authored heldout112/114; two90-to06 recognitions remain wrong. [Raw records](results/phase664-new-document-summary.json), [table model comparison](TABLE_MODEL_COMPARISON.md), [acceptance/limits](../planning/PHASE664_ACCEPTANCE.md). Native geometry retains original fragments; valid explicit column order wins over proportional-font anchor guesses. Oracle crop model scores are not end-to-end table accuracy. Complex independent multilingual/merged/adjacent/real layouts remain open.

22 December 2026. All sixty previous failed cells are listed individually with row/column, before/after and test linkage in the [register](PHASE663_BUG_REGISTER.md), backed by [fresh exposed output](results/phase663-regression-heldout.json).

## Actual correction

The bank-table date column was recognized but split from its row because axis-aligned token boxes conceal page slant. Estimating slope from only box top edges returned zero. The bounded neighbouring-token centre projection now estimates the shared baseline while retaining original boxes/fragments. Existing parsing then sees the full five-column header and the proper transactions. No table-cell values or fixed coordinates were hardcoded; no uncertain candidates silently overwrite machine history. No spatial-first/table-parser rewrite was necessary despite the initial proposed audit remedy.

Fresh old corpus: **324/324 ordered annotated cells**, including all sixty old failures. This is exposed regression. New corpus: **1,093/1,206 ordered cells** first pass. DOCX 201/201; native PDF 124/201; PNG/JPEG/scanned/hybrid each 192/201. Native text table structure remains a genuine limitation on the wider schemas. Correct recognition of a number is not correct row/column association.

The ordered metric includes headers and blank cells; no unordered bag-of-values match is used. New measurement retains actual table candidates alongside annotated expected rows. Twenty schema designs exercise reordered columns, missing cells, multiline descriptions, theory/internal/total, grades, credits, dates, debit/credit/balance and fee references. Six rendering recipes and repeated encodings are disclosed. This is not broad merged-cell, nested-DOCX or real bank-format acceptance. Existing structural regressions remain relevant but do not close independent accuracy.

## Review and security

Source evidence, original document preview, separate corrections, explicit confirmation, encrypted version-bound results, historical revisions, scan gate and authorization remain unchanged. No owner marksheet/resume was accessed or reprocessed in this synthetic task. No OCR-derived profile auto-import. Headers/footers and unsupported/misaligned rows still need human review when uncertain. A COMPLETED job is not table acceptance.

## Remaining acceptance

Native PDF complex tables, unseen schema association, multi-page continuation, merged headers/cells, financial reconciliation and representative mobile/Hindi/owner samples remain open. New held-out errors are preserved for later authorized development, not silently fixed and rescored as independent. [OCR report](FINAL_OCR_ACCURACY_REPORT.md), [full new results](results/phase663-heldout.json).
