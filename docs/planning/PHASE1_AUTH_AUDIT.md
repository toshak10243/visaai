# Phase 1 — authentication and account management

Audit date: 14 December 2026. Scope source: user's authentication table and [attached detailed reference](source-extracts/20261214-phase1-auth-reference.txt). The attachment supplies requirements and proposals, not evidence that integrations already work. This is the initial repository audit and first hardening batch, not final Phase 1 acceptance.

## Latest continuation: implementation delivered

Read [PHASE1_AUTH_ACCEPTANCE.md](PHASE1_AUTH_ACCEPTANCE.md) for the new OTP/session/admin/legal implementation and current acceptance boundaries. The matrix below is the **initial historical audit**, not the current missing-feature list. New local configuration is documented in [AUTH_ENVIRONMENT.md](AUTH_ENVIRONMENT.md); real Google setup is [GOOGLE_OAUTH_SETUP.md](GOOGLE_OAUTH_SETUP.md). The user confirmed actual test-email receipt, selected the existing configured Toshak student for demonstrations, and authorized comprehensive draft policies while blocking public production registration pending approval. The old demo login is retired without deleting dependent records.

## Latest explicit scope decision

**SMS/mobile OTP is OUT OF SCOPE.** The user explicitly said to skip it and use email OTP verification instead on 14 December 2026. This supersedes the attachment's required SMS provider integration, phone-verification screen and live SMS tests. Do not select MSG91/Twilio, request SMS credentials, incur SMS charges or add phone passwordless login. International phone validation remains required. Email ownership verification must never set `isPhoneVerified`.

Authenticator-app MFA remains OUT OF SCOPE. AI, OCR and voice APIs are unnecessary for authentication and must not be added to this workstream. PostgreSQL, Passport/JWT RS256, Google OAuth and existing SMTP/Nodemailer remain the foundation. Optional risk-based CAPTCHA requires an actual server-side verification adapter; it is not mandatory on every login.

Countries for optional registration preferences: Canada, Ireland, UAE (Dubai), Australia and UK, plus undecided. Use AE for UAE and GB for UK in country-code fields. Existing German records are historical data, not permission to advertise Germany as a launch market.

## Initial feature audit matrix

“Existing” means code found, not live production certification. File paths below are repository-relative. Initial defects are retained in the matrix even when corrected by the first batch.

