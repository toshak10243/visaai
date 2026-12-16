# Visa preparation operations

Phase 6 is a deterministic preparation tool, not an immigration decision or evidence-authenticity service. Start at **http://localhost:3000/visa-preparation** after signing in. University discovery cards can carry a published programme into this workflow. Manual study plans also work when catalogue data is incomplete.

## Local operation

Keep the existing native PostgreSQL, ClamAV and acceptance-local services. No Docker, AI key, SMS, payment, exchange-rate subscription or external generation is needed.

From the repository root, with the existing private `.env` configured:

```powershell
# Build before installing the additive schema / initial public rule records.
npm --prefix backend run build
node --env-file=.env backend/scripts/visa-local.cjs
python scripts/acceptance-local.py start
python scripts/acceptance-local.py status
```

The local installer rejects production/non-loopback database hosts. It applies `backend/scripts/migrations/20261216-visa-preparation.sql` and installs reviewed repository bundles only for countries without any existing bundle. It never overwrites staff revisions, resets student accounts, processes documents or refreshes verification dates. Deployments must apply the additive migration through their approved migration process; automatic schema synchronization is not a deployment strategy.

Existing scanner reboot/update commands remain in [ClamAV setup](../security/CLAMAV_LOCAL_SETUP.md). `acceptance-local.py` retains its existing restricted external-generation configuration. See its existing runbook for shutdown/restart; do not kill unrelated PostgreSQL or scanner processes.

## Student workflow

1. Create a study plan for Canada, Ireland, UAE (Dubai), Australia or UK. Select a published programme through discovery or enter a manual plan.
2. Review admission, nationality/residence, course duration, relevant exceptions and saved profile information. Empty/unknown information remains unknown.
3. Enter costs in their actual currency and period, including tuition already paid. Deposits belong within the paid tuition figure, not an additional subtraction. Copy a catalogue estimate only if the intake/year is compatible; confirm it against the actual offer/CAS.
4. Record each distinct funding asset once. Add sponsors and loan details; proposed/applied amounts are planning, not accepted available funds. Do not enter bank account numbers in the private asset reference.
5. Link only your current clean vault versions. Review/confirm extraction in the document workflow separately. Linking an upload never confirms it or changes the profile.
6. Save and run the assessment. Review each requirement, financial limitation, evidence gap, official source and next action. Review/manual outcomes are expected for unresolved applicant-specific conditions.
7. Reopen a saved case, compare immutable snapshots and download a private HTML report. Changing inputs requires a new assessment; old snapshots are labelled potentially outdated rather than rewritten.

The HTML report is an informational artifact. It omits raw OCR, complete profile data, account/asset identifiers and private owner names. Downloaded reports still contain financial amounts: store them privately and do not commit or share without authorization.

## Professional and admin workflow

Assigned consultants can load an assigned student UUID, inspect snapshots and append preparation remarks. Existing assignment/role checks apply. Remarks do not override an official rule or establish professional licensing.

Admins use **Manage visa rules**, load a revision as a JSON template, validate/save a new draft, preview against current planning inputs, record a source-review note, and explicitly attest review before publishing. Historical definitions and snapshots are immutable. Archive obsolete revisions deliberately. No remote code is accepted in conditions. Allowed condition operators and facts are bounded by `visa.model.ts`.

Rules retain official URLs, country/pathway/category scope, exceptions, source notes, verification/review dates and observation-validity dates. Repository data is [official-rule-bundles.json](official-rule-bundles.json); `python scripts/prepare-visa-rules.py` reproduces it without fetching websites or advancing dates. Review expiry makes calculation/rule coverage unavailable; a file regeneration does not renew it. Admin publication is a recorded human source review, not automated government validation.

Current source maintenance is manual. Automated immigration-source content-change monitoring is not connected to the Phase 5 programme-source monitor. Admins must check official sources and publish reviewed revisions; source review dates must not be silently renewed. This is an explicit operational limitation, not a claim of a working visa-source watcher.

## API and privacy

All endpoints are authenticated under `/api/v1/visa-preparation`, use existing throttling/origin/session controls and return private/no-store responses:

| Methods / path | Purpose |
| --- | --- |
| GET `context?programmeId=UUID`, `rules` | Saved bounded portfolio, clean document metadata, optional programme and published rule metadata |
| GET/POST `cases`; GET/PUT `cases/:id` | Owner drafts, assignment-aware reads, optimistic revisions |
| POST `cases/:id/assess`; GET `cases/:id/history` | Deterministic immutable results; identical substantive inputs deduplicate |
| GET `snapshots/:id`, `snapshots/:id/report` | Authorized historical result / minimized report |
| POST `snapshots/:id/reviews` | Assigned professional review note |
| GET/POST `management/rules` | Admin-only list / new immutable draft definition |
| POST `management/preview`; PUT `management/rules/:id/state` | Non-persisting impact preview / reviewed publication or archive |

Drafts, snapshots and professional remarks use the existing AES-GCM envelope with owner/context binding and compatible key custody. Database metadata/foreign keys remain ordinary operational metadata; do not describe the entire database as encrypted. Audit events contain IDs/revisions, not financial payloads. Existing retention/legal/backup/key-rotation gates remain open.

## Financial interpretation

All amounts enter as validated decimal strings and are computed in integer minor units. Different currencies stay separate. No approved dated FX feed is configured; INR holdings do not automatically satisfy CAD/EUR/AED/AUD/GBP requirements. No guessed conversions or historical rate carry-forward.

**Declared** funding is a planning statement. **Document-supported** funding additionally needs a matching current confirmed financial extraction, supported amount/currency and the appropriate evidence kind. Neither establishes genuine ownership, lawful access, continuous balances, bank acceptability or authority acceptance. Consequently **visa-accepted funding and its shortfall remain unknown pending evidence/admissibility review**. Planning gaps and the published subtotal versus declared same-currency gap are labelled separately. Sponsor income is not converted into available savings; loan sanction/disbursement and GIC purchase are not assumed from a proposal.

Supported calculations, manual pathways, sourced amounts and local verification are in [Phase 6 acceptance](../planning/PHASE6_ACCEPTANCE.md). No admission/visa probability, lending/GIC transaction or external submission is performed.

## Reproducible local verification

```powershell
node --env-file=.env scripts/check-visa.cjs
node --env-file=.env scripts/check-visa-browser.cjs
node --env-file=.env scripts/check-visa-admin-browser.cjs
```

Use the existing local browser-test dependencies for browser harnesses. These create disposable synthetic identities and clean up case/rule fixtures; identities are disabled afterward. They never use an owner password/document, send mail or navigate to government/provider sites. Run sequentially and respect existing login throttles. Only aggregate JSON results belong in Git; browser downloads/screenshots remain in ignored `.local-tools` storage.
