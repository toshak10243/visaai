# Phase 5.2 — catalogue data quality and maintenance

## Owner decision — 16 December 2026

**Functional development implemented — catalogue expansion and final acceptance deferred.** From `79a5cb5`, the owner directed closure of catalogue software development without another development cycle. The remaining work below is retained as deferred [catalogue research/acceptance](../catalogue/RESEARCH_BACKLOG.md); historical partial-delivery evidence is unchanged. Preserve all 22 institutions / 52 programmes and incomplete-data warnings. All Phase 4/production gates remain open; paid generation disabled. No full Phase 5 acceptance, production readiness or automatic Phase 6 start. Await the owner's Phase 6 master prompt. [Current roadmap](ROADMAP.md).

16 December 2026. Continues `4078260`. **Partial delivery; catalogue completion and final acceptance remain open.** Phase 6 is not authorized. Deferred Phase 4 acceptance and all prior production gates remain open.

## Actual source coverage

| Destination | Institution target | Actual institutions | Programmes |
| --- | ---: | ---: | ---: |
| Canada | 20 | 3 | 8 |
| Ireland | 10 | 5 | 13 |
| UAE / Dubai | 10 | 6 | 17 |
| Australia | 20 | 5 | 7 |
| UK | 30 | 3 | 7 |
| Total | 90 | 22 | 52 |

No new institutions were added in this delivery. Work prioritized existing-record quality and reusable maintenance. **68 institutions remain unfinished research**, not an external blocker. Five–ten programmes per institution is also not achieved consistently.

| Fact presence | Phase 5.1 | Current |
| --- | ---: | ---: |
| Official programme reference | 52 | 52 |
| International tuition with period/year/audience | 12 | 15 |
| At least one English threshold | 20 | 29 |
| Dated intake | 26 | 29 |
| Dated deadline | Not newly measured | 4 |
| Complete admission rules | 0 | 0 |

These are presence counts, not rule completeness or admission accuracy. All 52 programmes retain incomplete-rule warnings; no unsupported Strong Match promotion. Ten records carry manual alternative/equivalence/waiver/conditional notes, and two have intake-specific fee options. See [read-only release parity](../testing/results/phase52-release.json).

## Official-source amendments

[17 reviewed amendments](../catalogue/phase52-reviewed-updates.json) preserve exact previous facts and campus alongside current facts. Initial and expanded Phase 5.1 files remain unchanged. Review dates are fixed 2026-12-16; running a generator/monitor never renews them. Published programme facts were updated through an explicit local operator transaction, preserving revisions and operator audit. Re-running skipped all 17 already applied amendments; no student records changed. Exact staff/base conflicts abort rather than overwrite.

