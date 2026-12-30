# Current recovery checkpoint

## Owner-approved local document search - 28 December 2026

The owner approved local indexing/search for their own account on this machine, superseding the earlier "real indexing OFF" statement for that account only. `KNOWLEDGE_LOCAL_OWNER_EMAILS` (untracked `backend/.env`) lists allowed accounts; per-document consent, confirmation, encryption and non-production/acceptance-mode gates remain. External generation stays OFF. Start the embedding worker with `python scripts/knowledge-local.py start`. Legal approval is still required before any hosted use. Also delivered: document screen UX, shared button/spacing styles, header-line location parsing.

## Phase 1-3 closure pass - 28 December 2026

Owner asked to close Phases 1-6.6 in order and to push tested changes. Phase 1: proxy-aware rate limiting (`TRUST_PROXY_HOPS`), auth test types and email text fixed; Google linking/login, reset email and legal approval await the owner. Phase 2: 28 isolated, 23 HTTP, 27 settings and 17 unit checks passed; manual walkthrough awaits the owner. Phase 3: 43 vault and 34 live ClamAV checks and the isolated restore drill passed; `scripts/backup-local.py` added (keys are not copied). Off-host backup, scheduling, monitoring and production storage remain open. Compose changes are untested.

## Local data reset - 28 December 2026

On explicit owner instruction, the local `visaai_db` was reduced to the single owner student account; 307 other accounts, their records and local private/upload files were permanently removed. The owner also set a new local password (never record it). This supersedes earlier instructions to preserve old demo records or the previous demo password. No admin or consultant account now exists. Catalogue and visa rules are retained with authorship moved to the owner; the Gemini usage ledger rows are retained likewise. A pre-deletion backup is outside the repository in the owner's user folder.

## Phase 6.6.5 current checkpoint - 25 December 2026

Owner-authorized continuation from `0973744a05a173ba7d0f55bea491e31107aeab04`; read [current acceptance](docs/planning/PHASE665_ACCEPTANCE.md), [failure audit](docs/testing/PHASE665_FAILURE_AUDIT.md) and [multilingual evaluation](docs/testing/MULTILINGUAL_RAG_FINAL_EVALUATION.md) before further OCR/RAG changes. Bounded local crop alternatives preserve primary machine history, including confidently inverted short numbers; no automatic numeric/space replacement. Native DOCX header/footer image coverage and notes handling improved. Existing encryption, clean-version/confirmation/assignment/consent, authentication, ClamAV and queues remain.

Fresh exposed OCR remains495/498 fields,1206/1206 cells,84/84 numeric associations,180/180 parent classes. All five inspected spacing/two numeric failures have correct upright alternatives in exposed diagnostics, not independent primary fixes. New authored12 layouts:heldout15/18 fields,30/39 cells; incomplete loan/fee extraction remains. Exposed support85/100 (English39/40,Hindi28/40,Hinglish18/20),100/100 negative rejection. All38 old Hindi rejects audited:26recover,12remain; three/five Hinglish recover. New300 authored surface variants/30scenarios:150gold inclusions/150negative rejections but10positive cases accept extra records; strict source sets140/150, candidateR@1=134/150. Never call this100%answer accuracy or independent human evaluation.

External generation and real/synthetic indexing remain OFF; historical provider ledgers unchanged. No real owner samples accessed, new model weights, pgvector, paid calls or Phase7/8. Prior blocked full synthetic-index journeys/grouped security-outage tests must not be retried/split/rerouted. All owner/legal/credential/OAuth/research/shared-storage/staging/load/production gates remain OPEN. Local unresolved quality is not externally blocked merely because incomplete. Frontend3001; port3000 is another repository. Recover/update permanent memory after meaningful work; final delivery SHA is in Git history, not a fabricated self-reference.

## Phase6.6.4 delivery checkpoint - 22 December 2026

Baseline fb27410. Read [acceptance](docs/planning/PHASE664_ACCEPTANCE.md), [all before failures](docs/testing/results/phase664-failure-audit-before.json), [all after outcomes](docs/testing/results/phase664-regression-summary.json). Original106scalar/113cells/22numeric/2classification/20query observations are fully reconciled; overlapping categories are not independent bugs. Final fresh180file run:495/498fields,1206/1206cells,84/84numeric associations,180/180classifications;103scalar/113cell/22numeric/2classification failures resolved. Three spacing errors remain. New authored heldout12records:34/36fields,112/114cells,30/32numericcells,12/12classification; six shared recipes, not independent human/adjudicated real accuracy.

