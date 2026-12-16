# Phase 5 — university discovery and recommendation acceptance

## Owner-directed development closure — 16 December 2026

**Functional development implemented — catalogue expansion and final acceptance deferred.** Owner closed this development workstream from `79a5cb5`, preserving the current 22 sourced institutions / 52 programmes. Remaining catalogue data is an ongoing [research and acceptance backlog](../catalogue/RESEARCH_BACKLOG.md), not a new catalogue development cycle. This supersedes the earlier development-continuation status below, without granting full acceptance or production readiness. Deferred Phase 4 and all previous production gates stay open. Paid generation stays disabled. Phase 6 requires the owner's next detailed master prompt. See [roadmap](ROADMAP.md).

Date: 16 December 2026. Baseline: `86feb28`. **Local functional delivery; owner acceptance pending. Not production-ready. Phase 6 is not authorized.**

Authority: the owner's detailed Phase 5 university recommendation prompt explicitly supersedes the earlier Phase 5 hold. Phase 4 functionality/history are preserved; its final real-document, independent accuracy, Hindi, performance and operational acceptance is deferred, not passed. This work does not reopen an unrelated OCR development cycle or approve external generation.

## Delivered workflow and architecture

`/universities` now provides a working catalogue, persisted preferences, deterministic recommendation generation, requirement explanations, private shortlist/notes/priority, comparison of two to four saved programmes, detail pages and historical recommendation runs. Existing shortlisting records/API remain intact; the prior UI is available at `/universities/legacy`. Programme detail route: `/universities/:programmeId`.

The module reuses Next.js/React/TypeScript, Instrument Sans, the navy/gold light workspace, NestJS authentication/RS256 sessions and PostgreSQL. It introduces no paid embedding dependency, new microservice or replacement database. It does not submit applications, send student details to institutions, change plans/payment entitlements or claim university partnerships. Existing shortlisting access policy is preserved; no new billing gate is invented.

Student evidence is read from the existing bounded portfolio education, language and experience records. Saved profile inputs are labelled self-reported, not independently verified. OCR data can enter this portfolio only through the existing **explicit confirmed-result reconciliation** workflow. The recommender never decrypts or reads unconfirmed OCR candidates or automatically writes profile fields. Students are told to confirm/reconcile OCR corrections before regenerating. A separate direct OCR-to-recommendation ingestion path was deliberately not added.

The service reuses destination, study/career and financial preferences already in the portfolio where available; the user reviews the prefilled budget period before saving. Missing/undecided fields remain valid and lead to useful incomplete-data guidance. Work duration is non-overlapping completed calendar-month coverage from self-reported full-time dates, excluding partial/current months; it is not verified employment or a full-time-equivalent certification. Unsupported alternative work/qualification policies remain manual.

### Database

Additive/idempotent migration: `backend/scripts/migrations/20261216-discovery.sql`, applied to the local development database. Eight new tables:

- Universities, campuses and programmes, with foreign keys and unique stable slugs/campus identities.
- Immutable catalogue revision snapshots.
- Student-owned revision-checked preferences.
- Student-owned recommendation runs with catalogue snapshots, scoring configuration, profile/preference revision and a fingerprint.
- Student-owned shortlists with a unique owner/programme constraint.
- Versioned ranking configuration.

University/campus identity is normalized; bounded nested requirements, English alternatives, source evidence, fees, intakes and scholarships live in the versioned programme JSON envelope. This preserves a coherent reviewed programme revision without creating an unmeasured relational optimization project. A generated PostgreSQL full-text vector/GIN index and state/level/subject index support bounded discovery. Existing tables, documents, credentials and encryption keys are not migrated or reset.

The explicit loopback-only operator installer `backend/scripts/discovery-local.cjs --catalogue` installs only absent repository-reviewed public records. It uses a null audit actor for a database-operator action, never a forged admin session. No real account was promoted. Ordinary catalogue writes require an authenticated administrator. Production rollout/migration review remains open; no destructive automatic rollback is provided after new business records exist.

## Requirements, scoring and explanations

