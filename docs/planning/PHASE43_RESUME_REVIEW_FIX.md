# Phase 4.3 - resume layout and structured review correction

16 December 2026. Owner-assisted resume acceptance remains pending. This corrects reproducible defects found after the earlier report-export fix; it is not final Phase 4 acceptance or production readiness. Phase 5 has not started.

## Root causes and changes

Direct PDF text was parsed in content-stream order. A visually adjacent skills column could therefore enter an employment section and become a role or responsibility. Bounded character coordinates now produce section/column-aware parsing order while preserving the original page text and original source lines. Printed headings and general role/technology separation guide association; no owner identity, expected values or particular resume template is encoded. Source rectangles remain optional when a complete record cannot be represented reliably; individual printed source evidence remains available.

Unlabelled header location recovery now retains printed evidence. Technical lists are excluded from employment role candidates, skills are cleaned and deduplicated, and printed categories/project text and numerical claims are retained. Findings are filtered against the final recovered candidates so recovered contact fields do not keep obsolete missing warnings. National phone comparison uses the valid explicit international profile number as country context, preserves the printed value and refuses ambiguous suffix matching.

Nested education, employment, responsibilities, skills, projects and professional links have bounded structured editors. Long free text uses multiline controls. Corrections are stored in separate encrypted review revisions; machine results remain immutable. Derived experience uses the union of printed month intervals, excludes the current incomplete month and future intervals, and is labelled as derived, not verified employment. Invalid historical machine intervals remain visible without contributing duration; reversed corrected intervals are rejected.

The original preview stays in the review grid with bounded sticky desktop scrolling; mobile has an explicit return-to-original link. Student and consultant views expose saved structured corrections and source evidence. Export includes original machine data and effective corrections separately. The authorized confirmed-data endpoint refuses unconfirmed results; future consumers must use current confirmed records rather than raw machine candidates. No recommendation/interview consumer was started.

Pending human review may only be withdrawn by the authorized student with current revision and a reason. WITHDRAWN is an immutable audit event; workflow state returns to the existing DRAFT state. Accepted expert decisions cannot be withdrawn through this action. The owner expressly approved withdrawal and reprocessing of this sample; no approval or student confirmation was fabricated.

## Private owner sample verification

The same existing security-approved resume was reprocessed locally through the queue after the approved withdrawal. The job succeeded. The current encrypted persisted result and actual preparation exporter were read through the services: employment role matches the printed header, location has printed evidence, phone comparison is NORMALIZED_MATCH, contradictory missing-field findings are zero, and exported raw text and structured resume are present. Prior results and withdrawal audit remain present. The new result is AWAITING_REVIEW and both confirmed-data outputs remain null. No unconfirmed values were imported into the student profile.

This sample is now a development regression, not independent accuracy evidence. No real sample or personal extracted values, screenshots or annotations are included here or in GitHub. No external generation occurred and existing provider usage ledgers were preserved. Scanned-resume accuracy and owner confirmation remain separate pending acceptance steps.

## Verification

Backend production build and lint passed; full regression: 31 suites / 274 tests passed. Final focused structured-review/export suites: 19 tests passed. Frontend production build, TypeScript, lint and 61 form/navigation checks passed. Python full regression: 141 tests plus four subtests passed; the final coordinate-source and month-boundary suite passed six tests. An existing Pydantic configuration deprecation warning remains.

Final live API: [254 checks passed](../testing/results/phase43-resume-review-http.json), including upload/clean scan/extraction/persistence, cross-category report payloads, structured edits, confirmed-only access, ownership and pending-review withdrawal/repeat denial. Final synthetic browser: [33 checks passed](../testing/results/phase43-resume-review-browser.json), including structured correction persistence, actual desktop sticky position, mobile original visibility/no overflow, confirmed corrected records and report export; no uncaught page errors. Synthetic desktop/mobile screenshots were inspected and remain ignored locally. These workflows use disposable synthetic identities/documents and live local PostgreSQL, ClamAV and OCR; they do not establish universal extraction accuracy or production capacity.

Failure accounting: a first browser run stopped on an ambiguous test heading selector; the selector was corrected. A strengthened viewport assertion then exposed mobile anchor positioning above the preview: return navigation now explicitly scrolls the application container and returns keyboard focus to the original panel. An initial withdrawal transaction failed an existing state constraint and rolled back completely; mapping the withdrawal event to existing DRAFT workflow state fixed it without loosening the constraint. A final integration invocation was blocked by sandbox access to native Python packages, and immediate retries met the normal login rate limit. Native-package access was authorized and cooldown respected; no limiter or scanner bypass was enabled.

All eight previous acceptance gates and remaining Phase 3/4 operational, legal, credential, shared-storage, representative-data and staging gates remain explicitly open. Synthetic browser verification does not close full owner/device/accessibility acceptance. Production readiness is not claimed.

## Owner retest

Open http://localhost:3000/documents/preparation, choose the existing resume and select **Review extracted details**. Review original evidence against the new fields and nested records. Save corrections as a draft if needed, download a fresh preparation report, and confirm only after checking it. Old downloaded reports do not change. Real documents must remain private; no external provider consent is implied.
