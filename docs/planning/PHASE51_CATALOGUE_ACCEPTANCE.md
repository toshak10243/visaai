# Phase 5.1 — catalogue expansion and recommendation hardening

16 December 2026. Work follows `c6ed02b`. This report separates programme-source coverage from verified admission-rule completeness. Phase 6 is not authorized. Deferred OCR acceptance and every previous production gate remain open. No production-readiness declaration.

## Actual coverage

| Destination | Institution target | Actual sourced institutions | Sourced programmes |
| --- | ---: | ---: | ---: |
| Canada | 20 | 3 | 8 |
| Ireland | 10 | 5 | 13 |
| UAE / Dubai | 10 | 6 | 17 |
| Australia | 20 | 5 | 7 |
| UK | 30 | 3 | 7 |
| Total | 90 | 22 | 52 |

The 90-institution target is **not achieved**; 68 institutions and deeper programme coverage remain research/curation work. These are not externally blocked merely because they have not been researched yet. Do not present Phase 5.1 as fully accepted. Five to ten programmes per institution is also not achieved consistently. No placeholder universities were inserted to inflate counts.

The initial five records are retained. The expansion adds 47 actual programme pages at 17 institutions. Undergraduate and postgraduate coverage includes computing/AI/data/cybersecurity, business/MBA/management/finance/accounting/marketing/supply chains, civil/mechanical/computer/management engineering, biology/biotechnology, public health/nursing and hospitality. Every published record has an official programme reference, source note and fixed review date. This verifies programme presence and the specifically recorded facts, not all admissions conditions.

Full rules remain incomplete for **52/52 programmes**. Complex equivalences, discipline prerequisites, alternative entry pathways, documentation and unverified English alternatives require consultant/source review. No record is automatically promoted to Strong match on incomplete coverage. Unknown Indian degree equivalence is not a raw percentage conversion.

There are 9 undergraduate and 43 postgraduate records across 21 subject labels. International tuition with an explicit currency/period/academic-year association is modelled for **12/52**, missing/unmodelled for **40/52**. At least one English threshold is modelled for **20/52** (not all accepted-test alternatives); dated intakes for **26/52**. No record is stale on the release date. All 52 local records are published with incomplete-data warnings; synthetic test records are removed after checks. Five Galway records retain tuition and the separate EUR 150 levy rather than confusing levy or total with tuition.

## Source evidence and data gaps

The public, per-fact source register is [initial records](../catalogue/initial-official-programmes.json) plus [expanded records](../catalogue/expanded-official-programmes.json); [CSV](../catalogue/expanded-official-programmes.csv) is lossless transport. All review dates are 2026-12-16, with 30-day freshness windows. Rebuilding the files never advances a review date.

