# Phase 4 implementation map

Delivery date: 15 December 2026. Baseline: `16d5a73`. Local functional delivery with explicit partial capabilities; this is not production acceptance and does not authorize Phase 5.

The existing vault, ClamAV gate, encryption keys/envelopes, document versions, PostgreSQL extraction queue and consultant assignments are reused. No replacement upload service, plaintext result pipeline or paid provider is introduced. Only a current `READY` version with a real `clean` scan can enter processing; source eligibility and claim ownership are checked again before publication.

## Code and contracts

- `ai-service/app/document_intelligence`: private pre-parser authentication/body bounds, bounded PDF/image/DOCX extraction, local RapidOCR adapter, classification, source evidence, typed results, validations and permanently disabled external fallback dispatcher.
- `backend/src/modules/documents/document-intelligence.*`: queue orchestration, encrypted immutable results and review revisions, profile/cross-document comparisons, ownership/assignment checks and explicit existing-record reconciliation.
- `backend/src/modules/documents/extraction-queue.service.ts`: existing queue extended with leases, fencing, bounded retries, cancellation and actual progress. Initial CPU concurrency is one.
- `backend/scripts/migrations/20261214-document-intelligence.sql`: additive result/review/reconciliation tables and queue metadata/indexes; registered in the existing migration runner.
- `frontend/src/components/documents/IntelligenceReview.tsx`: same branded shell, private original and extracted evidence, editable field/table corrections, history, confirmation and explicit profile update. Assigned consultant review is embedded in the existing review screen.
- [Static API contract](PHASE4_OPENAPI.json): documented OpenAPI contract, not generated runtime Swagger certification.

Machine extraction is immutable. Student corrections and human decisions are encrypted append-only revisions. Profile updates require a selected existing owned record, selected allowed field, confirmed current review and matching profile revision. Protected identity/contact fields and duplicate record creation are excluded.

## Operator setup and rollback

Follow [local setup](../operations/OCR_LOCAL_SETUP.md). Start PostgreSQL, update/start/probe ClamAV, apply the additive migration, then start the existing backend, private Python service and frontend. No Docker or paid API key is required. No ordinary request downloads models; model hashes are checked against the recorded local baseline.

Before a rollback, stop OCR workers and new enqueue requests. Preserve result tables, job metadata, encrypted files and compatible keys. Do not drop tables or rewrite old reports. Do not run an older plaintext extraction worker against `ocr-v2` jobs. Restore a tested compatible code/migration combination and validate current-version security before resuming. Operational backup/restore and key recovery remain open gates.

## Further evidence

See [acceptance report](PHASE4_ACCEPTANCE.md), [architecture](../architecture/OCR_ARCHITECTURE.md), [schemas](../architecture/DOCUMENT_EXTRACTION_SCHEMAS.md), [queue](../architecture/OCR_JOB_PROCESSING.md), [security](../security/OCR_DATA_SECURITY.md), [fallback controls](../security/AI_FALLBACK_SECURITY.md), [accuracy](../testing/OCR_ACCURACY_BENCHMARK.md) and [performance](../testing/OCR_PERFORMANCE_TESTING.md).