Evidence-preserving delimiter association/native fragments/empty-cell alignment/bounded wrapped continuation delivered; valid complete delimiter order preserved after regression caught marks-range loss. RAG now abstains on unknown constraints in all scripts and both negation polarities; small reviewed linguistic normalization recovers6oldvalidrejections. Exposed positives56/100 (English39/40,Hindi2/40,Hinglish15/20), negatives100/100rejected. Thirty formerly accepted Hindi queries now abstain;14originalvalidrejections remain. Fresh claim-derived36cases:7/12positive support,24/24negative rejection,12/12candidateR@1. Exact trusted baseline support on same inputs had7false acceptances and9/12positive support. This safety/recall tradeoff remains OPEN, not hidden or accepted. Optional confirmed scoped relationship facts detect candidate-window conflicts; historical chunks compatible, not automatically enriched/indexed.

Four actual offline model components evaluated/hash verified; none adopted always-on. Full backend492tests and final51-test focused knowledge/provenance/routing checks (overlapping), build/lint pass. Python205tests+4subtests pass; walltime spans owner pause, not performance. Frontendbuild/type/lint,74workspacechecks and final496responsivechecks pass. Controlled5run processRSS peak790.71MiB; no capacity/speedup claim. No real samples accessed, paid/external generation, budget resets, automatic confirmation or private indexing. Keep previous blocked synthetic-index full journey/expanded security-outage groups unattempted; no splitting/rerouting. All research/legal/owner/OAuth/credential/storage/staging/load gates remain open; unresolved local quality is not externally blocked merely because incomplete.

Owner review: http://localhost:3001/documents . Final ordinary restart/browser/runtime checks passed;3001/4000/8000-8003/PG/Clamhealthy, loopbackonly, generation/provider keys/real and synthetic indexing OFF. Port3000untouched. Check live health with `python scripts/acceptance-local.py status --frontend-port 3001`. No Phase7/8 authorization. Final commit is in Git history; sanitized Markdown ZIP uses ignored `.local-tools/documentation-exports/`. Documentation/ZIP/commit delivery is completed only when reported with actual commit. Source model scripts and metrics under ai-service/scripts and docs/testing/results; model weights/research environment/private screenshots stay ignored.


## Phase 6.6.3 - 22 December 2026

Current owner-authorized targeted OCR/evidence work from `11b56d2`; read [acceptance](docs/planning/PHASE663_ACCEPTANCE.md) and [complete failure register](docs/testing/PHASE663_BUG_REGISTER.md). Old exposed6 scalar/60cell/1 genuine classification defects and22 unsupported retrieval relationships corrected; twelve IELTS parent-label mismatches are measurement distinctions. Fresh old OCR624/624 fields,324/324 cells. New independent first pass392/498 fields,1093/1206 cells,178/180 parent classifications; new RAG candidateRecall@1=97%, accepted80/100 positives,100/100 negative rejection. Remaining local accuracy work is not externally blocked or accepted. No universal/production/final accuracy claim.

Full final source backend483 tests; Python195+4subtests; frontend74workspace;496responsive browser checks. Full journey failed at camel-case support before fix; final full synthetic-index retest and expanded security/outage rerun remain open after automatic approval review returned only blocked-by-policy. Ordinary-mode restart succeeded; safe3001 application running with generation and real/synthetic indexing off (timestamped runtime evidence, verify live health). No real document accessed, new model weights, paid calls, ledgers reset, automatic confirmation or Phase7/8 start. Preserve all previous gates.

Approved current frontend: **http://localhost:3001/documents**; port3000 belongs to another repository. Helper defaults3001. Recover from root memory and linked current reports before work; preserve old evidence and record new failures, don't tune held-out results then call them independent. Current acceptance is the canonical detailed checkpoint; historical sections below remain history.


## Phase 6.6.2 — 22 December 2026

Current owner-authorized targeted OCR/retrieval correction from `85de2cf`; [acceptance](docs/planning/PHASE662_ACCEPTANCE.md), [defects](docs/testing/PHASE662_BUG_REGISTER.md), [document benchmark](docs/testing/FINAL_DOCUMENT_QUALITY_BENCHMARK.md), [retrieval benchmark](docs/testing/FINAL_RETRIEVAL_QUALITY_BENCHMARK.md). Demonstrated label/fragment/skew fixes and separate unverified support screening/search highlighting delivered. Exposed development fields328/344; new authored held-out618/624, tables264/324, classification107/120. New retrieval75/75 positives,53/75 negatives rejected;22 unsupported false acceptances remain. Do not call final accuracy acceptance complete. New20designs/120encodings and150translatedqueries are synthetic and now exposed; do not tune and relabel them independent.

Phase7/8 not started. Unsupervised retrieval-to-claim generation is blocked by remaining support defects; any future phase needs explicit owner approval and manual confirmed structured inputs. All previous OCR/owner/legal/research/credential/shared-storage/staging/production gates stay open. No real documents accessed/indexed, paid calls, ledger reset, model downloads or pgvector installation. External generation and real indexing remain disabled; synthetic test mode restored off before delivery. Permanent identity/design/security unchanged.

