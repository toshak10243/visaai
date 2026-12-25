# Final OCR accuracy report - Phase 6.6.3

## Current Phase 6.6.5 evidence — 24 December 2026

[Acceptance](../planning/PHASE665_ACCEPTANCE.md), [failure audit](PHASE665_FAILURE_AUDIT.md). Fresh exposed180:495/498 fields,1206/1206 cells,84/84 numeric associations,180/180 parent classes. Primary errors are not automatically replaced. [Final region trigger replay](results/phase665-known-region-regression.json) supplies all five inspected missing-space and both inverted-number alternatives; this is exposed recovery evidence, not seven independent primary fixes. New authored12-case first pass:32/35 fields,63/72 cells overall; finalheldout15/18 fields,30/39 cells. Raw specialized labels differ from parent compatibility. All four annotated native DOCX mixed-script/long-tail spans survive, and repeated native tables retain distinct paths. Broader independent/human/real-device/Hindi image accuracy remains open. Historical sections below are preserved, not current acceptance.

## Current Phase6.6.4 evidence

[Acceptance](../planning/PHASE664_ACCEPTANCE.md) supersedes current-status interpretations of historical sections below. Exposed495/498 fields,84/84 numeric associations,180/180 classification,1206/1206 ordered cells; three spacing errors remain. New authored finalheldout12records:34/36 fields,6/6 numeric fields,30/32 numeric cells,112/114cells,12/12classification. Six shared recipes and no independent human annotation; not universal/real-world acceptance. [Complete failures/outcomes](results/phase664-regression-summary.json), [new raw/scoring](results/phase664-new-document-summary.json). No heldout fix is silently relabelled independent. Printed numeric recall and new-source-presence were not separately measured.

22 December 2026. Targeted local implementation from `11b56d2`; final accuracy acceptance remains pending. Synthetic corpora are not authorized owner-document acceptance or universal OCR accuracy.

## Exposed failure correction

Fresh re-extraction of the previous 120-file corpus matched 624/624 annotated fields and 324/324 ordered table cells. All six prior scalar failures and sixty table-cell failures are individually reconciled in the [register](PHASE663_BUG_REGISTER.md). These results are development regression, not independent accuracy.

The compact degree heading requires multiple corroborating academic labels before parser dispatch. Issuer CamelCase spacing is normalized with original printed source retained and a review finding. Cross-token baseline projection repairs row association on gently slanted pages with axis-aligned detector boxes; original coordinates are immutable. RapidOCR and selective isolated Paddle/Hindi routing remain compatible. No expected owner values, named bank, board-specific fixed row positions or per-case IDs were inserted.

## New independent corpus

[Manifest](results/phase663-heldout-manifest.json): 180 encoded files, thirty semantic designs, six structural recipes, six formats. Ten academic schemas, ten financial/ledger/fee schemas, and ten other designs cover degree, resume, employment, English certificate, passport, loan, scholarship, offer and UNKNOWN documents. This does not meet thirty independent structural-layout families. Re-encoding does not create independent document designs. Native renderer/table helper reuse and largely English typed specimens limit generalization. Merged/nested tables and representative mobile-camera/Hindi content are not established by this new corpus.

The initial evaluation bytes/truth and [first output](results/phase663-heldout-initial.json) remain unchanged. A second extraction pass adds per-field/source/text/numeric measurement; it does not retune parsing or alter annotations. Any count difference must be disclosed. No new held-out failure has been used to tune this release.

First-pass results:

| Format | Fields correct / annotated | Ordered cells correct / annotated | Parent classification |
| --- | --- | --- | --- |
| docx | 83/83 | 201/201 | 30/30 |
| hybrid-pdf | 55/83 | 192/201 | 29/30 |
| jpeg | 58/83 | 192/201 | 30/30 |
| pdf | 83/83 | 124/201 | 30/30 |
| png | 58/83 | 192/201 | 30/30 |
| scanned-pdf | 55/83 | 192/201 | 29/30 |

Total: **392/498 fields (78.71%)**, **1,093/1,206 ordered cells (90.63%)**, **178/180 parent classifications (98.89%)**. There were 100 incorrect populated annotated values and six missing annotated values. This is not a successful final scalar acceptance. COMPLETED means pipeline execution completed, not extraction correctness; all values still require review/confirmation. The denominator is the annotated subset, not every emitted field or every document token.

Known new errors remain in the [quality summary](results/phase663-quality-summary.json). Future tuning makes these exposed development cases; another genuinely new evaluation set is needed afterwards. Keep all original failures/results.

## Detailed measurement-only rerun

All 180 detailed outputs match the first pass's annotated scalar, table and classification counts. Printed unique numeric-token instances: **726/726** recognized; annotated numeric-field associations: **62/84 (73.81%)** correct. The token metric is set-based recall per document: repeated occurrences count once, and extra/incorrect tokens are not penalized as precision. It does not measure every printed occurrence. These are different denominators. Source references: **554/554 populated fields**; DOCX may have logical references rather than image coordinates. Source presence does not independently verify a value or issuer.

Normalized full-reference macro CER: **10.82%**; macro WER: **12.13%**. Extra synthetic cover/footer text and reading-order differences count as edit errors; this is not a token-aligned recognition-only metric. All detailed expected/actual fields and actual table candidates remain in the result JSON. The measurement rerun included background tests and a process pause; use only the separate sequential profile for controlled resource discussion.

## Classification measurement

Old exact metric rises from 107/120 to 108/120. The remaining twelve cases output IELTS, a supported child of expected English; family compatibility is 120/120. Preserve the original exact failures instead of retroactively changing the score. New parent classification is separately 178/180; it cannot be compared as identical-label accuracy.

## Complete text, numeric association and provenance

Raw text, paragraphs, tables and evidence remain version-bound; the implementation does not replace originals or truncate source history. Existing searchable-PDF resume acceptance is historical, not a new scanned-resume or mobile-device claim. Detailed per-field/text/numeric measurements are recorded in [current output](results/phase663-heldout.json); text CER/WER compare normalized full authored reference against full output, including extra cover/footer text, and are not token-aligned character-ground-truth accuracy. Numeric token recall differs from numeric-field association. Empty/incorrect associations must remain visible, not hidden by recognized digits.

Hindi secondary percentage provenance is DERIVED with printed obtained/maximum inputs and formula; no fake printed box. The historical direct-box-only metric stays false. New provenance completeness is reported separately in [Hindi route evidence](results/phase663-hindi.json). One generated routing sample is not representative Hindi accuracy.

## Acceptance decision

Scalar: improved exposed regression, independent quality incomplete. Numeric recognition: separately measured annotated scope; not proof of association. Numeric association/table reconstruction: incomplete. Classification: strong synthetic family coverage, incomplete universal coverage. Complete text: synthetic regression only. Multilingual/mobile quality, actual student marksheets/financial documents/scanned resumes and independent owner acceptance remain open. No official issuer authenticity or production-readiness claim. No external calls, real documents, automatic confirmation/profile import or Phase 7/8 work.
