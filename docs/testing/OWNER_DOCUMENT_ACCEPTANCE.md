# Private owner document acceptance

## Phase 6.6.5 owner workflow — 24 December 2026

Use **http://localhost:3001/documents**; port3000 is unrelated. No owner file was accessed this cycle. Explicitly authorize the particular local document/version before agent diagnosis. Requested coverage: resume PDF/DOCX, Class10/12/BCA/MCA marksheets, degree/employment certificates, complex Word, mixed Hindi-English and mobile-camera files. Use separate development and untouched evaluation samples. Upload through the vault, wait for a real clean scan, extract, then compare original, complete text, tables, alternatives and findings. Region coordinates are prepared-image coordinates; no invented original-page highlight. Do not automatically confirm/reconcile/index. A high recognition confidence is not correctness.

Follow [private annotation operations](../operations/OCR_OWNER_ACCEPTANCE.md): `capture DOCUMENT_UUID --authorized` (or `--heldout`), `edit CASE_UUID`, manually set expected values and critical/reviewed flags, `score CASE_UUID`, `report CASE_UUID`, then `seal CASE_UUID` after saving. Commands use `node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs`. Scratch annotations/reports are plaintext while open inside the private ignored directory; scoring/sealing is not secure deletion of editor/OS backups. Never place private documents, annotations, screenshots or results in Git/chat/public logs.

No real/private indexing, external generation or owner accuracy acceptance is implied by [Phase665 synthetic results](../planning/PHASE665_ACCEPTANCE.md). Full owner/scanned/academic/financial/Hindi acceptance and all older production/legal/research gates remain open.

## Current Phase6.6.4 gate

Read [current acceptance](../planning/PHASE664_ACCEPTANCE.md). No final OCR/RAG/production acceptance or Phase7/8 authorization. New authored heldout34/36fields,112/114cells; strict support has material Hindi recall limitations despite rejecting measured unsupported claims. No owner samples were accessed in this cycle. Owner must authorize/provide separate development/adjudicated-heldout samples privately, review original versus fields/tables/source/conflicts and explicitly confirm corrections. No automatic profile import or external transmission. Preserve Google/device/legal/credential/shared-storage/staging/load gates and prior blocked full-index/security/outage reruns. Scoped conflict facts require future authorized regeneration; historical chunks are compatible but not retroactively enriched.

## Current Phase 6.6.3 checkpoint - 22 December 2026

See [current acceptance](../planning/PHASE663_ACCEPTANCE.md), [OCR](../testing/FINAL_OCR_ACCURACY_REPORT.md), [tables](../testing/FINAL_TABLE_RECONSTRUCTION_REPORT.md), [RAG](../testing/FINAL_RAG_EVIDENCE_REPORT.md) and [complete failure audit](../testing/PHASE663_BUG_REGISTER.md). Final accuracy acceptance remains open; new independent scalar392/498, cells1093/1206, classifications178/180, accepted RAG positives80/100 and negatives100/100 rejected. These are bounded synthetic tests, not owner/production acceptance. Remaining local defects are not infrastructure blockers.

Current local URL **http://localhost:3001/documents**; port3000 is another repository. `python scripts/acceptance-local.py start|status|restart|stop --frontend-port 3001`; optional worker `python scripts/knowledge-local.py start|status|stop`. Safe ordinary mode disables external generation and both indexing modes. Never enable private indexing or bypass scans to complete acceptance. Full synthetic-index journey retest remains open after automatic approval review blocked that action; ordinary safe restart succeeded.

Real owner cases remain private and need authorization, separate development/held-out annotations and explicit student confirmation. No new real document was opened/reprocessed/confirmed. All historical OCR/research/OAuth/legal/credentials/storage/staging/production gates remain open. No Phase7/8 authorization. Historical sections below do not override this checkpoint.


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
