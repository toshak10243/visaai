> Current recovery entry point (22 December 2026): [root DEVELOPMENT_STATUS](../../DEVELOPMENT_STATUS.md), [current context](../../CURRENT_CONTEXT.md) and [agent protocol](../../AGENTS.md). Detailed dated history below is preserved; later root authority supersedes obsolete holds/fonts/scope. Historical evidence is not newly verified.

# DigiAbroad development status

## Phase 6.5 stabilization authority ? 17 December 2026

Owner authorized full existing Phase 1?6 QA, integration, responsive/accessibility, security/concurrency and feasible local operational fixes from `9377bf6`, not another redesign or Phase 7. See [stabilization acceptance](PHASE65_STABILIZATION_ACCEPTANCE.md) and [owner checklist](../testing/OWNER_ACCEPTANCE_CHECKLIST.md). Preserve all prior real-document OCR, catalogue/immigration research, professional/FX, OAuth/inbox/manual/device/legal and production gates. Synthetic local browser checks are authorized; no real external messages, paid AI, automatic OCR profile imports or new transactions. Actual owner acceptance stays pending. Current code fixes delayed session-response races, reconciliation layout/labels, avatar/decorative semantics, explicit failed-scan recovery, synthetic SMTP safety and native HTTP-readiness waiting; compatible dependency patches do not authorize forced major upgrades.

## Stakeholder workflow enhancement - 17 December 2026

Owner authorized cross-module checklist/OCR/eligibility workflow improvements before Phase 7. Approved public expert support: WhatsApp **+91 90241 54995**, email **digiinksolutions2505@gmail.com**, hours **24/7** (callback preference is not a confirmed appointment). Reuse existing phases; no consultant marketplace, paid WhatsApp API, automatic profile import or new visa guarantee. Private upload links require the intended authenticated student, expire, store only hashes outside the encrypted mail outbox and cannot bypass existing quarantine/scanning/encryption. Keep scheduled real email disabled in local development; explicit request emails respect preferences. See [stakeholder acceptance](STAKEHOLDER_UPDATE_ACCEPTANCE.md). All earlier research/security/production gates remain open; paid external AI stays disabled and Phase 7 is not started.


## Permanent product identity - 17 December 2026

The public product is **DigiAbroad**, official domain **https://digiabroad.com/**. Follow the approved raster brand kit and `docs/design/DESIGN_SYSTEM.md` (relative links may vary by document). Preserve Plus Jakarta Sans, navy #1B3A6B, action blue #2563EB and the existing enterprise light UI. Historical AbroadOS names and internal database/auth/encryption/env/storage/OAuth identifiers remain compatible, not blindly renamed. All deferred research and production gates remain open; paid external AI remains disabled. Phase 7 waits for its owner master prompt.


## 16–17 December 2026 — Phase 6.5 UI delivery for owner review

Global Plus Jakarta Sans typography (verified Rapid Desk source and self-hosted SIL OFL), existing navy/action-blue theme, white sidebar/header, mobile dialog navigation, accessible account/notification controls, shared button/card/status/form/table styles, dashboard planning summaries from existing user-owned APIs, mobile discovery filters and responsive financial/evidence layouts implemented. Security/business contracts, calculations, source records and confirmation controls preserved. See [UI report](PHASE65_UI_ACCEPTANCE.md), [design system](../design/DESIGN_SYSTEM.md) and [component guidelines](../design/UI_COMPONENT_GUIDELINES.md).

Owner visual approval remains pending. Recorded scoped browser/regression checks do not close the later full Phase 1–6 integration cycle or previous OCR/catalogue/immigration/security/infrastructure/production gates. Paid external generation stays disabled. Phase 7 has not started.

## 16 December 2026 — Phase 6 functional development closure

**Functional development implemented — country-rule expansion, financial evidence admissibility, FX integration and final acceptance deferred.** Owner accepted `1faeea0` for continued development only, not final immigration accuracy, professional acceptance or production readiness. The [consolidated backlog](../visa/RESEARCH_INTEGRATION_BACKLOG.md) tracks remaining country requirements/exceptions/families, financial admissibility/holding periods/sponsors/loans, approved dated FX, source monitoring, specialist review and owner functional/visual acceptance.

Preserve all five sourced rule bundles and incomplete-data warnings, encrypted assessments/history, financial arithmetic, document evidence and consultant authorization. Declared funds are not visa-accepted funding. Deferred Phase 4 OCR, Phase 5 catalogue and previous production gates remain open. Paid AI generation stays disabled. **Phase 7 must wait for the owner's next master prompt.** This documentation-only closure supersedes the workstream status below; historical verification evidence is unchanged.

## 16 December 2026 — Phase 6 functional delivery for owner review

