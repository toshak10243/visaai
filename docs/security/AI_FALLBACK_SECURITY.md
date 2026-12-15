# External OCR AI boundary - Phase 4.2

Automatic production/ordinary-student fallback remains disabled, including when a key exists. The separately authorized synthetic test workflow performed real Gemini calls within a persistent lifetime US$0.25 / 20-request approval. Backend has been restarted with live approval false and test-owner IDs empty. No real student documents were externally processed. Earlier Phase 4/4.1 closed-adapter descriptions remain historical evidence, not the current integration state.

## Dispatch and data controls

- Current security-approved document version and authorized owner required before preparation and publication; ClamAV bypass never authorizes OCR or AI.
- Additional non-production live flag, synthetic-only mode and exact test-owner allowlist required. Current model/provider/consent settings must match approved configuration. No public setting can enable production calls.
- Consent is explicit, unchecked by default, provider/version-specific, expiring and revocable. Local review works without consent. Withdrawal prevents later dispatch/publication; completed provider processing cannot be undone remotely by pretending to revoke it.
- Minimized excerpt or server-created image crop only. Crops have SHA/page/coordinates and allowed-field references. Sensitive account identifiers are excluded from the AI allowlist. Fixed HTTPS Google host; no redirects, tools, attachments-to-arbitrary-URLs or automatic retry.
- Strict static provider response schema plus server allowlisted keys, bounded candidate count/values, finite evidence coordinates and usage/model validation. Text-bound values must occur in the submitted source quote. Image-only values are possible only for an authorized crop/field and marked IMAGE_REVIEW_REQUIRED, never confirmed.
- Suggestions remain separate AES-GCM encrypted, owner/current-version-bound records. Original extraction remains immutable. A model response cannot update a student profile, authenticity status or consultant decision.

## Persistent spending controls

Serialized PostgreSQL admission checks current consent, global/user/document request limits and daily/monthly USD budgets. A stable approval reference enforces the owner's lifetime cap independently of pricing versions. One physical request per admitted identity, bounded by 15 seconds; no blind paid retries. Measured token costs settle successful delivery. Unknown/error/invalid-output delivery retains worst-case reservation, never silently refunded. Cost amounts use fixed-precision integer accounting. Concurrent cap, duplicate, repricing and reconciliation controls were verified in isolated real PostgreSQL.

Offline administrator reconciliation requires an active admin and receipt SHA256, bounded amount and ten-minute grace. It appends evidence; no actual invoice reconciliation has occurred. Standard-rate token estimates are not proof of billed amount. Last aggregate and retained failed attempts: [approval ledger](../testing/results/phase42-approval-ledger.json).

## Internal service and preview controls

OCR and raster preview hosts must be loopback with no credentials/path/query/redirects. Private service key required before multipart parsing. Strict PDF/image/DOCX inspection, pixel/byte/page/time/concurrency bounds and clean-version authorization apply. Preview produces a bounded PNG, never a public original file. Bounded multipart buffers and separate processes are not an OS sandbox, distributed admission controller or production streaming implementation.

## Open requirements

Provider legal/age/region/retention approval and real-data authorization, exposed credential rotation, independently annotated real documents, invoice reconciliation, production resource isolation, shared storage, distributed throttling and staged load remain open. OpenAI has contract tests but no approved live verification. Source evidence and deterministic validation do not establish issuer authenticity or guarantee correct OCR/LLM readings. Full accuracy/false-positive calibration requires representative annotations.

See [operations and current primary sources](../operations/OCR_PHASE42_GEMINI_SETUP.md), [full acceptance tracker](../planning/PHASE42_ACCEPTANCE.md). No production-readiness claim or Phase 5 authorization follows from these tests.