Requirement outcomes: `met`, `unmet`, `missing`, `unavailable`, `manual`. Missing university requirements never become satisfied. Exact qualification/subject labels and compatible grading scales are required; a high grade from an unrelated qualification cannot satisfy a bachelor's-grade check. Country/university equivalency, complex conditions and unsupported grade systems require manual source-backed review. No Indian-percentage-to-foreign-GPA conversion is inferred.

Accepted English alternatives support overall/section minima and sourced validity intervals. No test-score conversions or nationality/medium-of-instruction waivers are assumed. Unmodelled tests and waiver/conditional policies remain manual rather than definite rejection. The best evaluable accepted alternative is used; incomplete potentially viable alternatives do not silently become an established hard failure.

Initial proposed weights:

| Component | Weight |
| --- | ---: |
| Academic / prerequisite alignment | 30 |
| Subject / career relevance | 25 |
| Tuition budget suitability | 20 |
| English requirements | 10 |
| Destination preference | 10 |
| Intake / duration preference | 5 |

Administrators can change integer weights summing to 100. Updates are audited/versioned and new run fingerprints change. Historical runs retain their own methodology. Scores are shown only with at least 60 weighted points evaluable; unknown components receive zero rather than full points or an inflated rescaled score. This threshold and the weights are transparent **product defaults, not calibrated admission predictions**.

Mandatory status, preference alignment, requirement-data completeness and source freshness are separate. Strong Match requires all modelled mandatory checks satisfied, complete coverage/freshness/availability and sufficient alignment; known budget overrun cannot produce Strong Match. Potential Match covers relevance with information/verification gaps. Ambitious Option shows documented requirement gaps. Closed modelled intakes are Not Currently Matched. A high preference score never changes an unmet requirement to met. The categories do not guarantee admission or a visa.

Budget comparisons require a supported international tuition amount, matching original currency and matching annual/programme period. Missing prices are not zero. No exchange-rate feed is configured; incompatible currencies stay unknown. Modelled tuition/living/mandatory-fee totals are labelled partial and exclude unmodelled costs/application fees; they never establish full affordability or visa financial eligibility. Credit fees are not multiplied into invented annual totals. Financial/visa assessment remains Phase 6.

Search uses PostgreSQL full-text matching plus a reusable subject/synonym taxonomy, without treating related course names as equal admission requirements. Catalogue APIs support destination, institution, level, subject/search, city, institution type, accepted English test, scholarship presence, intake, duration, currency/fee-basis budget and stable bounded pagination/sorting. Browser filters are retained during navigation. Recommendations evaluate at most 200 filtered candidates with a visible truncation warning; only 12 cards are rendered per page.

Student explanations are generated from deterministic checks, with missing/unmet requirements, source references, budget limitations and next actions. There is no external AI generation in Phase 5. All historical Gemini approvals, charges and uncertain reservations remain untouched; application acceptance mode still strips provider keys and disables dispatch.

## Catalogue coverage and source operations

**Actual local published coverage: 5 institutions / 5 programmes**:

| Destination | Institutions | Programmes |
| --- | ---: | ---: |
| Canada | 1 | 1 |
| Ireland | 1 | 1 |
| UAE — Dubai | 1 | 1 |
| Australia | 1 | 1 |
| United Kingdom | 1 | 1 |

These are real officially sourced programme records, **not five fully modelled admissions policies**. All five keep `requirementsComplete:false`. Missing international equivalencies, fees, English details and future availability are explicit. There is no fabricated coverage, ranking, scholarship, placement statistic or admission probability. The longer-term 20/10/10/20/30 institution coverage objective is **not achieved**.

Source list, verification date and operational workflow: [catalogue documentation](../catalogue/README.md), [reviewed initial records](../catalogue/initial-official-programmes.json). Review date: 16 December 2026. An actual inconsistent English requirement on the UOW Dubai page is recorded as a manual source conflict. Unsupported per-subject fees are not presented as annual tuition. UNSW university-equivalent averages are not directly compared to overseas percentages. Unclear future fee schedules are left absent.

Admin UI supports structured JSON editing, current-revision loading, validation/duplicate preview, draft import, source-confirmed publication, archive/reverification through edited drafts, revision history API and scoring configuration. Source metadata is dated. Shared university/campus changes withdraw affected published programme records into draft for re-review; saved references/history survive. No uncontrolled scraping, remote URL fetching, CAPTCHA bypass or silent source refresh occurs. CSV-specific interpretation, automated refresh and a wider maintained verified dataset are not delivered; use the lossless reviewed JSON workflow.

