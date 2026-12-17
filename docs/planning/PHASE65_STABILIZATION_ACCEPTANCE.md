# Phase 6.5 — functional stabilization and QA

17 December 2026. Baseline `9377bf6`. **Owner acceptance pending; no production readiness and no Phase 7 authorization.** Existing phases, brand assets, Plus Jakarta Sans/navy-blue/light design, records, encryption, versions, malware gate and prior approval ledgers are preserved.

## Baseline and delivered fixes

Source inventory records 46 page routes, 19 backend controller files, 43 backend spec files, 18 Python test files and 32 SQL migrations. Some routes represent preserved legacy or coming-soon functions; their shell checks do not implement future phases. See [route matrix](../testing/ROUTE_TEST_MATRIX.md) and [source inventory](../testing/results/stabilization-inventory.json). Existing acceptance reports, design documents and catalogue/visa backlogs remain historical authorities, not newly rerun evidence.

Two actual session races were reproduced with failing tests: an old failed refresh cleared a newer successful login, and a delayed stale-token response rotated the shared cookie unnecessarily. Generation-aware expiry and current-token retry fix them while retaining the one-retry bound, HttpOnly refresh cookie, memory-only access token and fixed remembered-session lifetime. No backend auth check, rate limit, state/PKCE or legal gate was weakened.

Populated OCR review exposed crowded reconciliation controls caused by an unstyled grid. Shared form layout and explicit labels/IDs correct it. A scan failure now has an explicit blocked-state explanation and protected retry action in the review page, rather than only a disabled extraction action. Retry still requires a real clean scan. The floating support button also avoids visible interactive controls after a manually observed dashboard collision. Avatar semantics and decorative arrow SVGs address the four previously incomplete axe scopes. Acceptance-mode outbox safety now excludes all reserved example.test mail from SMTP, including registration/recovery, and records expiration rather than fabricated delivery.

Native startup now waits boundedly for HTTP readiness of **all five** app/OCR ports. Merely creating a Python process or seeing Next/Nest listeners does not prove native OCR ready. A failed port still fails the readiness check; scanner/DB checks and generation restrictions remain mandatory. No Docker/service bypass or new framework was introduced.

Compatible locked dependency patches address observed semver and frontend cross-spawn/lint-tool advisories. Production audits and remaining development-only findings are recorded separately; no forced major upgrade/downgrade or audit suppression. Full details: [bug register](../testing/BUG_FIX_REGISTER.md), [security report](../testing/SECURITY_REGRESSION_REPORT.md), [dependency findings](../testing/results/stabilization-dependency-audit.json).

## Current verification evidence

| Area | Observed scope / result | Limits |
| --- | --- | --- |
| Backend | Complete regression 43 suites / 441 tests; focused session eight tests are included, not additive. Backend build/lint pass. | Final rerun passed after code and dependency changes; log retained privately. No claim all possible attacks covered. |
| Python | 180 tests and four subtests passed; one existing Pydantic class-config deprecation. | Not 184 unique test functions; no paid AI. |
| PostgreSQL | 55 auth/security + 28 profile + 43 vault checks passed in isolated schemas/storage. | Vault parser/scanner transport fixtures are not live AV proof. |
| Live scanner | 34 actual ClamAV/DB/filesystem/parser checks passed, safe generated fixtures/EICAR only. | Production restart/definition-monitoring SLA remains open. |
| Visa API | 49 checks passed across five destinations. | Rule coverage incomplete; professional admissibility/FX remain open. |
| Stakeholder API | 29 checks passed; request count varies with OCR polling. | Encrypted outbox/sink is not inbox delivery. |
| Catalogue maintenance | 15 isolated DB/offline transport checks passed. Existing 22 institutions/52 programmes preserved. | No new university research or external source fetching. |
| Frontend | Production build/TypeScript/lint and 74 form/navigation checks passed. | Build output alone is not visual acceptance. |
| Browser | 496 viewport checks across 62 route/role pairs at 360/390/430/768/1024/1280/1440/1920; 25 scoped axe audits: zero violations and zero incomplete checks. | Owner/manual accessibility and physical devices remain separate. |
| Same-student journey | Passed: nine cross-module checkpoints in one actual browser student journey, including controlled scan-failure recovery and logout/login restoration. | No page errors or unexpected server failures. See end-to-end report for exact scope. |
| Local OCR | 24 known development documents, 49/49 annotated field matches; 21 completed/3 partial. p50 98.05ms, p95 7468.51ms, max 10848.32ms. Peak sampled process RSS 803.38MiB, max case CPU 15.062s. | No independent real-world accuracy; unannotated table-cell accuracy and full dataset precision/recall not fabricated. |
| Local secondary engines | Actual isolated Paddle auth/stream/cancellation recovery and Hindi comparison checks passed on generated specimens. | One route check does not establish Hindi calibration or general model superiority. |
| Runtime | App ports 3000/4000/8000/8001/8002, PostgreSQL SELECT 1, Redis PONG and ClamAV PONG verified. | PostgreSQL owns OCR queue; no Redis queue rewrite. Startup rechecked after readiness fix. |
| Local recovery | Actual bounded logical DB/vault backup and isolated restore passed; counts/hashes/decryption/ledger matched; live DB not overwritten. Backup 20.794s; restore/verification 13.173s. | Private ACL-restricted ignored artifacts; no off-host disaster/PITR/production RTO claim. |

