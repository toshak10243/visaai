# Phase 3 acceptance report - review pending

Phase 3 core conditionally accepted by owner for continued development. Local functional implementation and live local ClamAV verification delivered; not production-ready. Phase 4 had not started at this Phase 3 delivery checkpoint; the owner subsequently accepted this report and authorized Phase 4. See PHASE4_ACCEPTANCE.md for the later workstream. Phase 2 core remains conditionally accepted, with its eight open gates unchanged.

| Area | Classification | Evidence / limitation |
| --- | --- | --- |
| Existing data/functionality | Implemented and verified in regression checks | Existing documents table, envelopes/keys, auth/profile/assignment/review flows preserved; old preparation UI routes retained. No user password reset or key rotation. |
| Registry and checklist | Implemented and locally verified | Nine categories, typed registry, persisted versioned/contextual rules, explicit preliminary defaults and availability choices. No invented official country requirements. |
| Vault UI | Implemented; browser verification pending | Search, filters, stable sorting/page bounds, upload progress/cancel/retry, details, preview, replacement, version history and delete. Build/lint/navigation checks are not visual acceptance. |
| Upload trust boundary | Implemented and verified with synthetic inputs | MIME/extension/signature, file limits, strict filenames and real PDF/image/DOCX structural parsing. Conservative active-content rejection is not full sanitization. |
| Quarantine and lifecycle | Implemented and verified in DB/API tests | QUARANTINED/SCANNING/READY/REJECTED/SCAN_FAILED/DELETED; separate processing/review metadata; unavailable scanner never silently releases files. |
| Authorization and version access | Implemented and verified | Session owner, foreign-object denial, controlled consultant path, private version endpoints, immutable file keys and stale revision conflicts. |
| Encryption and integrity | Implemented and verified with synthetic data | Randomized AES-GCM, key-ID compatibility, authenticated owner/key context and tamper/hash failure checks. Operational key custody/rotation/recovery remain open. |
| Durable jobs and replacement | Implemented and verified locally | SKIP LOCKED, leases/claim fencing, bounded retries/jitter, prior-version preservation, quota race/rollback and worker crash recovery. Full staging crash/load exercises pending. |
| Deletion/cleanup | Implemented and locally verified | Immediate access denial, deferred physical purge, rejection cleanup and local old-orphan reconciliation. Review/OCR metadata and backups need approved retention; no immediate irreversible-erasure promise. |
| Local provider | Implemented and verified | Encrypted filesystem fixtures, no public file serving, safe key/root checks. Host ACL/TOCTOU/isolation and large-inventory reconciliation still need operational validation. |
| S3 adapter | Implemented; live verification blocked/pending | Offline SDK contract test only. No authorized bucket/private-policy/IAM/shared-storage or recovery evidence. Local development requires no AWS purchase. |
| Malware scanning | Live local operation verified; production operations open | Native ClamAV 1.4.7, current official definitions, loopback-only listener, real clean PDF release, direct harmless EICAR detection and outage/retry/recovery verified. No bypass. Supervised startup/updates, production resource/security validation remain open. |
| OCR-ready contracts | Implemented and regression-tested | Version binding, status/attempt/error/engine slots; existing local RapidOCR preserved. DOCX package validation is not a page-count or OCR result. New hybrid OCR belongs to Phase 4. |
| Database indexes/query plans | Indexes implemented; representative verification pending | Owner/update/type, version/history and pending-job indexes, isolated EXPLAIN only. The earlier representative-query-plan gate stays OPEN. |
| Performance | Harness implemented; staged verification pending | Bounded local metadata measurement only when recorded. Upload/download/scanner/queue throughput, hardware monitoring and 10,000-user staging remain OPEN. |
| Production/legal | Blocked | Legal drafts remain unapproved; public production registration block preserved. No production deployment or readiness declaration. |

## Verification results

Verified locally on 14 December 2026:

- Backend: production build and lint passed; 21 suites / 214 unit and integration tests passed. Final build after the last vault query/legacy checks passed.
- Isolated real PostgreSQL and encrypted filesystem: 43 vault checks passed, including quota concurrency, forced transaction rollback/orphan recovery, legacy adoption, fenced jobs and version access. Scanner/parser transport fixtures are not live antivirus evidence.
- Live local API: 35 functional checks plus 12 bounded metadata requests passed (47 total), with synthetic users/files and no email or paid AI calls. Quarantined downloads denied and foreign ownership checks passed.
- Existing authentication/profile PostgreSQL regression: 55 + 28 checks passed.
- Frontend production build, TypeScript and lint passed; 61 form/navigation checks passed. No browser visual or keyboard verification performed.
- Python: 26 document/benchmark/cost regression tests passed; the 13 structural-inspection tests passed again after final strict PDF checks. One existing Pydantic deprecation warning remains.
- Production dependency audit: zero known vulnerabilities reported for backend production dependencies at this check; this is not a security certification.

The local metadata smoke used two synthetic users and 12 requests: 11.56 requests/second, p50 16.28 ms, p95/p99 20.39 ms, zero unexpected errors. This tiny run is not a capacity benchmark; upload/download/scanner throughput and server resource monitoring were not measured. Aggregate evidence: [local metrics](../testing/results/phase3-local-benchmark.json).

