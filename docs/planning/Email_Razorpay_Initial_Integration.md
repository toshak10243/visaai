# Business email and initial Razorpay integration

Implementation checkpoint: 10 December 2026. Countries remain Canada, Australia and Germany. Authenticator MFA is excluded at the client's request.

## Business email

Existing business notification events now independently queue email and in-app notifications according to each user's preferences. This covers the document-review, consultant-assignment and application/offer events already emitted by those modules, plus confirmed payments. Authentication emails retain their separate existing flow. This does not add reminders for events that no module currently emits.

The database outbox is written in the same transaction as the business change. A worker polls every 15 seconds, claims rows with database locks and a lease token, and records sanitized attempt results. It retries temporary failures with exponential delays, up to five attempts. Inactive, unverified, opted-out and reserved synthetic recipients are suppressed. Email contains a generic workspace update and an authenticated workspace link; no document attachment or OCR contents are sent.

Configure backend `.env`: `BUSINESS_EMAIL_ENABLED=true`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_SECURE`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM_NAME`, optional `MAIL_FROM_EMAIL`, and `FRONTEND_URL`. Production frontend links must use HTTPS. Never commit credentials. SMTP authentication was verified locally without sending a test message. A successful SMTP acceptance is not proof of inbox delivery; `/notifications` exposes the user's own delivery history and worker readiness. Delivery is at least once: a process crash after SMTP acceptance and before database confirmation can cause a retry despite stable message IDs. Bounce callbacks, provider delivery receipts and an administrative resend screen are not implemented.

## Razorpay

The old simulated plan-upgrade endpoint now returns 410. The browser requests a server-priced order, opens Standard Checkout and sends the callback for verification. The backend verifies signatures and retrieves the payment and order from Razorpay. Only a matching, captured INR payment against a paid order activates a plan. Webhook replays and repeated callbacks do not activate the same purchase twice. Ownership is checked on browser verification, reconciliation and history.

- Starter: INR 999 / 6 months.
- Pro: INR 1,999 / 30 months, with limited academic sessions and extra sessions paid separately.
- Both periods start when capture is confirmed; the academic period is not deferred until arrival.
- Repeated or conflicting captures are retained for support review rather than extending/downgrading the current plan silently. Legacy simulated paid memberships require manual reconciliation.

Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`. All three are required before checkout becomes available. Use test credentials in development; production rejects test keys. Configure a public HTTPS webhook URL ending `/api/v1/payments/webhook`, with `payment.captured` and `order.paid`. Use the same webhook secret locally. Configure merchant capture behavior and complete a real Razorpay test-mode payment/webhook round trip before enabling live sales. No real payment was initiated during this implementation; local credentials remain unconfigured and the checkout buttons are disabled.

Initial scope excludes automated refunds, refund/dispute webhook processing, invoices/tax calculation, financial reporting and comprehensive service entitlement enforcement. Refunds need manual reconciliation. Publish final page/session limits, service/refund terms and complete merchant onboarding before accepting live payments. This is platform-plan payment, not university tuition payment.

Provider references: [Standard Checkout integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) and [webhook validation](https://razorpay.com/docs/webhooks/validate-test/).

## Deployment and validation

Apply `backend/scripts/migrations/20261210-email-razorpay.sql` before deployment where TypeORM synchronization is disabled. It adds the outbox, delivery attempts, checkout records and plan period columns. Existing data is retained. No historical notification backfill is performed.

Validation performed:

- Backend build and 87 unit tests across 11 suites pass.
- Isolated PostgreSQL integration: 37 checks pass, with fake Razorpay responses and two local email captures. No external email or payment calls occur in that script. It covers pricing, ownership, signature validation, capture gating, replay safety, independent channel preferences, retries, expired lease recovery and private history.
- Existing consultant/notification regression: 178 checks pass with outbound mail disabled during that run.
- Desktop login, dashboard and plans inspected in Chrome; responsive plans and notifications inspected at 400px width. Fixed stale notification copy found during inspection.

These checks do not certify the complete mobile/desktop journey. Populated document review, mobile PDF preview and real authorized-document OCR benchmarking remain pending. No verified university fixtures were fabricated to fill empty catalogue screens.

Actual university submission, inbox synchronization, and loan/accommodation/SIM partner connections remain pending approved provider interfaces and accounts. They are not represented as connected integrations.
