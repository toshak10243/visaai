# Preliminary Eligibility Engine — 10 December 2026

Current implementation scope: Canada (CA), Australia (AU), Germany (DE). This scope supersedes earlier Ireland references for this module. University shortlisting and application tracking remain separate upcoming modules.

## Delivered

- Authenticated student `/eligibility` screen, available from the dashboard; country, institution, programme and intake selection.
- Staff `/eligibility/rules` screen, available from document reviews. Consultants create immutable sourced drafts. Administrators explicitly approve publication or retire versions. Publishing replaces the active version for the same normalized scope under a database transaction/advisory lock.
- Academic qualification labels (exact normalized matching), same-scale academic minimum, accepted English tests/overall and optional section minimums, test age, annual INR planning costs, manual additional requirements.
- `requirements_met`, `gaps_found`, `more_information_needed`, and `rules_pending` outcomes with reasons and next actions. No visa probability, automatic qualification/grade equivalence, authenticity certification, admission guarantee or proof-of-funds decision.
- Sources, source descriptions, verification date, validity date, version, publication/retirement actors and timestamps. New assessments require a current published rule. Older results preserve profile and rule snapshots; owner-only latest-20 history.
- Programme selection explicitly defines assessment scope; stored study preferences are preserved in the snapshot. Budget comparison is annual, not whole-course affordability. Test age is measured at assessment date, not intake. Add intake-specific expiry, credential equivalence, subject prerequisites, German language, waiver conditions and other unmodelled requirements as manual conditions.

## Client data needed before useful assessments

Provide a record per institution/programme/intake: country, exact accepted qualification labels, grading scale and minimum, accepted English tests/scores/sections and age limits, annual tuition/living/other INR estimates, original currency and dated conversion assumptions in the budget explanation, official HTTPS source URLs with descriptions, verification/expiry dates, and every manual requirement. An authorized administrator must actually inspect the evidence before publishing. URL validation does not prove a source is official or accurate.

No real thresholds or fictional demo programmes are seeded. Until verified client data is published, empty catalogues correctly show rules/data pending. Rule history is application-immutable, not a tamper-proof regulatory ledger.

## Deployment and validation

Apply `backend/scripts/migrations/20261210-eligibility.sql` to the existing PostgreSQL database before deployment with schema synchronization disabled. It is additive and idempotent and includes the partial unique index ensuring at most one published version per scope. The existing database must have uuid-ossp enabled (as required by the application already). Back up production databases before normal migration rollout.

Backend: `npm run build`, `npm test -- --runInBand`, `npm run lint`.
Frontend: `npm run build`; targeted ESLint for changed pages/components. Whole-project ESLint currently reports pre-existing auth/plans/resolver errors.
Local integration: from backend, `node --env-file=.env scripts/smoke-eligibility.cjs`. Development/loopback database only, disposable accounts and fictional requirements; cleanup in finally. Do not run this test against production. Auth rate limits may require a one-minute interval between repeated runs.

Visual desktop/mobile verification and real-document OCR accuracy remain pending. Authorized client OCR samples are still needed; synthetic OCR checks do not establish real-document accuracy. Production hardening still includes scoped consultant assignment, MFA and notification delivery.

For local admin UI testing only: set `LOCAL_RULE_ADMIN_EMAIL` and `LOCAL_RULE_ADMIN_PASSWORD` (12+ characters, maximum 72 bytes) in your shell, then run `node --env-file=.env scripts/create-local-rule-admin.cjs` from backend. This development/loopback-only script creates a new verified admin; it never promotes or resets an existing account. Never expose admin provisioning through public signup. No built-in admin password is committed.

Validation on 10 December: 53 backend tests and 35 local integration checks passed. Integration checks include role boundaries, missing rules, country validation, unpublished rules, explicit source approval, concurrent version creation, publication replacement, stale-version rejection, profile snapshot retention and owner isolation. Fictional test records were removed. Backend/frontend builds passed; targeted module lint passed.
