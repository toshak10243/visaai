# Phase 6.6 verification matrix

22 December 2026. Never add overlapping suites/API/browser counts into a fake unique product total. Recorded aggregates under results/phase66-*; later final commands are reconciled in [acceptance](../planning/PHASE66_ACCEPTANCE.md).

| Scope | Actual method / result | Boundary |
| --- | --- | --- |
| Backend | Full build/lint + 44 suites / 449 tests | Includes eight new knowledge contract/routing tests, not additive to 449 |
| Python | 184 tests + four subtests, one existing Pydantic warning | Includes new DOCX/canonical/masking regressions; no universal accuracy |
| Frontend | Production build/TypeScript/lint + 74 form/navigation checks | Browser/owner acceptance remains separate |
| Auth/vault | 55 isolated PostgreSQL auth/security and 43 vault checks | Vault parser/scanner fixtures not live AV proof |
| Profile | 28 current isolated portfolio checks | Obsolete settings smoke failed 403 on legal guard; not counted as pass or bypassed |
| Live scanner | 34 live local ClamAV/DB/filesystem checks | Generated safe fixtures/EICAR, not production scanner SLA |
| Protected knowledge | 32 isolated PG checks with actual encryption/local embeddings | Generated source-state/extraction fixtures; source deletion/replacement/review/assignment/consent/active owner denial, duplicate jobs, failed model/retries/lease recovery and revoke-during-publication fencing |
| Actual synthetic journey | 14 checkpoints across onboarding, image/native/scanned extraction, corrections, reports, catalogue, visa, support and indexing | Real browser/API/DB/ClamAV/OCR/offline embeddings; not exclusively mocks. Uses reserved synthetic accounts and actual email challenge with private outbox/sink, no real SMTP |
| Review UI | Complete text search/local knowledge controls at 390/768/1440 widths | Scoped automated accessibility/manual synthetic screenshot observation, not all devices or screen readers |
| Retrieval | Two pinned models, 12 annotated sources/24 queries, actual compiled engine and per-language metrics | Development corpus, no independent real-data claim; no LLM |
| Recovery | Queue failures/expired lease/revoke fence and default-off source paths | Production multi-replica/resource limits/offsite recovery remain gates |

The latest full inventory/browser rerun and secondary-engine results are reported only once their actual artifacts exist. Owner Google OAuth/linking, new real inbox delivery, independent private OCR samples, source research, legal approval and production/shared storage/10k load remain open.

Final rerun: [496 viewport checks/62 route-role pairs](results/phase65-phase66-browser.json), eight widths, zero overflow/page/server errors; 25 scoped axe audits have zero violations and zero incomplete checks. The separate populated review journey also checked its WCAG2A/AA scope and desktop screenshot was visually inspected privately. [Paddle](results/phase66-paddle.json) and [Hindi](results/phase66-hindi.json) actual generated route checks passed. Final [runtime](results/phase66-runtime.json) records ordinary/synthetic indexing disabled, generation disabled and loopback services available. These do not close owner/manual or independent accuracy gates.

Core commands: backend `npm run build`, `npm run lint`, `npm run test -- --runInBand`; `node --env-file=../.env scripts/smoke-knowledge.cjs`; Python `python -m pytest ai-service/tests -q` with existing native PYTHONPATH; frontend `npm run build`, `npm run lint`, `npm run test:workspace`; root synthetic browser flag/command in [setup](../operations/RAG_LOCAL_SETUP.md).
