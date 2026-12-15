# Phase 4.3 - skills consistency and selected processing status

16 December 2026. Owner retest accepted the major searchable-PDF resume checks and requested only three remaining fixes. Final OCR acceptance, scanned-image and academic-document acceptance remain pending. No Phase 5 or production-readiness declaration.

## Targeted corrections

The upper skills text used a generic section regex that retained only the first matching section. It now contains the printed evidence from every recognized skills section, including later technology categories. Structured skills are normalized separately. Original page text, section evidence and printed category values remain unchanged. The existing 2,000-character text-field bound remains; an explicit review finding identifies any overflow and original page/section evidence remains available. The current owner sample is below the bound.

A small exact alias map merges React/React.js/ReactJS, MSSQL/MS SQL Server/Microsoft SQL Server and REST API/REST APIs/RESTful API/RESTful APIs in the normalized machine skills list. Matching is case-insensitive after ordinary punctuation/space cleanup. React Native, version-specific React entries, SQL as a language and unknown skills stay distinct. No fuzzy equivalence or inferred skill is introduced. Printed skill categories and source lines retain their original variants. Student correction revisions are not silently rewritten.

The review rendered the five most recent jobs as five status rows. The authorized result response now supplies its existing job ID, and a bounded selection helper chooses one linked job. A new current-version queued/running attempt takes priority so cancellation remains accessible; historical selected results use their own linked job. Missing historical jobs do not borrow unrelated statuses. Extraction/job history is retained. Cancellation feedback explicitly says requested, with recorded cancellation verified independently by the synthetic browser test.

## Authorized private resume retest

The same clean resume was reprocessed through the normal guarded queue. The new encrypted result has 23 complete printed skills lines versus nine previously. The structured list has 41 normalized skills versus 44 before: the three requested alias pairs merged; evidence was not deleted. Each canonical React, Microsoft SQL Server and REST API entry occurs once. Summary, education, employment and projects match the prior extraction exactly. The previous encrypted payload is unchanged, and the current result links to its actual job. It remains AWAITING_REVIEW with no confirmed-data release, automatic profile import or external request. No personal document, extracted value or screenshot is committed.

## Verification

Python: 145 tests plus four subtests passed, including ten targeted layout/skills/completeness tests. Backend: 31 suites / 275 tests passed. Frontend: production build/TypeScript/lint and 67 form/navigation/selection checks passed. Backend production build/lint passed. The existing Pydantic configuration deprecation warning and Node experimental VM warning remain. Synthetic tests cover aggregation across separated skills sections, aliases, printed evidence, non-equivalent skills, five historical jobs, historical selection, active attempts and absent jobs.

Final synthetic browser: [35 checks passed](../testing/results/phase43-skills-status-browser.json), including one progress row with retained prior job history, complete upper skills across both printed sections, recorded cancellation, correction persistence, report export and desktop/mobile preview. No uncaught page errors. Screenshots remain ignored locally; the synthetic desktop status rendering was inspected. Earlier reports retain their original test counts; no owner real-document accuracy percentage is inferred from synthetic tests. All eight earlier acceptance gates and remaining Phase 3/4 operational/legal/infrastructure gates remain open. External generation is disabled and provider usage ledgers are preserved.

## Next owner-assisted test

Open http://localhost:3000/documents and upload an authorized 10th marksheet, preferably a clear original scan/image, choosing the correct document type. Wait for the clean security scan, run extraction and compare original with extracted name, board/institution, year, subjects, maximum/obtained marks and printed percentage. Do not confirm uncertain values. A searchable PDF is a separate extraction route and does not establish image OCR accuracy. Real samples remain private; do not put documents or annotations in GitHub/chat. Separate development samples from untouched held-out evaluation documents. Phase 5 stays on hold.