| Feature | Initial implementation / evidence | Finding and required work | Verification / current classification |
| --- | --- | --- | --- |
| Student registration | `backend/src/auth/auth.service.ts`, `dto/register.dto.ts`, `modules/users/users.service.ts`; frontend `(auth)/register/page.tsx` | Local creation and DB email uniqueness exist. Concurrent duplicate handling, legal-consent versions, optional single-name handling and new destination preferences need work. | Existing, incomplete; DTO tests only cover current scope. |
| Password handling | Auth service bcrypt cost 12; DTOs reject input above 72 UTF-8 bytes | Existing passwords preserved. Current eight-character composition policy differs from supplied 15-character passphrase requirement. Blocklist and deployment cost benchmark missing. Review migration for longer Unicode passphrases before changing hashing. | Existing, incomplete. |
| Email/password login | Auth service and frontend login | Initial messages distinguished absent, wrong-password and Google-only accounts. First batch unifies invalid credential/inactive responses and adds dummy bcrypt comparison for absent/OAuth-only accounts. Correct-password unverified users still receive verification guidance. | Implemented response hardening, automated HTTP verified. Timing enumeration is not claimed solved. |
| Email verification | `sendOtp`, `verifyOtp`, UsersService conditional `consumeEmailOtp`, frontend verify-email | Cryptographic four-digit code, expiry and atomic consumption exist. **Plaintext code storage**, no durable per-account attempt/cooldown policy; resend and unavailable-account responses reveal state. Need hashed challenge model, bounded attempts and safe resend lifecycle. | Existing, defective/incomplete. No live inbox evidence. |
| Authentication email | `modules/email/email.service.ts` | Nodemailer direct sends with HTML; business notification outbox is separate. Auth emails need reliable transactional queue/retries, plain text, escaped template values and delivery evidence. | Implemented, live verification pending; auth outbox work missing. |
| Google OAuth | `strategies/google.strategy.ts`, `guards/google-oauth.guard.ts`, controller callback | Verified provider email and cookie-bound state exist; callback uses HttpOnly cookie, no URL credentials. Initial email-only automatic sign-in is now blocked. Existing provider subject may sign in; new signup remains supported. Authenticated linking, PKCE compatibility, cancellation UI and legal-consent completion need work. | Focused no-auto-link regression verified. Live Google verification pending. |
| International phone validation | Register/settings DTO and frontend schemas | Current regex accepts Indian numbers only, phone is optional. Need reliable international parsing/normalization and consistent frontend/backend semantics. | Existing, incomplete. |
| Mobile OTP | No delivery adapter or phone verification endpoint found | User explicitly excluded it. Keep phone verification flag false unless a later authorized ownership workflow exists. | OUT OF SCOPE. |
| Forgot password | Auth service, frontend forgot-password | Hash-only reset token already exists. First batch returns the same generic response for missing, eligible, suspended and OAuth-only accounts, including SMTP failures. No mail sent for suspended/OAuth-only identities. SMTP failures log a redacted warning; generic response is not delivery proof. | Focused HTTP regression verified; delivery retry remains missing. |
| Reset password | Auth service, conditional UsersService reset | Expiring token hash, atomic consumption and session revocation exist. First batch rejects suspended/OAuth-only identities and adds active-account condition to database update. Reset notification and production race tests remain. | HTTP behaviour verified with repository substitute; DB race validation pending. |
| Change password | `dto/account-settings.dto.ts`, AuthService/UsersService, settings page | Requires current password; conditional update clears reset/session credentials. New passphrase policy and notification missing. OAuth-only password creation now requires a future authenticated policy, not reset-email bypass. | Existing implementation, needs new-policy and live validation. |
| RS256 access JWT | `session.ts`, `strategies/jwt.strategy.ts`, AuthService | Fifteen-minute expiry, signature/algorithm/type/SID checks exist. Issuer/audience not enforced; payload includes email/role. Need explicit config, minimal claims and transition tests. | Existing, incomplete. |
| Refresh rotation | AuthService and conditional UsersService update | Whole-token SHA-256 digest with SID exists, rotation compare-and-swap tested. User row has only **one** credential; new login replaces previous session. No true multi-device sessions/family metadata/absolute expiry; rotation resets seven-day expiry. | Existing, incomplete. |
| Browser session | `frontend/src/lib/axios.ts`, `store/auth.store.ts`, providers | In-memory access token, HttpOnly refresh cookie; refresh coalescing and Web Locks; retained error states. Stale-cookie rotation race still needs end-to-end browser validation. | Existing browser-session unit tests pass; real-browser acceptance pending. |
| Remember me | No login DTO/store/UI support | Cookie always persistent seven days. Proposed configurable standard/remember/idle/absolute policies need real session records. | Missing. |
| Logout current | Controller/service/UsersService | Clears cookie and matching stored credential; bearer invalidation tested. | Existing, automated contract verified. |
| Logout all / devices | No session entity/list/revoke endpoints found | Add user-owned session records, list/revoke/logout-all with isolation/concurrency tests. Must not expose token digests. | Missing. |
| RBAC / ownership | Existing student/admin/consultant roles, guards and assigned-student services | Public DTO excludes role, global whitelist rejects unknown fields; default student role. Need full auth-phase cross-role regression and role-provisioning coverage. | Existing, partially tested; not full acceptance. |
| Suspension / disable | `User.isActive`, JWT and refresh checks | Disabled users lose request/refresh access. No complete restricted admin lifecycle/search/reason/audit/last-admin-protection workflow. | Existing enforcement; admin workflow missing. |
| Consultant invitations | No auth invitation model/endpoints found | Admin-only invite/expiry/consumption and secure role provisioning needed. | Missing. |
| Account deletion | No secure request/state workflow found | Reauthentication, pending state, retention-aware processing and audit; no cascade deletion. Retention duration is a policy decision. | Missing. |
| Email change | Settings treats email as read-only | Verify proposed new address, reauthenticate and notify old address before switching. | Missing workflow; current read-only behaviour preserved. |
| Phone change / preferences | Auth settings endpoint clears phone verification on change; preferences stored | International validation and reauthentication for sensitive changes missing. Legal/marketing consent separate records missing. | Existing, incomplete. |
| Login history / auth audit | Generic `modules/audit/entities/audit-log.entity.ts` exists | No complete auth-event writer, restricted history endpoints, retention/cleanup or login-history UI found. Entity alone is not functioning audit logging. | Missing auth integration. |
| Rate limiting | `app.module.ts`, auth controller throttles | Process-local IP throttling active and tested. Durable account-based attempts/cooldowns, progressive restrictions and distributed policy missing. | Existing, incomplete. |
| CAPTCHA | No active server-side verification adapter | Optional risk-triggered protection; no fake checkbox/token acceptance. | Missing optional capability. |
| Headers / origin / CORS | `main.ts`, `guards/auth-origin.guard.ts` | Helmet and cookie mutation origin allowlist exist. Production CORS still includes local origins; deployment/proxy/config policies need tightening and tests. | Existing, incomplete. |
| Environment / migration | `.env.example`, database module, SQL migration directory | Config examples present; auth expiries largely constants rather than effective config. Production DB sync disabled. New auth entities need version-controlled additive migrations and compatibility tests. Full startup schema validation missing. | Existing, incomplete. |
| Responsive auth UI | Frontend auth pages and settings | Labels, autocomplete, show/hide and errors exist. Need sessions, security, consent and revised registration UI; desktop/tablet/mobile keyboard testing pending. | Existing, incomplete; no new visual verification claimed. |
| Authenticator MFA | User excluded | No authenticator app, recovery codes or MFA reset implementation. | OUT OF SCOPE. |