## APIs

All routes use the existing `/api/v1` prefix, JWT guard, active-account checks and private/no-store responses.

| API | Purpose |
| --- | --- |
| `GET /discovery/catalogue` | Bounded discovery/filtering and actual coverage |
| `GET /discovery/programmes/:id` | Programme detail; unpublished hidden from students |
| `GET, PUT /discovery/preferences` | Owner preferences, optimistic revision check |
| `POST /discovery/recommendations` | Bounded, throttled deterministic generation/deduplication |
| `GET /discovery/recommendations` | Last 20 owner runs |
| `GET /discovery/recommendations/:id` | Owner-isolated historical evidence |
| `GET, POST /discovery/saved` | Owner shortlist, notes and priority; at most 50 |
| `DELETE /discovery/saved/:programmeId` | Owner removal only |
| `POST /discovery/compare` | Two to four owner-saved programme comparisons |
| `GET /discovery/management` | Administrator draft/published/archive catalogue |
| `GET /discovery/management/:id/edit` | Lossless current-revision edit template |
| `POST /discovery/management/preview, /import` | Validated, bounded draft workflow |
| `POST /discovery/management/:id/state` | Revision-checked publish/archive |
| `GET /discovery/management/:id/revisions` | Bounded catalogue revision history |
| `GET /discovery/management/configuration` | Administrator active weights |
| `PUT /discovery/management/weights` | Audited scoring changes |

Ownership derives from the authenticated session, never an input user ID. Consultant accounts cannot use student-private history/notes or admin operations. Advisory locks serialize same-owner saves/generation and catalogue edits; duplicate saves preserve existing notes. Fingerprints include actual evidence, programme/config revisions and date, invalidating reuse after meaningful changes. Historical records are explicitly labelled historical; regenerate for current state. External links are validated HTTPS and opened with noopener/noreferrer. Text is React-escaped; no HTML import rendering or remote ingestion fetch is used.

## Verification evidence

All tests use disposable synthetic identities/catalogue data. Synthetic catalogue rows are removed and test accounts disabled afterward. No owner documents, private OCR fields or screenshots are committed.

- Backend production build and lint passed. Full regression: **34 suites / 320 tests passed**, including existing authentication, onboarding, vault, OCR and eligibility suites. Final discovery-focused rerun: **40 tests passed**.
- Frontend production build/TypeScript and lint passed. Existing branding/shell retained; synthetic desktop screenshot visually inspected privately.
- Live PostgreSQL/API: **59 checks passed**, including catalogue publication/revisions, incomplete/complete evidence, same-owner concurrent generation, profile invalidation, source validation, filters, shortlist/compare isolation, admin restrictions and archive/history preservation. [Aggregate HTTP evidence](../testing/results/phase5-http.json).
- Synthetic student browser: **20 checks passed** at desktop/tablet/mobile viewports, keyboard focus, incomplete-profile recommendations, saving/notes/comparison/detail links/history/preference updates. Scoped discovery accessibility: **0 violations / 0 incomplete** in the tested desktop state. This is not a full application/manual/physical-device accessibility certification. [Browser evidence](../testing/results/phase5-browser.json).
- Synthetic administrator browser: current-source editing, duplicate preview and active-weight reading verified without changing real published data. See [admin browser evidence](../testing/results/phase5-admin-browser.json). Backend API tests separately verify draft/publication/archive writes and role checks.
- Existing Python regression: full pytest run had **177 passed + 4 subtests**, with three mocked-provider tests blocked by the acceptance-mode environment guard. Those **three passed** when rerun only with their isolated MockTransport test environment. No live provider was called and running services remained acceptance-disabled. An existing Pydantic deprecation warning remains. An additional unittest discovery ran 23 tests, not the entire pytest suite; it is not misreported as full OCR coverage.
- Local service health: frontend/backend, native RapidOCR, isolated Paddle English/Hindi, PostgreSQL and live ClamAV healthy. External generation disabled. Real Google login/owner linking is still pending.