Implemented `/visa-preparation`: saved eight-section student plans, country-specific sourced requirement evaluation, exact-decimal financial planning, distinct declared/document-supported/acceptable-funding treatment, sponsors/loans/GIC planning, current clean confirmed-evidence links, encrypted immutable history, private reports, assigned-consultant remarks and admin draft/review/publication. Five source bundles are deliberately incomplete; no universal eligibility or accepted funding is fabricated. No approved FX source or automatic immigration-source change monitor is connected. All deferred Phase 4 OCR, Phase 5 catalogue and production gates remain open. Paid external generation stays disabled. Phase 7 requires explicit owner acceptance/authorization.

See [Phase 6 evidence and limitations](PHASE6_ACCEPTANCE.md) and [operations](../visa/README.md). This entry supersedes the historical Phase 6 hold below, without changing Phase 5 research deferral or old verification records.

## 16 December 2026 — Phase 5 development closure

**Functional development implemented — catalogue expansion and final acceptance deferred.** Owner directed closure from `79a5cb5`; no further catalogue development cycle. Preserve 22 sourced institutions / 52 programmes and conservative incomplete-data behaviour. Remaining catalogue coverage/data verification is tracked in the [research backlog](../catalogue/RESEARCH_BACKLOG.md), separately from software delivery. See the [current 15-phase roadmap](ROADMAP.md) for authorization and preserved OCR/production gates. Paid generation remains disabled. Phase 6 waits for the owner's detailed master prompt; it has not started. This decision does not grant full Phase 5 acceptance or production readiness. Entries below retain historical implementation/test evidence.

## 8 December 2026: profile/onboarding, dashboard and account settings

Implemented in the current working tree:

- Shared profile editor and five-step onboarding with blank inputs, explicit save/continue, save/exit, persisted resume step, completion checks and completion timestamp. Academic, English, funding, course/university, travel/refusal/gap history and optional work experience are saved through validated APIs.
- Deterministic server-side completeness with explicit history confirmation. Photos and document uploads do not inflate the score. Removing information lowers completeness and clears completed onboarding. Completeness is not visa eligibility.
- Registration country is normalized into the initial profile; profile country edits update the account country code. Server-owned IDs, progress, avatar URLs and completion timestamps cannot be patched through profile JSON.
- Avatar upload validates image signature and size, uses random filenames and cleans up failed writes. Public static serving is restricted to avatars, excluding student documents.
- Dashboard uses actual user-scoped saved document/checklist counts, applications, dates, study plans and next actions; no sample visa scores, sample students or invented activity.
- Account settings persist names, phone, timezone and email/WhatsApp/in-app preferences. Phone changes clear phone verification. Preferences record choices; notification delivery automation remains a separate module. Email is read-only until a verified email-change workflow is built.
- Password changes require the current password, enforce the password rules, consume pending reset links and revoke the active session. Failed current-password validation does not end the session.
- Responsive student workspace, five-item mobile navigation, settings access, shared live profile completion, self-hosted font use and restored browser zoom.

Verification:

- Backend build, frontend production build and targeted lint checks passed.
- 26 automated tests passed across four suites.
- 26 additional live local PostgreSQL/API checks passed with a disposable test user, including invalid input rejection, partial progress, reload persistence, completion, avatar validation, real dashboard counts, account settings and password/session revocation. Test user and its uploaded image were cleaned up; the existing demo account was not modified.
- Browser automation host was unavailable; interactive visual/browser verification is still pending. No screenshots or visual verification are claimed.

Operational notes:

- Additive SQL migration: `backend/scripts/migrations/20261208-profile-settings.sql`. Local development uses the existing TypeORM development synchronization; environments with synchronization disabled must apply the migration before deploying.
- Local integration command: `cd backend` then `npm run test:local-profile`, with the local backend and PostgreSQL running. It is explicitly restricted to development and a loopback database host.
- Current work does not implement OCR, real AI verification, payment fulfillment or external notifications.

## 8 December 2026: P1 authentication/session slice

Implemented:

- RS256 signature/expiry validation, distinct access/refresh purposes, unique rotating refresh tokens.
- HttpOnly refresh cookie (Secure in production, SameSite=Lax, API auth path only); access token held in browser memory. Legacy local/session storage credentials removed.
- Full-token SHA-256 digest storage, atomic compare-and-swap refresh and conditional logout. Existing users table supports one active session per user; a new login replaces the previous session. A stable session identifier allows existing access tokens to remain valid across ordinary refreshes, while logout/password reset revokes them immediately at the API guard.
- Password-reset tokens stored as digests, 15-minute expiry, atomic one-time consumption and session revocation.
- Google callback route, verified Google email check, cookie-bound OAuth state validation, and redirect without credential query parameters.
- Actual throttler guard activation, tighter auth limits, auth mutation origin checks, allowlisted public user response and no-store session responses.
- Atomic email-OTP consumption; email verification no longer verifies a phone number. Cryptographic OTP generation and truthful email delivery errors.
- Browser bootstrap from refresh cookie, concurrent request coalescing, Web Locks refresh serialization where supported, recoverable connection-error UI, dashboard access gate and one shared Zustand auth store.
- Authentication HTTP and browser-session regression tests. Jest updated for the installed NestJS ESM dependencies and TypeScript 6.

