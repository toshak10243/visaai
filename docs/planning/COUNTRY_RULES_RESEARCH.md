# Country funding rules: 10 December 2026 checkpoint

## Sources and scope

Only government/official primary sources were used. This is a reviewed rules release, not a live government API integration. University admission rules remain a separate, unseeded catalogue. No universal academic/English score, admission probability or visa probability is introduced.

| Bundle | Primary sources | Supported calculation |
|---|---|---|
| CA-2026-09-v1 | [IRCC financial support](https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit/get-documents/financial-support.html), [PAL/TAL questionnaire](https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit/get-documents/provincial-attestation-letter.html) | Outside Quebec, at least one-year stay, available funds; applicant-inclusive family size, tuition and transportation. Current living table applies from 1 September 2026. |
| AU-2026-10-v1 | [Home Affairs subclass 500](https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500), [LIN 19/198 latest register entry](https://www.legislation.gov.au/F2019L01366/latest/details), [October changes](https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/changes-to-student-visa-application-rules-500-590), [GS](https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500/genuine-student-requirement) | Single applicant applying offshore on available-funds route; AUD29,710 annual living benchmark, daily proration below 365 days, plus unpaid tuition/travel/other costs. Register identified F2024C00445 as latest financial compilation. |
| DE-2026-v1 | [Federal government study routes](https://www.make-it-in-germany.com/en/visa-recognition/visa-types/studying), [German Missions in India](https://india.diplo.de/in-en/service/2756350-2756350) | Single admitted student: annual EUR11,904 blocked living balance. Seeking admission: EUR1,091 per funded month, at most nine months. Other expenses added separately. APS exceptions and language evidence are advisory, not automated document acceptance. |

Amounts and guidance are implemented in `backend/src/modules/financial/country-rules.ts`; engine in `country.engine.ts`. Source links, version, scope, review date and complete inputs/results are embedded in each saved database snapshot. Existing snapshots do not change when a new bundle is deployed. Do not edit a published bundle without incrementing its version.

## Assessment behavior

- `/financial` now has a separate official-country comparison, alongside the existing personal budget. Checklist links to it and exposes the reviewed bundle/freshness. Existing budget snapshots continue to mean budget arithmetic only.
- Authenticated `GET /api/v1/country-requirements` returns bundles. `POST /country-requirements/assessments` stores a server-calculated snapshot; `GET /country-requirements/assessments` returns only the current user's latest 20. Clients cannot provide owner, source, result or rule-version overrides.
- All money uses integer minor units in CAD/AUD/EUR. No FX conversion. Confirmed funding is self-reported; unconfirmed amounts are excluded, duplicate nicknames rejected, transfer reconciliation required. For Germany's supported routes, ordinary savings cannot substitute for the blocked living amount.
- Outcomes are `financial_benchmark_covered`, `funding_gap` or `more_information_needed`. Even a covered benchmark leaves evidence review pending and admission/visa decisions unassessed.
- Quebec/unknown province, short Canadian stays, Australian family/onshore cases and alternative funding routes require individual review. No partially researched exemption is treated as approval. German family/preparatory/short-study/alternative-evidence routes likewise need review. Admission-seeking stays beyond the supported day/month coverage are referred for review.
- Rule windows stop on 31 December 2026. This is an engineering freshness gate, **not a legal expiry date**. A new reviewed release is needed for 2027 or when official rules change sooner. The server's current date and intended application date both control applicability.
- Full-duration financing, genuine availability/source of money, institution acceptance, actual insurance and programme/language requirements still need consultant evidence review. Government content is not scraped automatically at runtime.

## Validation and deployment

141 backend unit tests across 16 suites pass, including 31 new country-engine/validation cases. 31 local HTTP/storage checks pass for auth, owner isolation, strict payload validation, native currency, source persistence and supported/unsupported routes. Backend/frontend production builds, backend lint and targeted frontend lint pass. Visual verification remains deferred by the user; real document/payment/provider acceptance is unchanged.

Apply `backend/scripts/migrations/20261210-country-financial-rules.sql` before production deployment with schema synchronization disabled. Development synchronization created the local table. Reproduce local API checks with `node --env-file=.env scripts/smoke-country-rules.cjs` from backend; disposable test users/snapshots are deleted in `finally`.