Legacy files with missing byte-size metadata require operator reconciliation before new uploads/adoption; sizes and key IDs are never fabricated. Local orphan inventory remains bounded and needs large-inventory operational validation.

Synthetic artifacts are limited to test source and aggregate metrics, never real student documents, upload binaries, credentials or database dumps. Initial Phase 3 core was pushed as `a13e136`. Live scanner verification changes are committed/pushed separately; the resulting commit is reported in the delivery message.

## Live local scanner follow-up - 14 December 2026

The owner conditionally accepted Phase 3 core and requested this scanner verification before Phase 4. Native portable Windows x64 LTS was chosen; installed under ignored `.local-tools/clamav/`, no Docker/WSL distribution, system service, firewall opening or administrator installation. Existing fonts/UI, database records and encryption keys preserved. Actual root/backend env scanner settings updated; secrets remain uncommitted.

- Official ClamAV 1.4.7 archive authenticated: good detached Cisco Talos GPG signature; fingerprint `5BAD CA26 65EF 59DC F8A2 3D8B 707F 0DB4 8083 6771`. Archive SHA-256 `f2c027084974674dbd8db5ae57fa3f14bde0a54450cafa10b7cc05ad20131ecf`. Public key provenance is official HTTPS documentation, not independent out-of-band certification.
- FreshClam successfully downloaded/tested official databases: daily **28211**, main **63**, bytecode **339**. `sigtool --info` verified daily CVD; daily build date **14 December 2026 06:24 UTC**. Older main/bytecode build dates are the versions currently advertised by FreshClam, not failed updates.
- Actual PING/VERSION: `PONG`, `ClamAV 1.4.7/28211/Mon Dec 14 11:54:55 2026`. Windows listener verified only on `127.0.0.1:3310`, no LAN/public binding. Backend uses existing INSTREAM adapter with 30-second timeout and explicit development bypass false.
- **34 live scanner/PostgreSQL/encrypted-filesystem/parser checks passed**, no mock scanner/parser. Safe generated PDF observed QUARANTINED -> SCANNING -> READY with scan_result clean. Standard harmless EICAR fixture generated in memory was rejected by the actual engine (`Eicar-Test-Signature FOUND`), with no actual malware used.
- Three unavailable-scanner attempts verified bounded backoff, encrypted quarantine/SCAN_FAILED and access denial. Outage was induced only for an isolated worker via a verified closed local port; the shared scanner and real student jobs were not stopped/altered. Retry/backoff timestamps advanced only in the isolated test schema. Explicit owned retry recovered after restoring the real endpoint.
- Prior clean version remained downloadable through failed replacement attempts. A synthetic pre-existing consultant-accepted metadata fixture remained accepted during outage and was snapshotted when a new version became current; this is preservation evidence, not a live human consultant approval. Structurally invalid replacement was rejected by the real parser and retained the preceding clean version.
- **23 live HTTP checks passed** against running NestJS and its normal background worker: actual clean PDF release, byte-identical authorized preview/download, no-store/nosniff/sandbox headers, foreign 404, anonymous 401, quarantine 409. Quarantined OCR requests returned 409 with no extraction job created. Raw EICAR masquerading as PDF was rejected by file-type validation; direct engine detection was verified separately. No emails or paid AI calls.
- Relevant regressions: **15 backend security/vault tests and 43 isolated PostgreSQL/filesystem checks passed**. Probe/test scripts parse successfully. Frontend and application source were unchanged in this scanner follow-up; no additional browser verification is claimed.

Evidence: [live isolated checks](../testing/results/phase3-live-clamav.json), [live HTTP checks](../testing/results/phase3-live-clamav-http.json). Repeatable installation, startup, updates, probe, troubleshooting and recovery: [local scanner operations](../security/CLAMAV_LOCAL_SETUP.md).

Scanner currently runs as a managed local process. One-shot FreshClam update is configured and tested, **automatic scheduling/autostart is not installed**. Run updates at least daily and start the scanner after reboot; production supervision/freshness monitoring remain open. The startup configuration refuses daily definitions older than seven days; this does not replace regular updates.

Phase 4 had not started at this Phase 3 delivery checkpoint; the owner subsequently accepted this report and authorized Phase 4. See PHASE4_ACCEPTANCE.md for the later workstream. Owner approval and detailed requirements were subsequently provided; no Phase 5 authorization is implied.

## Open acceptance gates (explicitly preserved)

1. Browser visual, responsive and keyboard checks (owner-deferred; no screenshots).
2. Interactive Google OAuth account signup/login/link/cancellation.
3. Exposed credential rotation, including controlled document-key migration where applicable.
4. Representative database plans, cardinalities, locks and resource measurements.
5. Production infrastructure and distributed global rate limiting/proxy trust/pool budget.
6. Authorized private shared storage and multi-replica validation.
7. Staged load up to 10,000 concurrent users with a realistic document workload.
8. Client-approved legal policies, retention/operator details and deployment approval.

Additional Phase 3 operational gates: supervised scanner/update operations and production validation (local updated ClamAV/EICAR gate verified above); real shared-provider/security validation; host ACLs and backup/restore; large-file memory/streaming and reverse-proxy limits; large inventory/S3 orphan operations. Bounded multipart buffering is a documented limitation, not a full streaming implementation. No Phase 4 start without owner review.