- Waterloo: five graduate programmes now have the sourced CAD 150 application fee, official application URL and portal-dependent document guidance. [Graduate application process](https://uwaterloo.ca/future-graduate-students/admissions/how-to-apply). No unsupported university-wide English minimum or Indian percentage conversion was inserted.
- RIT Dubai: five undergraduate records now include full-admission IELTS/iBT thresholds, validity, curriculum/placement/attestation review and conditional/waiver distinctions. Conditional English thresholds do not become full-admission minima. Yearless deadlines remain undated. [Undergraduate admissions](https://www.rit.edu/dubai/undergraduate-admissions).
- Curtin Dubai: AI, Cyber Security and Engineering Management have programme-specific IELTS bands and entry-pathway review. Engineering Management has explicit 2027 full-course tuition and dated intakes. [AI](https://curtindubai.ac.ae/master-of-artificial-intelligence/), [Cyber Security](https://curtindubai.ac.ae/master-of-cyber-security/), [Engineering Management](https://curtindubai.ac.ae/master-of-engineering-management/). AI's duplicated intake blocks conflict; February is not silently assumed. AED 84,000 AI/Cyber pricing lacks a corroborated fee-period association in this release, so it remains outside machine budgets.
- Middlesex Dubai: two MBAs preserve separate January tuition options corroborated by the total-tuition schedule. English section scores, executive experience, waiver/TOEFL-scale review and daytime intake-specific venue are represented. September prices are not assigned an unverified fee period. [Executive MBA](https://www.mdx.ac.ae/courses/executive-mba), [Daytime MBA](https://www.mdx.ac.ae/courses/course-list/course-detail/mba-daytime), [2026/2027 fee schedule](https://www.mdx.ac.ae/studentfinance/tuition-fees). Daytime campus changed to an explicitly intake-dependent hub; the executive campus is preserved.
- Heriot-Watt Business Psychology: January's printed 16-month duration replaces an unconditional one-year assumption. The conflicting headline/component arithmetic is exposed for review. [Official programme](https://www.hw.ac.uk/dubai/study/postgraduate/business-psychology).
- UCC MPH: source-associated 2027/28 non-EU tuition, September 2027 intake, latest non-EU June deadline and earlier-closure warning, document guidance and manual institution-dependent Indian equivalence. [Programme](https://www.ucc.ie/en/ckx11/), [India equivalence](https://www.ucc.ie/en/study/comparison/postgrad/africa-me-india/india/). An application fee applying to “most” courses is not asserted for every programme.

## Implemented behaviour and limits

Existing recommendation/shortlist/history/import architecture and branding remain intact. Engine version is `discovery-1.2.0`, preserving earlier snapshots. Exact selected-intake fees/durations apply consistently in matching and API/client filters. Missing selection stays unknown; no fee/year/grade/currency conversion. Alternative policies are structured **manual-review notes**, not automated OR-pathway evaluation, waiver adjudication or complete country equivalence.

Admin coverage adds missing academic-detail/deadline visibility and actionable gap filters. Reusable JSON/CSV draft review, duplicate checks, explicit revisions and reviewed publication remain. The new maintenance panel manages source inventory, explicit permission notes, pause/enable and pending change observations. Configuration defaults paused; all actual sources remain unapproved for automated HTTP.

PostgreSQL source jobs include global dispatch pacing, leases, fenced settlement, bounded crash attempts, interval retry, revocation checks and immutable review observations. Local expiry detection does not require HTTP. The bounded HTTPS adapter enforces public-address pinning, same-origin redirects, robots, delays, time/body limits and safe failure metadata. It compares text/section hashes and possible-archive phrases; **it does not automatically extract or verify changed fees/rules**. Source-specific extraction adapters, real-site terms approval/live monitoring calibration and large-inventory pagination remain incomplete work. Acknowledgement never changes programme facts or verification dates. [Operator/workflow details](../catalogue/README.md).

## Verification

- Final backend production build/lint and complete regression passed: **38 suites / 376 tests**, including final malformed-input and empty/challenge-robots rejection guards.
- Real local API/PostgreSQL workflow: **91 checks passed**, including maintenance RBAC, explicit notes, approval/revocation with global checks paused, duplicate acknowledgement rejection, gap filtering, exact intake-fee/duration filtering, imports/rollback/history/private shortlist/comparison. [HTTP and resource evidence](../testing/results/phase52-http.json).
- Isolated PostgreSQL maintenance: **15 checks passed** with offline transport. Verified idempotent sync, disabled/unapproved defaults, digest baseline/change/unchanged, section-change detection, 404 and archive observations, global pacing, pause/revocation, audited single-use acknowledgement and unchanged programme facts. Unit fixtures additionally cover robots blocking, stale worker fencing and permission revocation during delay. [Evidence](../testing/results/phase52-maintenance.json). These fixtures are not live-site or staging multi-replica verification.
- Frontend production build/TypeScript and lint passed. Synthetic student browser **20 checks** and admin browser **17 checks** passed across the existing desktop/tablet/mobile workflows. New maintenance controls retain unchecked permission attestation and disabled grant until requirements are supplied; keyboard focus and mobile containment passed. Scoped axe: student zero violations/zero incomplete; maintenance zero/zero; existing coverage metrics zero violations/**one incomplete manual follow-up**. No blanket accessibility certification. [Student](../testing/results/phase52-browser.json), [admin](../testing/results/phase52-admin-browser.json).
- Public release read-only parity: **52/52** current records match baseline plus amendments, including campus, and second operator install applied zero duplicate amendments. Screenshots remained ignored/local. The mobile maintenance panel's visible top/form region was inspected; full owner journey acceptance is not implied.
- Startup verified frontend 3000, backend 4000, RapidOCR 8000, Paddle 8001, Hindi 8002, PostgreSQL SELECT 1 and ClamAV PONG. Generation remains disabled with external keys absent from service processes. Actual source inventory has 62 entries, zero approved for automated access, checks paused.

The bounded 83-request local discovery sample recorded p50 **15.91 ms**, p95 **30.28 ms**; FTS planning **0.275 ms**, execution **0.105 ms**. Sampled backend peak RSS **180.68 MiB**, CPU **2.4531 seconds** over **5.858 seconds**/58 samples on eight logical CPUs. Frontend build/test activity and ordinary polling were present. This is a tiny local regression measurement on 52 published records, not comparable controlled capacity testing, sustained throughput or evidence for 10,000 users.

Verification caught and corrected an actual TypeORM raw UPDATE result-shape bug in missing/duplicate maintenance acknowledgement handling. CTE SELECT results now enforce the intended not-found/conflict lifecycle; the real PostgreSQL and API tests pass. Initial isolated fixtures also used an incorrect UUID audit resource column and JSON string-order comparison; corrected to match the actual varchar schema and structural equality. The first admin browser attempt exposed an ambiguous filter label; an explicit accessible label fixed the selector and the final workflow passed. Historical failed attempts are not counted as passes.

No OCR implementation changed; no new OCR accuracy or provider results are claimed. No paid AI, dataset purchase, private-document transmission or live automated source fetch was performed.

## Open work and genuine external gates

Research/implementation still required: remaining 68 institutions, deeper programme coverage, 37 missing/unmodelled tuition records, 23 without modelled English thresholds, 23 without dated intakes, 48 without dated deadlines, full equivalence/prerequisite/alternative entry branches and complete rules for all 52. Broader country-balanced curation, scholarships/fee schedules and source-specific verified fact adapters remain work to do, not proof of inaccessible infrastructure.

Externally dependent production gates remain: approved shared/S3 storage and multi-replica infrastructure, representative-cardinality plans/resources, distributed throttling/proxy/pool policy, realistic staged load up to 10,000 users, client/legal/retention approval, remaining credential rotation and owner-assisted Google/auth/document acceptance. Real-document/Hindi/held-out OCR gates stay open. No production-readiness declaration or Phase 6 start.
