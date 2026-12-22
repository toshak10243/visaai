# Local retrieval foundation — Phase 6.6

## Phase 6.6.3 checkpoint

[Current acceptance](../planning/PHASE663_ACCEPTANCE.md) supersedes older local-port/status notes below. Current local app3001; port3000 belongs to another repository. Exact-route contracts, separate conflict candidates and direct/derived provenance are implemented; deterministic support is not general entailment. Candidate97%Recall@1 differs from accepted80%positive recall in the new synthetic set. Real/synthetic indexing and external generation remain off outside separately approved tests. Larger reranker/NLI preflight is metadata only. No Phase7/8 or production/accuracy approval. Preserve all current authorization, scan, encryption, consent and history controls.


## Phase 6.6.2 checkpoint — 22 December 2026

Read [current acceptance](../planning/PHASE662_ACCEPTANCE.md) for scoped results and unresolved defects. Current DigiAbroad URL is http://localhost:3001/documents because3000 belongs to another repository. Use `python scripts/acceptance-local.py status --frontend-port 3001`. Keep real indexing and external generation disabled; no new owner-document authorization or real sample was exercised. All prior gates remain open.

Separate support outcomes are unverified heuristics, not entailment or factual confidence. New retrieval heldout rejects53/75negatives but accepts22unsupported queries; positives75/75, while old development rejects30/120valid queries. New OCR fields618/624 coexist with264/324ordered table cells and107/120classification. Future consumers require explicit confirmed facts and manual support checks; no Phase7/8 or final accuracy/production approval. Observed timings do not establish controlled per-stage speedups, peak RAM reductions or capacity. Historical reports below stay unchanged.

22 December 2026. Retrieval-only; no chatbot, generation, SOP/LOR production, interview session, microphone/camera/scoring or new database. [Security boundary](../security/KNOWLEDGE_INDEX_SECURITY.md) and [local setup](../operations/RAG_LOCAL_SETUP.md) are required reading.

## Data path

Current confirmed clean extraction -> explicit separate indexing authorization -> PostgreSQL durable job -> reviewed structure-aware chunks -> pinned offline ONNX embeddings -> encrypted chunks **and vectors** in PostgreSQL bytea -> authorized bounded in-memory keyword/cosine/RRF -> source-cited inert evidence context.

Normal upload/OCR/review never waits for indexing or repeats OCR when embeddings fail. KnowledgeService is separately gated. Metadata binds owner, document/version/result, review revision, consent generation and exact embedding model version. Publication repeats these checks under shared source/consent locks and a fenced job claim. Failed jobs retry with bounded attempts/delay; expired leases can recover. Revocation cancels active claims and erases index payloads; current-version gates deny stale/deleted content immediately even before bounded cleanup. No cross-owner scan followed by post-filtering.

## Model and storage decision

Selected local model: `intfloat/multilingual-e5-small`, revision `614241f622f53c4eeff9890bdc4f31cfecc418b3`, 384 dimensions, MIT model-card license. Model/tokenizer SHA256 pins are in `ai-service/app/knowledge/models.json`. ONNX CPU, two intra-op threads, one request at a time, batches of at most eight, tokenizer limit checked, no runtime download/remote Python code. Query/passage prefixes and masked mean pooling/normalization follow the [publisher model card](https://huggingface.co/intfloat/multilingual-e5-small). Optional `tokenizers==0.22.2` is isolated from the native OCR dependencies.

Compared with the smaller quantized [multilingual MiniLM](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2), E5 improved top-ranked retrieval on the labelled synthetic development corpus at higher memory cost. This is a provisional local engineering choice, not independent production superiority. [Measured comparison](../testing/RAG_RETRIEVAL_BENCHMARK.md).

Local PostgreSQL 18.6 reports pgvector unavailable. No privileged extension install was attempted. [pgvector's official installation guidance](https://github.com/pgvector/pgvector) requires an appropriate supported build/install; approval and native Windows compatibility remain separate. The implemented protected store is a bounded encrypted payload adapter, **not** a PostgreSQL vector/ANN or private full-text index. Encryption would prevent ordinary DB-side vector operators; do not add plaintext vectors/tsvector to solve that without security approval. No second permanent database.

## Retrieval and domain contracts

- Exact academic/identity/financial field evidence: `GET /documents/:id/knowledge/exact/:result/:key`; existing authorized confirmed extraction, no embedding or indexing requirement. Final current-version/review/clean-source/assignment checks occur before return. Financial gaps/checklist decisions still belong to visa/checklist services.
- Scoped passage retrieval: `POST /documents/:id/knowledge/retrieve` with query (1–300 chars), mode keyword/vector/hybrid and purpose future-sop/future-interview. Up to five results; owner/document filter applied before decryption. Similarity/RRF scores are relevance, not calibrated confidence or truth.
- Multi-document context: `POST /knowledge/context`, one to three distinct UUIDs, same query/mode/purpose. Query embedding reused once. Each source is authorized initially, while reading and finally; version/result/review/consent generation changes invalidate assembly. Bounded final evidence, no shared persistent cache.
- Public university source: `GET /knowledge/sources/university/:id` reads only current published catalogue facts, revision and source dates; stale/future-dated observations return source-review-required. No private content is mixed into this domain.
- Immigration source: `GET /knowledge/sources/immigration/:id` reads only published versioned rule bundles within recorded observation/review/effective dates. Incomplete scope remains explicit; no new rule/evidence-admissibility assertion.
- `POST /documents/:id/knowledge/route` supplies a deterministic route hint to existing structured services; it neither performs those decisions nor uses an LLM router. Public domain source adapters retrieve by explicit published ID; global semantic public-catalogue indexing is not claimed.

Future Phase 7/8 consumers receive `evidence-context-v1`: purpose, generationPerformed=false, immutable source IDs, review revision/status, retrieval method/relevance, source page/logical section, original evidence, corrected/confirmed-machine provenance and untrusted-data boundary. They must separately authorize generation and their workflow. Document instructions cannot grant permissions, issue backend actions or override system instructions. No URLs are fetched from retrieved passages.

Chunk limits: at most 160 per document, short labelled text parts preserve employer/role/date context and avoid splitting technical terms at internal dots. Exact tables/numbers stay structured. Sources may be record/section-level, not invented precise spans. Unresolved source/candidate discrepancies remain review work. Large documents that exceed limits fail indexing explicitly while OCR/review stays usable.