## Preserved and corrected in this batch

Preserved existing RS256 token format, cookie path, access/refresh response shape, refresh compare-and-swap, existing passwords, email OTP route names, reset token hashes, active-account JWT checks, role identifiers and student/consultant/admin consumers. No schema migration or existing-data rewrite performed. Recovery UI now uses conditional delivery copy, Google-only account settings no longer direct users to the disabled password-creation path, and EmailService no longer logs raw provider failures or recipient addresses on send failure.

Corrected generic invalid-login responses, response-level forgot-password enumeration, Google email-only automatic sign-in, suspended/OAuth-only reset eligibility, and active-account reset update condition. Added focused regressions to `backend/src/auth/auth.integration.spec.ts`. Linked Google callback fixture now represents a subject-linked account instead of relying on unsafe email linking. A user must sign in through their existing method; authenticated linking UI is still pending.

## Current API contract and next additions

Existing `/api/v1/auth` endpoints: POST register/login/send-otp/verify-otp/forgot-password/forgot-username/reset-password/refresh/logout/change-password; GET google/google-callback (actual path `google/callback`), me/settings; PATCH settings. Keep send-otp/verify-otp compatibility if email aliases are introduced.

Missing planned capabilities include logout-all, sessions list/revoke, secure contact changes, deletion requests, restricted invitations/status management and login history. SMS endpoints are intentionally excluded. Actual API schemas and Swagger setup remain implementation work; this list is not generated OpenAPI.

## Completion order and acceptance gates

1. Finish Phase 1A inventory and threat/failure cases; maintain this matrix as implementation changes.
2. Add safe schema/migrations for email challenges, consent, auth sessions and audit events; upgrade registration/password policy with backward compatibility.
3. Complete registration/login/email verification/recovery and Google consent/linking policies.
4. Finish remember-me and multi-device session lifecycle with absolute/idle expiry, issuer/audience and concurrent rotation/reuse handling.
5. Complete admin lifecycle/invitations, account-security/contact/deletion flows and abuse controls.
6. Run real PostgreSQL race/constraint tests, frontend/browser coverage, configured SMTP inbox tests and real Google login; document blockers separately.

Real SMTP recipient and Google test identity require authorized test accounts. No actual email, SMS or Google provider calls were made in this audit/hardening batch. Missing delivery/Google verification cannot be replaced with passing mocks. No production-ready declaration or Phase 2 start is authorized by this report.

## Verification evidence

Targeted command: `cd backend` then `npm run test -- --runInBand src/auth/auth.integration.spec.ts src/auth/browser-session.spec.ts src/auth/dto/register.dto.spec.ts` — **3 suites / 35 tests passed** on 14 December 2026. HTTP tests use a repository substitute and fake email transport; they do not prove real PostgreSQL transactions or inbox delivery. Additional full build/test outcomes are recorded below after execution.

Local commands remain `npm run start:dev` in backend, `npm run dev` in frontend, and the existing optional Python AI-service command for other modules. PostgreSQL must be running and existing local `.env` configured. Docker, AI and SMS are not needed for this auth slice. Never print or commit actual `.env` values.

Full backend regression run: `npm run test -- --runInBand` ? **18 suites / 169 tests passed**. Backend production build and lint passed before the final redacted-log/copy-only cleanup; final checks are recorded in the completion message. Frontend production build and TypeScript passed for the recovery/settings copy changes. No live provider tests or database migration were performed.

Final backend build/lint passed; the auth HTTP suite re-run after the final backend cleanup passed **20 tests**. Frontend full lint had zero errors and one unused import warning; the import was removed and the changed pages are checked separately. Real email receipt, Google login and responsive/authenticated browser verification remain pending. The audit report deliberately records the rest of Phase 1 as incomplete.

Continuation validation: backend build/lint and **19 suites / 193 tests** passed; frontend build/TypeScript/lint passed; **51** workspace checks and **55** isolated real PostgreSQL security checks passed. User-confirmed real SMTP email receipt; Google live login and full browser/mobile verification remain pending. `npm audit --omit=dev --audit-level=high`: zero vulnerabilities after compatible patches. SMS and authenticator MFA remain out of scope.