Port3000 belongs to another repository; preserve it. DigiAbroad review URL is **http://localhost:3001/documents**. Use `python scripts/acceptance-local.py status --frontend-port 3001` (start/restart/stop accept the same option). Optional offline worker uses `python scripts/knowledge-local.py status`. Check live health before promising availability. Final delivery SHA is in Git history, not a fabricated self-reference.

Final recorded checks:45backend suites/464tests;191Python+4subtests;74frontend workspace;496responsive/role-route;19actual journey checkpoints;37knowledge security;6outage;55auth/43vault/28profile. Builds/lints passed. Current frontend3001/4000/8000?8003/PostgreSQL/ClamAV healthy; synthetic indexing restored off and generation disabled. See current acceptance for scope, failures, raw artifacts and unresolved Hindi candidate provenance.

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

Next: review final timestamped runtime evidence and local owner workflow; keep final accuracy acceptance open. Backend510 full tests plus57 overlapping focused checks; Python214+4subtests; frontend build/type/lint/74workspace,496ordinary inventory and three populated mocked-document viewports passed within scope. PostgreSQL auth55/vault43/profile28 passed. Initial acceptance-flag mock-provider/auth failures were harness isolation issues; runtime restrictions preserved. UI fixture login-form/screenshot timeouts were recorded; authenticated API/cookie fixture and bounded screenshot later passed, not a full backend document journey. Cold/warm profiles under contention are not production capacity. See acceptance for final measurement/ZIP references.

Final 25 December verification: safe ordinary restart/health is recorded in `docs/testing/results/phase665-runtime.json`; 3001 review URL, all local services healthy, provider generation/indexing disabled. Final local component performance and overlapping regression counts are in `phase665-delivery-verification.json` and the canonical acceptance. Sanitized dated archive: `.local-tools/documentation-exports/DigiAbroad_Project_Documentation_2026-12-25.zip`. Source delivery SHA is discoverable from Git history after this checkpoint.

## Phase 6 visa screen simplification - 28 December 2026

Plain wording, field labels, per-step help and Back/Next on /visa-preparation. No engine, rule or data change. Frontend typecheck, lint (visa), 74 workspace checks, build and one desktop screenshot of step 1 passed; steps 2-8, mobile and the visa browser scripts (labels updated) were not run. Visa rule bundles remain incomplete; four Canada programme drafts remain unpublished.

Follow-up: steps 1-8 walked on desktop without saving (no page errors); raw section/evidence labels and empty results step fixed. Mobile view and an actual assessment run remain unchecked.

## Server setup and demo AI endpoints - 28 December 2026

Unregistered the unauthenticated sop/risk/chat/shortlist demo endpoints (files remain, unused; owner may delete). Document service no longer has public CORS, nginx route or production docs. Compose rewritten: only nginx published, no Mongo/Redis, document service on backend loopback, ClamAV, persistent private storage, DB_SSL=false only on the private network, baseline schema in backend/schema, added .dockerignore files (images previously could include .env/private files). Python 215+4 and backend 510 tests pass; baseline loads into an empty PostgreSQL 18 database (86 tables). Docker daemon was not running: compose and images are untested. Leftover local database digiabroad_schema_check (no user data) may be dropped by the owner.

Answer support: questions such as "Where did the candidate/I work as a developer?" no longer abstain (the words "as" and the pronoun I after a helper verb are ignored); unknown employer or role still abstains. Exposed replay unchanged: English 39/40, Hindi 28/40, Hinglish 18/20, negatives 100/100 rejected. Hindi/Hinglish misses were not tuned; Phase 6.6 quality acceptance stays open and needs real user questions or a measured translation step.

## Owner student process - 28 December 2026

The owner approved building their two-route student process in phases. Read docs/process/ (BUSINESS_PROCESS, PHASE_PLAN, ENGINEERING_GUIDE, PROGRESS) before related work. P1 delivered; P2 next. The GitHub repository is public: keep internal revenue splits out of it.

## Visual refresh and shorter sidebar - 30 December 2026

Owner gave their Rapid-Desk dashboard as the style reference. `frontend/src/app/refresh.css` (loaded after design-system.css) adds colourful dashboard cards, button colours and rounder cards; blue theme and Plus Jakarta Sans unchanged. Student sidebar is now collapsible groups; the three coming-soon pages left the menu. Checked: build, 84 workspace checks, desktop dashboard and My route, phone-width dashboard without overflow. Not checked: other screens one by one, staff sidebar, compact sidebar.

## Profile and onboarding separated - 30 December 2026

/profile is now a read-only summary (ProfileOverview) with per-section Edit links; /onboarding is only the 8-step form. Sidebar keeps "My profile" only. Type check, lint, 83 workspace checks and build pass; desktop view and 390px width checked locally.

## Student page cleanup - 30 December 2026

Partner help forms, checklist status badges (request form collapsed), notifications, eligibility empty state and offers/scholarships/writing empty states restyled. Type check, lint, 83 workspace checks and build pass; six changed pages viewed at desktop width. Financial, support, documents and visa pages are still dense.
