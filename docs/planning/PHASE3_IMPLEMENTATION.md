# Phase 3 implementation

The existing document system was extended, not replaced. See [audit](PHASE3_AUDIT.md), [architecture](../architecture/DOCUMENT_MANAGEMENT.md) and [security controls](../security/FILE_UPLOAD_SECURITY.md).

## Reused functionality

Existing documents, application/profile relationships, AES-GCM envelopes/keys, private root, ClamD adapter, extraction queue, consultant assignment/review guards, review/audit history, usage entitlement rules and RapidOCR prototypes. Existing auth/profile records, Instrument Sans, navy/gold colours and premium light shell preserved. Browser checks remain deferred by owner. All eight earlier production/verification gates remain open.

## Implemented

- Private paginated/searchable/filterable/sortable vault, real summaries, type registry (nine categories), per-file progress/cancellation/retry and sequential batches up to ten.
- Immutable encrypted versions, expected file revision, same-owner upload-ID/content retry handling, quota locking and preserved prior released files. Cursor-based version history and authorized historical downloads.
- Durable quarantine, scanner/structural checks, claim leases/fencing/backoff, explicit failure/retry and deletion/rejected-file purge jobs. No silent development bypass; no ordinary preview/download/processing until released.
- Real bounded PDFium/Pillow/DOCX ZIP/XML inspection via the existing authenticated private Python inspection endpoint. No new OCR or AI provider calls. Existing RapidOCR extraction limits remain separate.
- Local private storage abstraction and optional SDK S3 adapter with existing AWS config fallback. Local mode makes no AWS calls. No public documents, signed permanent URLs or public document viewer.
- Safe preview/download response headers, redacted exception responses, actor/document/version/outcome audits and owner-validated optional profile associations.
- Preliminary data-driven checklist rules with source/effective/reviewer/version requirements for official entries; default rules are recommended platform planning only. Unavailable/not-applicable preferences persisted.
- Logical deletion blocks all versions immediately, schedules encrypted-file cleanup and retains metadata until approved retention. Legacy encrypted files remain supported and are adopted on replacement/deletion; unknown key/integrity metadata is never fabricated.
- Existing explicit OCR jobs now bind version IDs and processing-state contracts; student confirmation/human review update separate version review metadata. No PaddleOCR migration or Phase 4 work.

## Routes and migrations

`/documents`, `/checklist` are current vault/planning pages. `/documents/preparation` preserves OCR/corrections/review; `/checklist/preparation` preserves earlier manual preparation records with an explicit historical notice. Later-phase routes untouched.

Migrations: 20261214-document-vault.sql (versions/jobs/quota indexes), document-vault-followup.sql (versioned rules and OCR contract metadata), document-legacy-keys.sql (nullable unknown legacy key ID). Applied by the existing local migration runner. Production application requires a controlled migration step; synchronization stays disabled outside development.

Rollback/recovery: stop new writes/workers, retain all added tables, files and old keys; restore the prior application only after checking its read compatibility/security limits. Do not drop populated versions or reset keys. Back up DB and private encrypted storage together; test restoration before retiring old keys. Physical purge and backups need approved retention, not a blind rollback script.

## Verification interpretation

Tests distinguish real PostgreSQL/filesystem/HTTP/structural parsing from controlled scanner/parser transports. The initial core lacked a live scanner; the subsequent local ClamAV clean-PDF/EICAR/failure/recovery verification is recorded in acceptance. No production antivirus certification, live S3 validation, browser screenshot, approved legal policy, rotated external secret or 10,000-user capacity is claimed. See [acceptance](PHASE3_ACCEPTANCE.md).