Integration contract:

1. Login / verify-otp response is `{ accessToken, user }` plus an optional message; refresh token is never in JSON.
2. POST `/api/v1/auth/refresh` uses only its cookie; client-provided refreshToken/userId are not authentication authority.
3. POST `/api/v1/auth/logout` uses the refresh cookie, including after access expiry; no valid access token is required. Cross-origin mutations are rejected.
4. Production frontend and API must be served over HTTPS on the same site. Set `FRONTEND_URL` to the exact browser origin. Use consistent localhost/127.0.0.1 hostnames during development. Unrelated cross-site frontend/API hosting is intentionally not supported by these cookie settings.
5. Existing development sessions and old reset links must be replaced by a fresh login/reset request because the stored credential format changed. No table migration is required for this slice.

Validation scope:

- Backend build and frontend production build passed; 22 tests across three suites passed. Targeted backend lint passed; targeted frontend lint had zero errors and one existing image optimization warning in Header.
- HTTP integration exercises real Nest guards/controllers, JWT signing/verification and bcrypt, with an in-memory repository substitute and fake mail provider. Browser-session tests exercise the actual Axios/Zustand modules through a controlled adapter.
- These tests do not establish PostgreSQL concurrency behaviour, SMTP delivery, real Google OAuth, browser cookie acceptance, or a deployed end-to-end journey. Those remain staging checks.

Next P1 work:

1. Profile/onboarding contract, deterministic completeness and country/intake case records.
2. Private document storage/version lifecycle, real gateway sandbox billing and advisor review queue.
3. Redis-backed distributed throttling and per-account OTP attempt/cooldown enforcement; OTP-at-rest hashing needs a schema migration or Redis design. Current throttling is process-local and OTP remains a 4-digit email verification code.
4. Session/device management, admin MFA, server-verified CAPTCHA, consent/account lifecycle and production configuration validation. M01 as a whole is not yet complete.
5. PostgreSQL-backed integration tests and staging OAuth/email/cookie tests, before production release.

No live deployment, external email, payment or production account changes were performed for this slice.

## Document extraction prototype

See DOCUMENT_VERIFICATION_PROGRESS.md for the working upload/OCR/confirmation flow, local setup, test evidence and remaining production work. Real OCR replaces the previous hard-coded success simulation. Student correction saves a review request; consultant decisions and eligibility rules are still pending.

## 9 December 2026: consultant review workflow

Implemented consultant/admin role-gated review queue, private original/OCR/corrected-field comparison, reasoned decisions, student feedback/dashboard actions and separate audit history. Pending/accepted details are locked; corrections resubmit with a new revision. Real PostgreSQL row locks and expected revisions reject conflicting reviewer decisions. Document soft deletion retains audit events while deleting the stored file. See CONSULTANT_REVIEW_PROGRESS.md for migration, setup, test evidence and remaining production limitations. OCR accuracy benchmarking and eligibility remain separate next work.

## 9 December 2026: demo validation and OCR benchmark setup

Added a private-manifest benchmark runner using the real local OCR function and compiled application field parser, generated fictional image/PDF/blur/rotation/multi-line fixtures, safe field/latency/failure reports, client manifest template and explicit quote-based cost calculator. Sample files/annotations/reports are kept under the ignored private-storage tree; real manifests require consent attestation. No real client samples or cloud OCR calls were used.

Benchmarking identified a multi-line-label parser gap. Anchored explicit labels, following-line values and conservative value validation now cover that case and reject parent-name/next-label false matches. The six-case tuning fixture set improved from 15/18 to 18/18 matched fields; two invalid files were rejected. These synthetic results are not production accuracy evidence.

Expanded the real upload/OCR integration test to cover consultant correction, student resubmission, consultant acceptance, student feedback/dashboard and audit history (26 checks). Browser host remained unavailable, so visual/mobile/PDF-preview acceptance is explicitly pending. See OCR_BENCHMARK_AND_DEMO.md and OCR_PROVIDER_COST_EVALUATION.md for setup, sample handover, pricing sources and limits.


## 16 December 2026 ? Phase 5 authorized

Current workstream is university discovery/recommendations. See [current Phase 5 report](PHASE5_ACCEPTANCE.md). Earlier phase order/status notes are historical. Final Phase 4 real-document/independent accuracy, Hindi, performance and production gates remain deferred and open. No Phase 6 authorization.
