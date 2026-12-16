# DigiAbroad rebrand - 17 December 2026

Owner authorized public presentation rebrand from AbroadOS to DigiAbroad, official domain https://digiabroad.com/. This is not a domain deployment or Phase 7 start.

## Delivered

Approved kit logos, web icons, Apple icons and manifest are under frontend/public/branding/digiabroad. Browser favicon and Apple file conventions use supplied originals; obsolete SVG icon removed. Full lockup, compact wordmark and standalone symbol retain intrinsic proportions and original colours. Navy/blue, Plus Jakarta Sans, white/light design system retained. Raster/upscaling limitations are recorded beside assets.

Shared auth/public legal navigation and role sidebars use approved assets. Existing public titles, account pages, plan checkout name, legal draft copy, interview notices, settings and report names use DigiAbroad. Root SEO/social metadata identifies DigiAbroad with the official metadata base. Manifest paths are root absolute, retain distinct maskable icons and use approved theme colours. Manifest integration does not add offline caching, push or native app deployment.

Security email subjects, sender defaults, branded HTML/footer and business-email signature are updated. Official-domain email logo has alt text; the image must be deployed before remote email clients can fetch it. Local sender display configuration was updated without publishing private configuration. Sender mailbox, SMTP credentials, OAuth redirects and authentication links are unchanged. Legacy queued mail and historical reports are not bulk rewritten.

Private document and visa reports embed a public symbol as a data URI and retain complete escaped values, original report disclaimers and authorization. No logo network request is needed to open these downloads. Report export injection tests still reject unescaped malicious content and assert the single approved embedded logo.

No schema, token issuer/audience, encryption context, database records, cookie, event, lock, storage or queue identifiers are renamed. Historical reports/planning and internal service/catalogue agent identifiers retain their historical names intentionally. Draft legal copy remains unapproved; no legal entity/contact/jurisdiction is invented. All deferred OCR/catalogue/visa/production gates remain open; paid external generation remains disabled.

## Verification

- Frontend production build/TypeScript, lint and 72 form/navigation checks passed.
- Backend production build/lint and complete 40 suites / 416 tests passed. Recovery mock subject updated to follow the public email subject; report injection expectation distinguishes the trusted static logo from untrusted HTML.
- Synthetic local role/navigation browser workflow: 17 route/role pairs, 136 viewport measurements over 360-1920px; no overflow, page errors, 5xx responses or scoped axe violations. See ../testing/results/digiabroad-navigation-browser.json. This is scoped automated evidence, not complete accessibility certification.
- Approved kit byte parity verified for 26 copied assets; all four manifest icon references resolve. Twelve live public-page/icon checks passed: ../testing/results/digiabroad-assets.json.
- Login and synthetic student dashboard screenshots visually inspected locally. Screenshots are ignored and not committed. Existing service health: frontend/backend/native OCR/Paddle/Hindi, PostgreSQL SELECT 1 and ClamAV PONG passed; external generation disabled.

Initial regression attempts exposed stale email-subject fixture and a report test that prohibited all image tags; these expectations were corrected while keeping recovery and HTML escaping assertions. First browser attempt checked metadata before client navigation settled; the final test waits for DigiAbroad metadata. Earlier failed attempts are not counted as passes.

## Open checks

Owner visual approval; remote email image availability/inbox rendering; deployed official-domain TLS/DNS/SEO; Apple/Android device and PWA installation verification remain pending. No production-readiness or universal acceptance claim. Phase 7 remains on hold.

## Complete integration follow-up - 17 December 2026

Continued forward from tested rebrand 524e3cc (based on 2f07dc1); no rollback of existing implementation. All 36 kit entries safely extracted into ignored local storage, image formats inspected, README treated as reference. No brand-board image is used as a logo. Added compact mobile-drawer mark, branded drawer heading, shared lockup in loading states, official-domain auth footer and explicit Open Graph logo image. Auth OTP/reset inherit the shared layout; planned services inherit the branded role shell.

Permanent identity added to root/frontend AGENTS, component guidelines, roadmap and development status, with PRODUCT_MEMORY/design system cross-references. Production DNS, Google OAuth credentials/callbacks, email infrastructure and existing localhost flow are unchanged. Future operator work is documented in ../design/DIGIABROAD_DOMAIN_CHECKLIST.md. Historical acceptance reports and all deferred research/security/production gates remain unchanged. No Phase 7 or paid generation.

Final frontend build/TypeScript, lint and 72 workspace checks passed. Live HTML Open Graph, manifest/favicon/Apple asset paths verified. Final synthetic role/mobile regression recorded in the current DigiAbroad browser evidence; the dialog-name expectation was updated to the branded heading. Desktop login/dashboard and mobile dashboard were visually inspected locally. Native stack remains running with clean ClamAV and external generation disabled. Backend business logic was unchanged in this follow-up; the previous 416-test pass is historical evidence, not a newly rerun result. Owner visual approval and real device/deployed-domain/email checks remain open.
