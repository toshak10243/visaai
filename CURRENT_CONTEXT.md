# Current recovery checkpoint

## Phase6.6.1 — 22 December 2026

Current scope from48a12f4: [functional evaluation](docs/planning/PHASE661_ACCEPTANCE.md). Frozen120documents/15families/8sharedlayouts (90heldout) and150multilingual queries/20positiveintents. Changes: text-search group navigation, request-local tokenization, authorized exact routing before embeddings, sanitized optional-worker503 and unestablished passage-support metadata. No OCR parser/ranking threshold tuning on heldout. No real owner documents accessed/indexed or paid generation. Final evidence/live state/next actions are in the acceptance checkpoint. Phase7/8 and all previous production gates remain open.

## Phase 6.6 current authority — 22 December 2026

The memory delivery below is historical. Current owner-authorized work is **Phase 6.6 Universal Document Intelligence/Hybrid OCR and retrieval-only infrastructure** from e20e390. Read [acceptance](docs/planning/PHASE66_ACCEPTANCE.md), [retrieval architecture](docs/architecture/RAG_ARCHITECTURE.md), [security](docs/security/KNOWLEDGE_INDEX_SECURITY.md) and [setup](docs/operations/RAG_LOCAL_SETUP.md). Additive canonical/Word extraction, complete text search, pinned offline embeddings, encrypted scoped jobs/retrieval and inert future context contracts are delivered within recorded synthetic/local scope. Ordinary real/private indexing remains disabled; pgvector is unavailable. No new paid calls, external real-document transfer, automatic imports or Phase 7/8 work.

Next: owner review at http://localhost:3000/documents with original evidence and explicit corrections/confirmation. Preserve all [pending work](PENDING_TASKS.md). Final runtime/default flags are recorded in the acceptance final checkpoint; do not infer current health from old chat. Main-stack commands below remain; optional embedding worker uses `python scripts/knowledge-local.py start`, `status`, `stop` on authenticated loopback8003, independently of OCR. Final commit is discoverable through `git log -1`. No private-index/accuracy/production approval is implied.

## Previous memory delivery checkpoint

Updated 22 December 2026. Source baseline **`404d312`** (Git date 18 December). Current task: permanent repository memory, source-verified documentation, sanitized complete Markdown ZIP and GitHub delivery. **No Phase 7 authorization.**

Latest functional delivery: Phase 6.5 stabilization after stakeholder workflow `9377bf6`. Fixed session response races, OCR reconciliation layout, protected failed-scan retry, support overlap, accessibility semantics, synthetic SMTP safety and all-service HTTP readiness. See [acceptance](docs/planning/PHASE65_STABILIZATION_ACCEPTANCE.md).

The owner confirmed recovered context and requested this persistence system. No behavior, data, credentials, provider settings or usage ledgers change in this documentation session. Next: await owner review/action selection using [pending work](PENDING_TASKS.md) and [owner checklist](docs/testing/OWNER_ACCEPTANCE_CHECKLIST.md). No automatic new catalogue development cycle or Phase 7.

Latest recorded evidence at `404d312`: 43 backend suites/441 tests, 180 Python tests plus four subtests, 496 viewport checks/62 role-route pairs, 25 scoped axe audits clear, nine same-student journey checkpoints. These are delivered historical results, **not rerun today**. Read [status](DEVELOPMENT_STATUS.md) for limits.

## Local operation

The app was left running at the previous functional delivery; current live health has **not** been rechecked in this documentation session. Check before promising localhost availability. From repository root:

```powershell
python scripts/acceptance-local.py status
python scripts/acceptance-local.py start
python scripts/acceptance-local.py restart
python scripts/acceptance-local.py stop
```

Choose the needed action; do not blindly interrupt an owner's session. Native stack: frontend 3000, backend 4000, Rapid/native 8000, isolated Paddle 8001, Hindi 8002, PostgreSQL and ClamAV; Redis connectivity is separate from durable PostgreSQL queues. Project shutdown leaves shared Windows PostgreSQL/Redis services running. Build before acceptance services, not during browser flows.

Scanner update/start/status: [ClamAV operations](docs/security/CLAMAV_LOCAL_SETUP.md). Acceptance mode removes provider keys/disables generation and forbids unscanned bypass. Local execution requires no Docker.

Owner URLs: http://localhost:3000/dashboard, http://localhost:3000/documents, http://localhost:3000/universities, http://localhost:3000/visa-preparation, http://localhost:3000/support and http://localhost:3000/settings/security. Use existing authorized accounts; never print/reset credentials.

Google owner linking/login, new reminder inbox tests, real-document/visual acceptance, catalogue/immigration research, credential rotation, legal and production/staging gates remain open. Historical synthetic external-AI approvals do not authorize more calls. Read AGENTS.md before new work.
