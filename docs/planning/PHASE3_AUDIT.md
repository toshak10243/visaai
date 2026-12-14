# Phase 3 audit - 14 December 2026

Owner authorized Phase 3 after conditionally accepting Phase 2 core. Existing UI/font/colours and all records must remain. Browser checks remain deferred; production gates remain open.

## Reused implementation

- Existing documents table and canonical /documents routes, consultant assignment/review guards and review events.
- AES-256-GCM ABRDOC01 envelope with key identifier, random nonce, owner/key AAD and tag verification before returning plaintext.
- Private local storage, ClamD INSTREAM adapter, PostgreSQL OCR queue/leases and soft deletion.
- Python FastAPI bounded PDFium/Pillow structural inspection and working RapidOCR prototypes; no replacement or new AI calls.
- Existing usage entitlement policy remains separate from engineering byte limits.

## Findings

- Upload scans/parses synchronously, then stores a single file. No durable security quarantine/version promotion; failed replacement has no dedicated lifecycle.
- Development scan bypass occurs implicitly when no scanner host is configured. Must require explicit opt-in and fail closed otherwise.
- Upload accepts only PDF/JPEG/PNG, 10MB and five PDF pages; no bounded DOCX validation.
- Local filesystem accesses lack complete symlink checks/provider abstraction. Encryption already authenticates owner and storage key; retain old keys/envelope.
- Document list is unbounded; no vault search/filter/server pagination/version history/engineering storage quota.
- Existing OCR/report statuses must remain separate from storage safety. OCR must not consume quarantined files.
- Old checklist contains historical countries and official-sounding prototype rules. New vault checklist must explicitly label preliminary platform planning and avoid adding unverified immigration requirements.

## Work

Implement additive immutable versions and leased scan/cleanup jobs on the existing logical documents, encrypted private provider, safe scan failure/retry, quota locks/idempotency, secure release/download gates, registry/checklist and paginated UI. Preserve legacy document access behind the same scanner release checks. S3 adapter and live scanner/provider validation must be distinguished from local/fake-transport tests. No Phase 4 work.
