# Phase 4.3 owner resume report defect

15 December 2026. **Owner retest pending; Phase 4 is not finally accepted. Phase 5 remains on hold.** No production-readiness claim.

## Confirmed root causes

The authorized local resume's current encrypted v2 result contained a readable PDF text layer and a page. The legacy preparation exporter read `verificationReport.provider/fields/pages/rawText` instead of following `intelligenceResultId` into `document_extraction_results`. Those legacy slots were absent, so its defaults produced a misleading empty report. This was a mapping defect, not loss of encrypted text or a wrong-version decryption failure.

A separate extraction defect existed: the resume classifier required explicit resume/title keywords. An ordinary name-first resume was classified UNKNOWN/PARTIAL, so nested resume parsing never ran. Job execution success meant processing finished, not that usable structured information existed. The preparation page also exposed its review button only when legacy `rawText` existed, hiding the modern review route.

## Delivered correction

- Export resolves the document's current result pointer with owner/document/version joins, requires a clean READY nondeleted source and decrypts the result and latest review using their original encryption contexts. Missing/stale/unavailable sources fail instead of silently falling back to empty v1 slots.
- V2 export contains the actual full extraction: pages, source text/evidence, engines, fields, nested records, tables, findings, comparisons and limitations. Student corrections/review remain separate from immutable machine readings. Legacy-only exports remain compatible. HTML escaping, authorization, no-store headers and sandbox CSP remain in place.
- Preparation now shows **Review extracted details**, linking to the protected original/extraction workspace, with a clear warning that job completion does not guarantee complete extraction. This reuses existing source preview, corrections, explicit confirmation and consultant review rather than implementing an incompatible second editor.
- Raw-text-only/empty-placeholder results cannot be confirmed as structured information. Empty extraction export is rejected; raw-text-only reports explicitly indicate that structured data is unavailable.
- Resume classification uses multiple independent section families, not upload category alone. Numeric month/year intervals, institution/date lines, separate qualifications and printed grade text are supported. Unlabelled name/designation header readings are review-required candidates with findings; no profile values or owner-expected answers populate extraction.
- Bounded PDF URI annotation extraction retains HTTP(S) targets as untrusted text, rejects credentials/control characters/other schemes, never follows links and explicitly disclaims identity verification. Printed grades are not converted between grading systems.

The exact authorized development resume was reprocessed through the existing local queue, preserving original file/version and all previous encrypted results. Its current result and HTML export were checked privately for nonempty structured data. No resume bytes, personal field values, annotations, screenshots or private diagnostic results are included here or in GitHub. No external generation requests were made and no approval ledger was reset. No profile import or owner confirmation was performed.

## Regression evidence

- Backend/frontend production builds and lint passed. **30 backend suites / 262 tests passed** after the final confirmation guard, including eight focused report/security/usability tests.
- Python: **135 tests plus four subtests passed** after resume/URI changes; one existing Pydantic deprecation warning remains. New generated PDF exercises unlabelled classification, numeric dates, two education records, grades, header candidates and allowed/blocked URI schemes.
- Frontend: **61 form/navigation checks passed**.
- [Synthetic browser regression](../testing/results/phase43-report-fix-browser.json): **24 checks passed**, including actual local scan/OCR, saved correction/confirmation, preparation review navigation and downloaded v2 report, protected preview, consultant feedback, mobile/tablet viewport and keyboard/label checks. This is not owner real-document visual acceptance or universal accessibility certification.
- [Cross-category live HTTP regression](../testing/results/phase43-report-fix-http.json): **214 checks passed** using actual generated upload/ClamAV/local OCR/encrypted persistence/result/export comparison. Every fixture's exported v2 data is compared with its authorized extraction payload; foreign-user exports are denied. The final run also covers an unlabelled resume PDF with numeric dates, grades and URI candidates. Earlier pre-expansion run passed 195 checks.

The previous synthetic suite did not exercise the legacy preparation exporter. Its historical passes are preserved and do not overrule this real workflow failure. Parser-tuning cases are development regressions, not independent accuracy evidence. Nested section text and source readings require owner comparison; no percentage accuracy is claimed.

## Owner retest

Use the existing signed-in account at `http://localhost:3000/documents/preparation`. On the same resume, choose **Review extracted details**. Compare the original against fields, nested records, printed grades, section text, links and limitations. Save corrections and explicitly confirm only checked information. Download a **new** preparation report; an already downloaded HTML file will not update. Its `reportVersion` must be `document-preparation-v2` with actual `ocr` content and a separate `studentReview`.

All eight earlier acceptance gates and remaining Phase 3/4 production operational gates stay open. Owner accuracy/held-out evaluation, approved legal policies, live shared infrastructure and production-scale validation are not completed by this fix.
