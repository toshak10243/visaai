# Local authentication environment

Runtime authority: `backend/.env`. Root `.env` is an ignored local convenience mirror. Frontend public configuration belongs in `frontend/.env.local`; never put SMTP, database, private JWT or auth encryption keys there. Actual supplied credentials were written only to ignored local files and are not reproduced here.

## Configured locally

- Existing PostgreSQL host/database/user retained; supplied password configured and connection verified by migrations/tests.
- Supplied SMTP settings mapped from `SMTP_HOST/PORT/USER/PASS` into runtime `MAIL_HOST/PORT/USER/PASS`. Gmail port 587 uses STARTTLS with TLS required. `MAIL_FROM_EMAIL` is the authenticated sender, not the test recipient.
- Real random independent 32-byte hex secrets generated locally for `AUTH_OTP_HMAC_KEY` and `AUTH_MAIL_ENCRYPTION_KEY`. Keep them outside Git and back them up securely. Replacing the HMAC key invalidates pending codes; replacing the mail key without draining/re-encrypting jobs makes pending payloads unreadable.
- Existing JWT signing keys and private-document encryption keys preserved. Do not regenerate document keys as part of an auth setup.
- Redis loopback settings configured and connectivity verified. It is optional for this PostgreSQL-based auth design.
- `AUTH_EMAIL_ENABLED=true` enables the auth mail worker. Business notification delivery remains a separate setting.
- `DEMO_STUDENT_EMAIL` selects the user's existing local demonstration account; seed tools do not replace its password. Old demo access is disabled while records are preserved.
- Google credentials remain pending user setup; callback is `/api/v1/auth/google/callback`, not `/auth/google/callback` without the API prefix.
- Draft policy versions are `2026-12-14-draft1`, `LEGAL_POLICIES_APPROVED=false`. Development signup is allowed with explicit draft acceptance; public production signup is blocked.

## Auth settings

| Setting | Default / meaning |
| --- | --- |
| `FRONTEND_URL` | `http://localhost:3000`; use one consistent browser origin. Production requires HTTPS. |
| `AUTH_JWT_ISSUER` / `AUTH_JWT_AUDIENCE` | `abroados-api` / `abroados-web`; must match issuance/verification. |
| `AUTH_ACCESS_SECONDS` | 900 |
| `AUTH_SESSION_SECONDS` | 86400 absolute standard lifetime; session cookie. |
| `AUTH_REMEMBER_SECONDS` | 2592000 absolute remembered lifetime; persistent cookie. |
| `AUTH_IDLE_SECONDS` | 86400; clamped to absolute lifetime. |
| `AUTH_OTP_SECONDS` | 600 |
| `AUTH_OTP_COOLDOWN_SECONDS` | 60 |
| `AUTH_OTP_MAX_ATTEMPTS` | 5; runtime caps attempts at five. |
| `AUTH_PASSWORD_BREACH_CHECK` | Optional in development; production always uses padded k-anonymity Pwned Passwords range screening and fails closed on outage. No raw password or full digest is sent. |
| `TERMS_VERSION` / `PRIVACY_VERSION` | Match reviewed deployed document versions; stale client acceptance is rejected. |
| `LEGAL_POLICIES_APPROVED` | Must remain false while content is draft. Approved publication also requires replacing the draft pages/content consistently. |

The old `JWT_ACCESS_EXPIRES`/`JWT_REFRESH_EXPIRES` example variables are superseded by the effective `AUTH_*_SECONDS` policies for the new session implementation. Do not assume unused legacy variables change runtime behaviour.

## Run without Docker

With PostgreSQL running, from `backend`:

```powershell
node --env-file=.env scripts/migrate-auth.cjs
npm run build
npm run start:dev
```

From `frontend`:

```powershell
npm run dev
```

Use `http://localhost:3000/login`. Backend is `http://localhost:4000/api/v1`. Python AI, SMS and Docker are not required for authentication. Production must use controlled additive migrations, secret storage, HTTPS and the reviewed deployment settings; do not copy local credentials to a public deployment.

## Checks

```powershell
# backend
npm run test -- --runInBand
node --env-file=.env scripts/smoke-auth-security.cjs
npm run build
npm run lint
# frontend
npm run build
npm run lint
npm run test:workspace
```

The PostgreSQL script creates and removes only a uniquely named temporary test schema. Unit/API tests use controlled providers; they never prove real inbox delivery. Real SMTP tests were sent only to authorized supplied mailboxes. SMTP acceptance, actual receipt, OTP consumption and live Google login are separate observations.

## Credential rotation after previously shared configuration

The owner should revoke the previously shared Gmail app password, issue a new app password and replace MAIL_PASS in both ignored local env copies; restart the mail worker and confirm one authorized inbox delivery. Rotate the shared PostgreSQL password in the database and local environment together during a controlled maintenance window. For the OAuth client, rotate its secret in Google Cloud, update both local env copies and verify login before retiring the old secret. Never commit the downloaded client JSON. Do not silently rotate JWT or document encryption keys: those require an explicit migration and backup plan. No external credential was rotated by this batch.
