# Document extraction prototype - 8 December 2026

## Working scope

Student route: `/documents`, linked from the checklist. Upload genuine PDF/JPG/PNG signatures, private random filenames, 10 MB limit, authenticated owner-only downloads, category validation, duplicate rejection within a category, deletion, extraction/retry, OCR text and per-page confidence, conservative labelled-field extraction, name comparison, student correction and persisted review request. Original OCR output and corrected fields are separate. The backend never sets an OCR document to passed. The checklist cannot promote documents to AI-verified. Previous demonstration reports are labelled as legacy output in the documents API.

The OCR service uses RapidOCR with ONNX CPU inference and PDFium page rendering. Requests require an internal service key. Maximum 5 PDF pages and 20 MP images; page images are bounded to 2400 pixels. Invalid/encrypted files fail explicitly. Only one OCR request processes at a time per AI process, with busy responses and retry; backend timeout is 120 seconds. This is a synchronous local prototype, not a durable production queue. First-use OCR models may require network downloads. Do not expose the AI service publicly.

## Local setup (no Docker)

Install `ai-service/requirements.txt` into a Python environment. Local development in this workspace installed the OCR packages into ignored `ai-service/.packages`; set `PYTHONPATH` to that absolute directory before starting uvicorn. Run from `ai-service`: `python -m uvicorn app.main:app --host 127.0.0.1 --port 8000`.

Set the same cryptographically random `OCR_SERVICE_KEY` in backend/.env and ai-service/.env. Backend defaults to `OCR_SERVICE_URL=http://127.0.0.1:8000`. Keys and models are excluded from Git. No paid provider or paid API key is needed for this prototype.

Build backend with `npm --prefix backend run build`; run compiled backend from its directory. Existing documents table JSON report is used; this slice requires no new columns. Legacy disk-storage documents need re-upload into private storage. Do not copy old public document directories into static web hosting.

## Evidence and limits

Real synthetic printed-image OCR and scanned-PDF OCR are exercised by `python -m unittest discover -s tests -v` from ai-service with dependencies available. Tests check missing service key, invalid file, retired fake-verification endpoint, extracted name/marks and six-page rejection. Synthetic data only; these tests do not establish accuracy on student documents.

Backend unit tests cover signatures, missing evidence and extracted-name mismatches. `backend/scripts/smoke-documents.cjs` uses two disposable local accounts and `private-storage/fixtures/scan.png` (synthetic Asha Sharma scan) to exercise the actual backend, database and OCR service. Run from backend using `node --env-file=.env scripts/smoke-documents.cjs`. It checks private upload, duplicate detection, cross-user isolation, confirmation/corrections, status protection, downloads and deletion; test accounts/files are cleaned up. The script is restricted to development and loopback DB hosts.

## Next work before client pilot

1. Representative, consented passport/marksheet samples; field-level accuracy and failure benchmarks. Current field parsing is conservative labelled-text regex, not a full marksheet/table or passport MRZ parser. Missing labels require manual correction. No forgery detection, issuer validation or guaranteed accuracy.
2. Consultant/admin queue, reviewer decisions, assignment, notifications and audit events. Student confirmation currently saves a review-request state only.
3. Durable background jobs with polling, distributed concurrency/idempotency, retry policies and restart recovery. Current per-process locks cannot coordinate multiple replicas or recover abandoned processing after crashes.
4. Upload history/version retention, antivirus/file sanitization, deletion/retention policy, access audit, storage quotas and encryption/backups. Local private filesystem storage must be replaced/configured for production.
5. Per-student usage ledger, cost accounting, provider comparison and plan quotas. Reports currently record page count/provider/attempts for the latest extraction, not a billing-grade immutable ledger. Local OCR has compute cost even without per-page API billing.
6. Verified country/programme rules and preliminary eligibility, then university shortlisting. No invented country thresholds or visa probabilities. Confirm Canada/Australia/European country scope and plan-validity conflict from meeting.
7. Production hosting, model/package license review, load tests, visual/browser tests and an end-to-end staging journey. No production-readiness claim.

Reference implementation documentation: https://github.com/RapidAI/RapidOCRDocs/blob/main/docs/quickstart.en.md and https://pypdfium2.readthedocs.io/en/stable/python_api.html .

Validation completed for this slice: backend/frontend production builds passed; frontend targeted ESLint and TypeScript checks passed; 29 backend tests passed; four OCR test methods passed including real image and scanned-PDF extraction and PDF page-limit rejection; 16 local database/API/OCR workflow checks passed. Interactive visual browser testing and representative real-student accuracy benchmarking remain pending.
