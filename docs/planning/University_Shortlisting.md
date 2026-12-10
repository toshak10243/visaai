# University shortlisting — implementation notes

Countries: Canada, Australia, Germany. Student route: `/universities`, linked from the dashboard and eligibility screen.

## Catalogue and staff workflow

The catalogue projects current published eligibility rules into institution/programme/intake entries. There is one canonical source for requirements and annual INR costs. Consultants add new sourced programme drafts or copy an existing version at `/eligibility/rules`; administrators inspect sources and publish updates. No independent university defaults, rankings, ROI scores, partnership preferences or invented admission probabilities are exposed. No real or fictional catalogue data is seeded.

Country filter, literal case-insensitive institution/programme search and deterministic 12-entry pagination are supported. Each programme displays annual tuition/living/other costs, dated source evidence, verification/validity dates, intake, version and preliminary profile comparison. Qualification matching, grading-scale handling, English score/date checks and manual conditions reuse the eligibility evaluator. Costs remain annual planning estimates, not full-course affordability or proof of funds. Unmodelled prerequisites must be recorded as manual criteria by staff.

## Personal shortlist and comparison

Authenticated users save/remove up to 50 programme scopes across countries. A database unique owner/scope index and per-owner transaction lock make concurrent duplicate saves idempotent and enforce the cap. Save requests accept only a current published rule UUID; owner IDs always come from the authenticated session.

A saved item preserves its original programme snapshot and version. While the same scope has a current published version, the shortlist automatically shows that version and highlights any change since saving. Retired/expired/intake-past scopes without a current replacement remain visible with historical saved details and `rules_pending`, never an old passing result. A different intake is a different scope.

Select two or three owned saved items for side-by-side country/intake/version/availability/annual costs/academic/English/result comparison. Details expose section requirements, manual checks and sources for each column. Comparison recalculates from the current saved profile; it does not create eligibility-history records. Users can save a full assessment separately on `/eligibility`. Shortlist and comparison responses are private/no-store. Removing an item deletes only that owner's saved preference, not university data or assessments.

## API

- GET `/api/v1/shortlisting/catalogue?country=DE&search=...&page=1`
- GET `/api/v1/shortlisting/saved`
- POST `/api/v1/shortlisting/saved` with `{ "ruleSetId": "uuid" }`
- DELETE `/api/v1/shortlisting/saved/:id`
- POST `/api/v1/shortlisting/compare` with `{ "ids": ["saved-id-1", "saved-id-2"] }`

Apply `backend/scripts/migrations/20261210-shortlisting.sql` after the eligibility migration before production deployment (schema synchronization off). Migration is additive/idempotent; normal production backup and rollout procedures apply. Development database was updated locally.

Run backend build/tests/lint and frontend build/targeted ESLint. Local-only disposable full-flow harness: `node --env-file=.env scripts/smoke-shortlisting.cjs` from backend. It uses fictional programme data removed in finally, verifies eligibility plus shortlist isolation, duplicate saves, literal search, comparison ordering, scope-version updates, unavailable programmes, cap and delete behavior. Never run this harness against production.

Browser access host was unavailable during this session; desktop/mobile visual verification remains pending. CSS provides a horizontally scrollable comparison table with row/column headers and native details controls, but a build is not a visual verification. Authorized real-document OCR benchmark and verified client programme data remain outstanding. Applications/email/offer tracking are the next separate module; no applications or external communications are submitted by shortlisting.

Validation result: 63 backend tests across 8 suites passed, 73 local API/database integration checks passed, backend/frontend builds passed, targeted new-page ESLint passed. Backend lint retains one pre-existing unused-variable warning in checklist service. No production readiness or real-world OCR accuracy claim is made.