Examples: [Waterloo graduate programmes](https://uwaterloo.ca/future-graduate-students/programs/programs-type), [UCD Biotechnology & Business](https://hub.ucd.ie/usis/!W_HU_MENU.P_PUBLISH?MAJR=X447&p_tag=COURSE), [Monash international Business](https://www.monash.edu/study/courses/find-a-course/business-b6005?international=true), [Bath 2027 courses](https://www.bath.ac.uk/courses/postgraduate-2027/taught-postgraduate-courses/), [Galway Biotechnology](https://www.universityofgalway.ie/courses/taught-postgraduate-courses/biotechnology.html), [DCU Computing](https://www.dcu.ie/courses/postgraduate/school-computing/msc-computing), [RIT Dubai degrees](https://www.rit.edu/dubai/undergraduate-degree-programs).

Important exclusions are deliberate:

- Bath course deposits are not tuition/application fees; unpublished course tuition stays absent.
- UCD non-EU prices without an explicit academic-year association in retrieved text are not machine budget inputs.
- Middlesex Dubai January/September fees differ; a single unconditional fee is not invented. Intake-specific tuition modelling remains open.
- Curtin Dubai and Sydney detailed dynamic content needs admin-assisted completion. Their genuine programme existence is not complete source coverage.
- Birmingham Dubai's visible UK/Ireland fee audience is not copied as a general international fee.
- Monash duration varies with entry pathway; a single shortest duration is not assumed. Nursing clinical/professional conditions require review.
- Scholarships, recurring start months without a specific year, absent deadlines, living costs and fees with ambiguous periods remain unmodelled unless explicitly sourced. No discounts or awards are promised.
- No automatic scraper, robots/terms circumvention, login bypass or third-party dataset was used. Public pages were reviewed; no student data was transmitted.

## Delivered technical changes

Admin JSON and CSV share validation, bounded batches, explicit revisions, draft import and reviewed publication. CSV preserves nested facts/source relationships. Transactional successful batch history stores digest/count/programme references; failed/stale batches roll back without a success entry. Duplicate slugs and same-campus/title/level identities are rejected, including alternate-slug attempts. Shared metadata cannot conflict within a batch. Import request recovery is documented in [catalogue maintenance](../catalogue/README.md).

Admin coverage metrics expose destination/state, institution/programme counts, subjects/levels, incomplete rules, missing international tuition/English/intakes, stale records, verification date range and recent successful batches. Source references remain accessible in programme detail/editor. Management is admin-only; no real user was promoted.

Recommendation order now prioritizes mandatory-check categories before preference scores. Engine version changed to `discovery-1.1.0`; prior snapshots are untouched. International fee filters reject domestic/unknown-audience fees on both API and client. Biology/biotechnology and hospitality taxonomy coverage was added. Unknowns, source age, grade/currency/period incompatibility, manual checks and existing confirmed-only profile reconciliation remain conservative.

Budget checks and fee filters also require a compatible explicitly labelled academic year when an intake is selected. Unsupported price-year labels and prices from another year remain unknown; no annual fee escalation is invented. Without a selected intake the published fee keeps its displayed year and is not a future price guarantee.

An academic span such as 2027/28 is not automatically extended to an intake starting in 2028: its terminal year alone does not establish that intake's price. The final conservative branch passed the focused 3 suites / 52 matching/import/release tests after the full regression run; backend and frontend builds/lint passed again.

The additive migration adds import history and country/campus lookup indexes. Existing table data and all account/OCR/security/payment features are preserved. Operator installation skips existing records; explicit source corrections are limited to untouched repository revision 1 with immutable history and operator audit, never fabricated admin identity.

## Verification

- Backend build/lint passed; complete regression **36 suites / 332 tests passed**. This includes CSV malformed/oversized/quoting/Unicode/nested round-trip, public-release validation, duplicate identities, conservative fee-year and existing matching tests.
- Real local PostgreSQL/API synthetic workflow: **74 checks passed**, with 66 discovery requests sampled. JSON/CSV preview and draft mutation, batch history/metrics, stale-revision conflict, transactional rollback, alternate-slug duplicate prevention, search/filter/pagination, ranking, private shortlist/notes, comparison, history, admin-only access and cross-user isolation were exercised. [Aggregate evidence](../testing/results/phase51-http.json).
- Final frontend build/TypeScript and lint passed. Student browser workflow **20 checks** across desktop/tablet/mobile passed; scoped axe reported zero violations / zero incomplete checks. Admin browser workflow **11 checks** passed, including the new metrics, keyboard-focusable scroll region and mobile page containment; scoped metrics axe reported zero violations but **one incomplete automated check requiring manual follow-up**. This is not a blanket accessibility certification. [Student evidence](../testing/results/phase51-browser.json), [admin evidence](../testing/results/phase51-admin-browser.json).
- Synthetic-only admin metrics screenshot was visually inspected locally: spacing, navy/light branding, table headings and data remain readable. Screenshots stay in ignored local storage. No owner data or external navigation was used.
- Local-only installer re-run added **zero** duplicate records. Read-only release parity verified **52/52** persisted facts/campus/state against the public source files. Public JSON/CSV are reproducible, source dates fixed, and validation covers all 52 source records. Eight explicitly audited repository source corrections retained revision 1, adding revision 2; staff records were not overwritten.
- Startup health: frontend 3000, backend 4000, native OCR 8000, isolated Paddle 8001 and Hindi 8002 healthy; PostgreSQL SELECT 1 and ClamAV PONG passed. Existing acceptance-mode generation restrictions were verified: external keys absent from service processes and generation disabled. No paid requests or new provider testing.

The final tiny local sample on 52 published programmes measured p50 **8.22 ms**, p95 **23.14 ms** across the sampled discovery requests. The FTS EXPLAIN ANALYZE query measured planning **0.194 ms**, execution **0.071 ms**. Sampled backend peak RSS **175.73 MiB**, CPU **1.2344 s** during **2.823 s**, 28 samples on 8 logical CPUs. This is a single local regression run with ordinary background polling, not representative production cardinality, recommendation-only latency, sustained throughput or 10,000-user capacity. Broad production query-plan/resource gates remain open.

Initial verification attempts exposed outdated test assumptions: a synthetic programme was no longer guaranteed to appear on the first unscoped IELTS page, and an added CSV revision changed the subsequent archive revision. Fixtures were scoped/versioned correctly. Repeated login checks also hit the existing five-per-minute limit; checks were paced without weakening auth. Only the final passing runs above count as delivered evidence. No Python OCR implementation changed, so OCR accuracy was not rerun or newly claimed.

## Remaining work and acceptance gates

Wider 90-institution coverage, deeper 5–10 programme coverage, exact Indian equivalence branches, complete rules, programme/campus ambiguity, source updates, intake-specific fees and complete funding/living-cost data remain open catalogue work. Manual verification is not automated issuer confirmation. Large-cardinality query plans, distributed throttling and realistic 10,000-user staging remain unverified.

All earlier production gates remain open: representative database plans/resources, approved shared/S3 storage and multi-replica validation, production infrastructure/proxy/pool/rate-limit policy, staged load testing, client/legal policies/retention, remaining credential rotation, Google owner-assisted final verification and deferred visual/auth/document acceptance items where not specifically tested in this module. Phase 4 real-document/Hindi/independent accuracy gates are preserved. Paid Gemini/OpenAI generation stays disabled; historical ledgers are untouched.
