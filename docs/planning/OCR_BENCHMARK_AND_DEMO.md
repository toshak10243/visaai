# OCR benchmark and demo acceptance - 9 December 2026

## What is ready

A repeatable local-only benchmark runs the same OCR extraction function and the actual compiled Nest field parser. It measures annotated-field exact matches, missing/mismatched fields, processing failures, rejected invalid files, optional normalized character error rate, page counts and median/p95 elapsed time. Failed positive cases remain in accuracy denominators. Unannotated fields are not silently scored as correct. Parser/infrastructure failures abort instead of counting as successful invalid-file rejection.

Name normalization ignores casing/repeated whitespace; dates accept explicit numeric formats without swapping day/month; marks preserve decimals and percentage units. Passport comparison removes whitespace but preserves characters. This is extraction quality, not document authenticity, admission or visa eligibility.

Reports contain pseudonymous case IDs and metrics, not raw OCR text, actual filenames or expected/recognized identity values. The manifest, original files and generated reports must stay under ignored `private-storage/ocr-benchmark`; resolved paths outside this tree are rejected. Real datasets require an explicit operator consent attestation. This does not replace the company's consent/privacy process.

## Run locally, no Docker or paid API

1. Build the backend: `npm --prefix backend run build`.
2. With OCR dependencies available, generate fictional fixtures: `python ai-service/scripts/generate_ocr_fixtures.py`.
3. Set PYTHONPATH to the absolute ai-service directory (and ai-service/.packages for this workspace's local dependency installation).
4. From the repository root: `python ai-service/scripts/benchmark_ocr.py --manifest synthetic/manifest.json --output reports/synthetic-run`.
5. Read ignored `private-storage/ocr-benchmark/reports/synthetic-run/report.md` and `report.json`. A SHA-256 of the compiled application parser and package versions identify the implementation measured.
6. Optional local compute/review estimates: add `--compute-inr-per-hour <supplied-rate> --review-inr-per-hour <supplied-rate> --review-minutes-per-document <measured-minutes>`. Missing prices remain unknown, not zero/free. Elapsed processing cost is approximate; it excludes idle hosting/storage/taxes and billing overhead.

Run baseline and improved versions into distinct output folders; reusing an output folder replaces only that run's report files. Latency covers extraction plus Node parser-bridge startup. The first case includes OCR model startup. This is a sequential local benchmark, not load/throughput testing. Negative-file timings are excluded from positive latency summaries.

## Client sample handover

Copy `templates/ocr-client-manifest.example.json` into private-storage/ocr-benchmark/client/manifest.json. Keep the public template unchanged. Place authorized/anonymized samples alongside the private manifest and replace all expected-field placeholders with exact visible values before setting consentConfirmed=true. Never commit this private directory, send it to a cloud OCR provider automatically, or use public document identifiers in case IDs.

Collect at least 20 representative positive documents: at least 5 passports, 5 tenth-grade marksheets and 5 twelfth-grade marksheets, spread across institutions/layouts. Include clear images, scanned PDFs, blur, mild rotation and multi-line labels. Additional transcripts and bad/password-protected files are useful separate groups. Use only authorized samples. Anonymization should replace identity values consistently while preserving layout; blacking out every scored field cannot measure extraction. Annotate all relevant visible supported fields. Optional expectedText must be the full page text, including headers, for meaningful CER.

Example real run: `python ai-service/scripts/benchmark_ocr.py --manifest client/manifest.json --output reports/client-baseline`.

The tool always reports productionReadiness=NOT_ESTABLISHED. Coverage flags are sample-collection aids, not automatic business approval. Real acceptance needs field-level review, failure analysis and a holdout set that was not used to tune the parser. No real samples have been supplied or benchmarked yet.

## Full functional flow

After generating fixtures and starting backend and AI services, run from backend: `node --env-file=.env scripts/smoke-documents.cjs`. It uses a generated synthetic passport and disposable local student/consultant accounts. It performs real upload/OCR, confirmation, consultant correction request, student resubmission, consultant acceptance, student feedback/dashboard verification, audit checks, private download and deletion. It does not fake OCR through database report seeding. Other reviewer-security/concurrency tests intentionally use seeded extraction fixtures to isolate review logic.

## Visual acceptance remains pending

The browser access host is unavailable in this session. No screenshots, visual passes or mobile/PDF-preview acceptance are claimed. When browser access is restored, verify this checklist at 1440 px, 768 px and 390 px, plus keyboard-only navigation and 200% zoom:

- Student login, upload, busy/error/retry states and document list; no horizontal overflow or overlapping mobile navigation.
- PDF original preview or clearly working download fallback; JPG/PNG original preview; revoked object URLs when closing/changing documents.
- OCR field corrections and confirmation; pending submission becomes read-only.
- Consultant login, queue filters/pagination, original vs OCR vs confirmed fields, changed-field labels and mandatory reason.
- Correction-required outcome visible to student; resubmission appears in queue; old/new field snapshots remain in history.
- Acceptance visible in dashboard and document page; accepted document cannot be edited/reprocessed.
- Stale reviewer decision displays conflict/reload; student account cannot open review data.
- Unreadable decision explains new scan upload; deleting a document removes its file access while audit metadata remains retained.

Record date, browser, viewport, observed result and evidence for each item. A server HTTP 200 response is not visual acceptance.

## Measured synthetic baseline

The initial parser matched 15/18 annotated fields across 6 positive fixtures (2 passports, 2 tenth-grade and 2 twelfth-grade marksheets). The multi-line-label fixture missed name, birth date and percentage even though OCR read the text. The production parser was changed to handle explicit labels on a separate line, with anchored labels/value validation to avoid treating a parent's name or another label as the student name.

After the fix: 18/18 annotated fields matched on the same six fictional fixtures; 2/2 negative files were rejected and no positive processing failures occurred. Median local elapsed time was approximately 2.04 seconds; nearest-rank p95 4.26 seconds, including first-case model startup and parser-bridge overhead. These are sequential single-machine synthetic measurements, not production throughput or an independent holdout accuracy estimate. Optional CER was not measured because these cases have field annotations only.

This is a diagnostic comparison on a tuning set. It does not establish real-document or general-layout accuracy. The baseline and improved private reports are retained in separate ignored folders; real samples, a holdout set and browser acceptance are still pending.

Validation for this work: 33 backend automated tests, 12 Python OCR/benchmark/cost tests and 26 combined real upload/OCR-to-consultant-decision API checks passed. Backend build and targeted backend lint passed. Generated private manifests/reports were confirmed ignored by Git. Visual verification is blocked by unavailable browser access; real-sample benchmarking awaits authorized samples. No production accuracy claim or paid-provider selection was made.