Initial test corrections are not hidden: a synthetic integration test exposed DELETE response-mapping semantics returning an incorrect success response for a missing foreign saved item; the query now selects the actual deleted rows, and owner isolation/status is verified. A browser harness initially waited for a staff-only title on the student dashboard; its readiness selector was corrected. The admin populated-JSON editor required explicit accessible labels; those were added and retested. No authentication guard, origin policy, malware gate or rate limit was weakened.

### Local measurements

The final tiny synthetic API/DB run measured 51 discovery requests: p50 **10.61 ms**, p95 **33.91 ms**. A local full-text query measured **3.295 ms planning / 0.062 ms execution**. Sampled backend peak RSS **178.41 MiB**, CPU **1.4219 s** across **3.529 s**, 35 samples on 8 logical CPUs. Ordinary background polling is included. These are measurements on a five-programme development catalogue, not representative large-cardinality plans, throughput/capacity, distributed cache/lock performance or proof of 10,000 concurrent users. Harness: `scripts/benchmark-discovery-local.py`.

Example synthetic output: a same-scale completed bachelor's record plus accepted English result and compatible tuition/intake preferences produces Strong Match / 100 alignment; lowering its printed-scale grade produces an explicit unmet grade check and Ambitious Option. Removing academic/English data produces Potential Match with missing checks and a withheld score where insufficient weight is evaluable. These examples demonstrate software behaviour only; they are not claims about actual student admission or the initial real programmes.

## Remaining acceptance and owner actions

1. Review `/universities` using the existing student account: preferences → generate → sources/reasons → save two programmes → comparison → edit preferences/regenerate. Data gaps and missing scores in the initial real catalogue are expected and deliberate.
2. Review/expand official programme coverage and fully model applicable international equivalencies, fees, English alternatives, deadlines, prerequisites and scholarships. A broader maintained catalogue is a material remaining data-operations requirement, not completed merely because an import screen exists.
3. An active real administrator has not been provisioned by this work. Use the existing authorized account-management/invitation policy to assign a catalogue operator when desired; no student was silently promoted. Formal catalogue operating/reverification ownership is pending.
4. Review complex programme-specific equivalency, waiver and conditional admission policies with qualified staff. Such conditions remain manual until explicitly modelled/tested. No exchange-rate provider is connected; original-currency limitations remain visible.
5. Complete owner/manual/physical-device acceptance. Automated synthetic browser subsets do not close the original broader browser, cross-tab/rapid-reload or OAuth gates.

All eight prior acceptance gates remain open: full browser/device/keyboard verification, interactive Google OAuth, exposed credential/key rotation, representative database plans, production infrastructure/distributed limiting/proxy/pool sizing, shared storage/multi-replica validation, realistic staged load up to 10,000 users, and client/legal-approved policies. Phase 3 scanner automation/monitoring, host ACL/isolation/streaming, retention, backup/PITR/off-host recovery and other production operational gates remain open.

Phase 4 deferred work remains explicit: additional authorized academic/scanned resume/passport/financial samples, independent held-out real-document accuracy, difficult tables/layouts, representative Hindi/mobile-camera calibration, actual workload/resource benchmarks and official issuer integrations. Existing encrypted data, live scanning and uncertainty history are preserved; no universal OCR accuracy/authenticity acceptance is claimed.

No resources purchased, public deployment, billing upgrade, paid generation or Phase 6 implementation occurred. The delivery commit is reported after verified push; this document is not owner acceptance or production approval.

## Local commands

From repository root:

```powershell
python scripts/acceptance-local.py start
python scripts/acceptance-local.py status
node --env-file=.env scripts/check-discovery.cjs
node --env-file=.env scripts/check-discovery-browser.cjs
$env:BROWSER_DISCOVERY_ADMIN='true'; node --env-file=.env scripts/check-discovery-browser.cjs
Remove-Item Env:BROWSER_DISCOVERY_ADMIN
python scripts/benchmark-discovery-local.py
python scripts/acceptance-local.py stop
```

The existing native scanner startup/update requirements and protected local package access still apply; see [owner operations](../operations/OCR_OWNER_ACCEPTANCE.md). Do not run synthetic mutation harnesses against production.
