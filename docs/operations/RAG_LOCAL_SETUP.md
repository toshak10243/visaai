# Native local retrieval setup

## Phase 6.6.3 checkpoint

[Current acceptance](../planning/PHASE663_ACCEPTANCE.md) supersedes older local-port/status notes below. Current local app3001; port3000 belongs to another repository. Exact-route contracts, separate conflict candidates and direct/derived provenance are implemented; deterministic support is not general entailment. Candidate97%Recall@1 differs from accepted80%positive recall in the new synthetic set. Real/synthetic indexing and external generation remain off outside separately approved tests. Larger reranker/NLI preflight is metadata only. No Phase7/8 or production/accuracy approval. Preserve all current authorization, scan, encryption, consent and history controls.


From repository root, no Docker, no privileged pgvector install and no paid provider. Preserve configured keys; never print credentials. Read [security policy](../security/KNOWLEDGE_INDEX_SECURITY.md).

```powershell
python -m pip install --no-deps --target .local-tools/rag-packages -r ai-service/requirements-knowledge.txt
python scripts/knowledge-models.py download
python scripts/knowledge-models.py verify
node --env-file=.env backend/scripts/migrate-knowledge.cjs
```

Downloads only pinned official Hugging Face artifacts, about 616MB total for the two evaluated models/tokenizers; original OCR dependencies/models are not replaced. The optional runtime reuses existing compatible ONNX/NumPy and adds only isolated tokenizers. The migration is additive/local-only, reports PostgreSQL/vector availability and does not install extensions or rewrite student data.

Build backend/frontend before starting acceptance. Main stack:

```powershell
python scripts/acceptance-local.py start
python scripts/acceptance-local.py status
python scripts/knowledge-local.py start
python scripts/knowledge-local.py status
```

Embedding health is loopback port 8003 `/health`, with the existing private OCR service header; no public unauthenticated vector API. First embedding initializes the model lazily. Stop/restart only the project-owned worker:

```powershell
python scripts/knowledge-local.py stop
python scripts/knowledge-local.py start
```

Main stack restart/stop uses `python scripts/acceptance-local.py restart` / `stop`. Shared Windows PostgreSQL/Redis remain. ClamAV update/start/status: [scanner setup](../security/CLAMAV_LOCAL_SETUP.md). Never enable scanner bypass.

## Explicit synthetic workflow

Ordinary default is KNOWLEDGE_SYNTHETIC_ENABLED=false. For the authorized synthetic harness only, temporarily set the process flag, then restart the main stack. Do not enable it for owner documents; server also requires reserved verified specimen accounts.

```powershell
$env:KNOWLEDGE_SYNTHETIC_ENABLED='true'
python scripts/acceptance-local.py restart
$env:PHASE66_JOURNEY='true'
node --env-file=.env scripts/check-stabilization-journey.cjs
```

After tests remove the temporary process variables, restart main stack with defaults and leave services available for owner review. An explicit false value in .env overrides a temporary shell variable; do not silently edit provider credentials to make tests pass.

Local review: http://localhost:3000/documents -> upload supported file -> real clean scan -> Extract & Review -> complete text/search/structured corrections -> explicit confirmation. The ordinary owner sees private search disabled pending approval. Synthetic controls separately authorize/prepare/revoke related information; indexing is not required for any OCR step. There is no chatbot/SOP/interview UI.

Reproduce metrics with PYTHONPATH containing `ai-service/.packages`, `ai-service` and, for embeddings, `.local-tools/rag-packages`: run `ai-service/scripts/benchmark_phase66.py`, `benchmark_docx_structure.py` and `benchmark_knowledge.py`. Baseline wrappers accept `--baseline-root` pointing to an ignored Git snapshot of e20e390's ai-service; use the same unchanged fixtures/dependencies. Never overwrite historical phase results. Python native regression: `python -m pytest ai-service/tests -q`. Backend: build/lint/tests and `node --env-file=../.env scripts/smoke-knowledge.cjs` from backend. All fixture outputs are aggregate-only.

Owner acceptance: inspect complete long text on desktop/mobile and original evidence, validate corrected values remain separate, confirm no automatic profile import, verify private-index disabled messaging. Independent authorized document accuracy and infrastructure approval remain external gates. Phase 7/8 await explicit prompts.
> Phase 6.6.2 local checkpoint (22 December 2026): DigiAbroad currently uses **http://localhost:3001/documents** because another repository owns port3000. Use `python scripts/acceptance-local.py start --frontend-port 3001`, `status --frontend-port 3001`, `restart --frontend-port 3001`, or `stop --frontend-port 3001`. Do not terminate the unrelated app. The helper sets the matching local auth origin without relaxing origin checks. Synthetic indexing must be explicitly supplied in the test process environment and is off for ordinary startup; never enable real private indexing through this workflow. See [current acceptance](../planning/PHASE662_ACCEPTANCE.md).
