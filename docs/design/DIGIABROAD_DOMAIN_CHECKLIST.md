# DigiAbroad domain and provider branding checklist

Public identity is permanent; no DNS/provider changes were made by this integration.

Before production, the owner/operator must:

- Deploy approved public assets on https://digiabroad.com with TLS and verify email-logo URLs, icons, Open Graph previews and cache invalidation. No website deployment is asserted by local integration.
- Update Google OAuth consent-screen app name/logo, authorized domains, homepage, approved Terms/Privacy URLs and support contact in the existing project. Submit any required Google verification using real legal details. Do not create a replacement client merely for renaming.
- Add exact approved production JavaScript origins and backend callback URI in Google Cloud, then configure existing FRONTEND_URL/callback/origin settings for the actual production architecture. Preserve localhost origins/callbacks for local development. Never guess a backend hostname or disable state/PKCE/cookie controls.
- Verify authenticated account linking, first signup/consent, cancellation and session-cookie behaviour on the approved domain. Existing owner OAuth acceptance stays open.
- Configure an authorized sender and SPF/DKIM/DMARC with the email operator before using a new domain mailbox. This change only updates display branding; SMTP credentials/mailbox and infrastructure are not replaced.
- Validate Apple/PWA installation and maskable safe areas on real devices. No service worker/offline support or native app release is implied by icons/manifest.
- Obtain client/legal approval of policies and legal identity/contact/retention before lifting the existing public production registration restriction.

Raster assets are approved derivatives, not vector originals. Owner visual approval and all earlier research/security/production acceptance gates remain open. No Phase 7 or paid generation is authorized.
