# Private owner document acceptance

## Phase 6.6.2 checkpoint — 22 December 2026

Read [current acceptance](../planning/PHASE662_ACCEPTANCE.md) for scoped results and unresolved defects. Current DigiAbroad URL is http://localhost:3001/documents because3000 belongs to another repository. Use `python scripts/acceptance-local.py status --frontend-port 3001`. Keep real indexing and external generation disabled; no new owner-document authorization or real sample was exercised. All prior gates remain open.

Separate support outcomes are unverified heuristics, not entailment or factual confidence. New retrieval heldout rejects53/75negatives but accepts22unsupported queries; positives75/75, while old development rejects30/120valid queries. New OCR fields618/624 coexist with264/324ordered table cells and107/120classification. Future consumers require explicit confirmed facts and manual support checks; no Phase7/8 or final accuracy/production approval. Observed timings do not establish controlled per-stage speedups, peak RAM reductions or capacity. Historical reports below stay unchanged.

Local URL: http://localhost:3000/documents. Check `python scripts/acceptance-local.py status` first; main stack and live scanner must be healthy. Keep ordinary indexing disabled and external generation disabled. Embedding worker is optional to ordinary review. Never bypass malware scanning to proceed.

1. Choose only your own authorized document. Start with resume PDF/DOCX, then Class10, Class12, BCA/MCA marksheets, degree, employment/internship, complex Word and Hindi-English content. A searchable PDF and its scanned image are separate tests.
2. Upload through the private vault. Wait for a real clean scan, then Extract & Review. Processing completion is not accuracy acceptance.
3. Compare the original preview to complete text. Search and navigate matching groups; read all long paragraphs rather than relying on visible editor height or a printed browser screenshot. Check headings, footnotes, continuation pages, missing/duplicate sections and Hindi characters.
4. Compare structured fields and nested education/employment/projects. For tables, check every subject/transaction stays in the right row/column, not just that the number appears somewhere. Validate printed versus derived totals, supported denominators, dates, currency and grades.
5. Record expected, wrong, missing and unsupported values privately using the existing [owner acceptance utility](../operations/OCR_OWNER_ACCEPTANCE.md). Keep development samples separate from held-out acceptance cases. Use private case UUIDs only in local utilities; never put documents, annotations, screenshots, IDs or sensitive extracted values in Git/public issues/logs.
6. Save corrections separately; machine results/history remain immutable. Confirm only after comparing evidence. Reconciliation is another explicit action—confirmation does not silently update your profile. Do not confirm uncertain values merely to make a test pass.
7. Download the private preparation report and compare complete structured content. Store it privately. Ordinary private knowledge indexing must display disabled; do not attempt to activate it for acceptance.
8. Report a sanitized failure category and private case reference through the authorized workflow. A developer needs explicit sample authorization before opening a real document. Never send it externally without separate authorization.

Record per case: format/category/pages, engine and processing time, annotated field matches/wrong/missing, table cell associations, complete paragraphs, current version/review revision and final owner pass/fail. Do not infer aggregate accuracy from one resume. Independent issuer authenticity, admission/visa decisions and production readiness are outside this test.

This session prepares the workflow only; no new owner sample was authorized or tested. Owner acceptance remains pending. Google linking, legal approval, credentials, source research, shared storage, infrastructure and production gates remain open.
