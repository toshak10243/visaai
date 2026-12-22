# Knowledge index security boundary

22 December 2026. **Ordinary real/private document indexing remains disabled pending owner/security/host approval.** Successful synthetic tests are not approval to activate it. Production is denied regardless of the synthetic flag.

The only implemented activation requires non-production, LOCAL_OCR_ACCEPTANCE=true, KNOWLEDGE_SYNTHETIC_ENABLED=true, an active verified student in the reserved @example.test domain, current real-clean confirmed source and separate per-document authorization. An ordinary owner account cannot enable indexing through these endpoints. Sensitive passport/financial/immigration categories are excluded; exact values reuse authorized confirmed structured APIs.

## Protection and authorization

- Both chunks and embeddings are encrypted together with existing authenticated AES-GCM key envelopes and an owner/index-specific context. Original-file encryption alone is not offered as vector protection. No plaintext chunks, vectors, tokens or private FTS terms are persisted in search columns.
- PostgreSQL metadata includes only IDs, versions, states, attempts and timing/model references. Payload is bounded at 1.5MB per document. No query/content in audit details; no persistent query/result cache. In-memory retrieval is bounded to a selected document or up to three selected documents for context.
- NestJS JWT/active-session/legal/rate controls remain. Students access their own resources; staff need existing assignment/admin authorization and submitted confirmed evidence. Consultant assignment is rechecked under database locks; revoked/foreign users cannot retrieve private content.
- Deletion/replacement/rejection/unclean scan, changed result/review/consent/model, inactive owner or missing confirmation prevents return. Consent is checked before embedding and again before output. Multi-document assembly checks initial/final generation and source snapshots. No search-all-then-filter design.
- Explicit revocation immediately removes ciphertext indexes and fences jobs. Bounded cleanup removes stale ciphertext independently; delayed cleanup never permits retrieval. Historical job/audit metadata and backups remain governed by unapproved retention policies, not an instant-erasure promise.
- Loopback embeddings endpoint uses existing private service key, request size/concurrency/token limits and authenticated responses. Backend caps response bytes, dimensions and finite vector values, with fixed model revision and timeout. No arbitrary URL/SQL/model parameters from users. Model downloads are explicit, pinned, trustworthy artifacts; runtime remains offline.
- Untrusted document text is preserved as inert data. Context carries an explicit evidence-only boundary; no commands/URLs/actions are executed and no LLM is called. Future generation needs its own safeguards and authorization.

## Evidence and limits

[Security fixture results](../testing/results/phase66-security.json) use isolated PostgreSQL source-state fixtures, actual encryption/embeddings and generated extraction objects for worker failure tests. They are not antivirus or document accuracy evidence. Separate [browser journey](../testing/results/phase66-journey.json) performs actual uploads, ClamAV, OCR, review and indexing. [Test matrix](../testing/PHASE66_TEST_MATRIX.md) separates scopes.

Host ACL/OS isolation, shared storage, production DB operator access, key custody, backup encryption/off-host restore, retention/legal approval, representative load and private model threat review remain open. In-process vectors necessarily exist decrypted during authorized computation. Bounded encrypted fallback is not 10,000-user capacity or secure ANN proof. Equivalent production protection has not been established; keep real indexing off. Existing external-generation approval ledgers remain unchanged and paid/external generation disabled.