Tests repeated after fixes are not summed into product totals. Known initial failed runs and later passing reruns are distinguished. Sanitized current aggregate artifacts use stabilization names; previous historical evidence is not overwritten. Browser screenshots, credentials, document bytes, annotations, backups and reports remain private/ignored.

[Performance baseline](../testing/PERFORMANCE_BASELINE.md): 44 bounded actual API requests at concurrency three, p50 26.40ms / p95 101.54ms / max 333.43ms. Read plans are tiny owner/small catalogue evidence; separate 50,000-row synthetic OCR plans do not close representative production cardinality/locks/pool/load gates. No architecture rewrite was justified by this local sample.

## Owner actions and deferred gates

Use [owner checklist](../testing/OWNER_ACCEPTANCE_CHECKLIST.md). Every owner acceptance row remains pending until the owner supplies its actual result. Automated Google initiation verifies config/state/S256/cookies only; actual existing-password linking/login/cancellation requires owner consent. No new real inbox test or actual call/chat was performed. Approved support configuration remains WhatsApp +91 90241 54995, digiinksolutions2505@gmail.com, 24/7; response availability is not independently verified. Scheduled real reminder email stays off.

Preserved open work: independent authorized real/scanned/academic/financial/Hindi/mobile-camera OCR accuracy and performance; remaining 68 institutions/deeper programme/admission/tuition/English/intake/deadline/scholarship/living-cost research; complete immigration pathways/exemptions/dependants/professional source review; financial evidence acceptability/continuous holding/sponsor/loan checks; dated approved FX and immigration source monitoring; owner functional/visual and assistive-technology acceptance; physical-device/PWA installation; exposed credential rotation and controlled key migration; approved legal/operator/retention content; public production registration remains restricted; production domain/OAuth branding/TLS/proxy/pool/distributed limits; approved private shared/S3 and multi-replica operations; host/key custody/off-host backups/disaster recovery/large-file inventory/streaming; representative staged load up to 10,000 users. None is closed by local synthetic tests.

External Gemini/OpenAI generation remains disabled, previous usage/budget ledgers unchanged. No new submission/payment/loan/GIC transaction, country rule, university fact or future module was invented. No automatic extracted-value profile import. Phase 7 waits for the owner's next explicit master prompt after review.

## Reproduction and local review

From repository root: `python scripts/acceptance-local.py start|status|stop|restart` (choose one action). Native PostgreSQL/Redis shared Windows services remain running on stop; project-owned app/OCR/scanner processes are scoped by ownership checks. ClamAV details: `docs/security/CLAMAV_LOCAL_SETUP.md`. Browser/test scripts require the existing ignored local Playwright runtime and Chromium. Run builds before starting acceptance services, not while browser workflows are in flight.

Owner URLs: http://localhost:3000/dashboard, /documents, /support, /universities, /visa-preparation and /settings/security. Logs contain no intentional document payloads or credentials; screenshots/reports require private handling. Local verification does not approve public deployment.

## Final delivery checkpoint

The final stable-build browser inventory passed 496 viewport checks / 62 route-role pairs with no page/content overflow, uncaught page errors or unexpected server failures. Twenty-five scoped axe audits report zero violations and zero incomplete checks; the four prior incomplete scopes are resolved within this checked subset. The nine-checkpoint same-student journey completed successfully. Approved assets/manifest/font/metadata: 12 read-only HTTP checks passed. Additional support browser verification: 13 checks passed, covering control collision, keyboard focus, callbacks and private upload; 30-day remembered browser restart, email rendering and admin-rule checks remain separate scoped results, never added to the backend test count.

Dependency audit: backend production zero known findings, frontend all dependencies zero known findings after compatible patches. Backend development tooling retains 25 advisory entries (3 low, 20 moderate, 2 high), including exact-pinned MAU undici 6.20.1 and external-editor's tmp 0.0.33 plus Jest/ts-jest/minimatch chains. MAU pins undici exactly; compatible update cannot replace it. npm's suggested forced MAU/ts-jest downgrade is not a safe automatic remediation. These are explicit open tooling findings, not a zero-vulnerability/security-certification claim; no vulnerable runtime dependency was silently ignored. Follow-up must evaluate the optional deploy CLI/test-tool upgrade/removal separately with compatibility tests.

Current owner acceptance is pending. No Google/inbox/private-document/device/professional/production gate was accepted for the owner. The final Git delivery identifies the tested commit; local application remains available for review.
