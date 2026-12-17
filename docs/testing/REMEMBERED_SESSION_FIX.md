# Remembered session correction - 17 December 2026

The previous login UI default was unchecked. Google/email-verification session issuance also defaulted to nonpersistent, and remembered sessions shared a 24-hour idle limit despite a 30-day absolute cookie expiry. These code/configuration limits explain why a 30-day stay-signed-in expectation was not fulfilled; no claim is made that every historical logout had this cause.

Login defaults to remembered, with explicit false preserving standard session cookies. Google/verified-email issuance defaults to remembered. Separate AUTH_REMEMBER_IDLE_SECONDS defaults to 2592000, used consistently for creation, access activity and refresh rotation, bounded by fixed absolute expiry. Standard AUTH_IDLE_SECONDS stays 86400. Local/example configuration includes the new nonsecret setting. Existing sessions/history/security controls remain; no bulk extension or token persistence in browser localStorage.

Verification: backend/frontend builds and lint passed; focused authentication/cookie/idle-policy tests passed (31 tests). Synthetic persistent-browser restart evidence is recorded in results/remembered-browser.json. Complete backend regression: 41 suites / 421 tests passed. A synthetic Chromium persistent profile was closed and reopened successfully; the HttpOnly cookie retained more than 29 days, and remembered server idle expiry remained beyond one day after refresh. This is timestamp/persistence verification, not 30 days of elapsed real-time observation. No real email, OAuth provider or paid AI requests are used. Existing provider/production gates remain open.

Owner must sign in once using the new default preference. Old expired/revoked sessions are never resurrected. Remember-me has a fixed 30-day maximum, not a continuously renewed unlimited login; logout, credential changes, suspension, revocation and browser cookie removal may end it sooner.

Native restart initially reported an OCR readiness timeout; native OCR startup was retried, and final all-five-port, PostgreSQL and live ClamAV health checks passed with external generation disabled.
