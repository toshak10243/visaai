# AbroadOS development status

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
