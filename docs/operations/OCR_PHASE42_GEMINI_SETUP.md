# Phase 4.2 local OCR and approved synthetic Gemini operations

Automatic external fallback remains off. Local extraction needs no paid key. Preserve existing ignored `.env`; never print or commit its contents. Native development needs no Docker.

## Local services

Start PostgreSQL and the normal backend/frontend commands. From repository root, after a reboot:

```powershell
./scripts/clamav-local.ps1 Update
./scripts/clamav-local.ps1 Start
./scripts/clamav-local.ps1 Status
python scripts/ocr-local.py start
python scripts/ocr-local.py status
```

The helper starts native RapidOCR on loopback 8000, isolated Paddle English on 8001 and Hindi on 8002 when the existing local runtimes are available. It stores private logs/process IDs in ignored `.local-tools/ocr-runtime`. `python scripts/ocr-local.py stop` stops only verified helper-owned processes. It does not install a Windows service, provide production monitoring or bound total process memory. Daily ClamAV updates remain necessary; unscanned bypass must remain disabled. Existing isolated runtime installation is documented in Phase 4.1 operations; do not reinstall global Python or remove RapidOCR.

Apply version-controlled additive migrations using the existing backend migration runner before startup. The four 20261215 OCR migrations add language hints, encrypted suggestions, token metadata, receipt reconciliation and a stable approval reference. They do not rewrite extraction payloads. Startup now checks these required tables/columns. Use configured backups and operator review for production migrations; local application is not a production rollout.

## Provider configuration and scope

The owner configured `GEMINI_API_KEY` and `GEMINI_MODEL` locally. Model `gemini-3.5-flash-lite` metadata and image/structured-output support were verified on 15 December 2026. Never place the key in NEXT_PUBLIC variables, browser code, logs, screenshots or chat. Exposed-key rotation remains an explicit acceptance gate.

Keep these defaults:

```dotenv
OCR_AI_FALLBACK_ENABLED=false
OCR_AI_LIVE_APPROVED=false
OCR_AI_SYNTHETIC_ONLY=true
OCR_AI_TEST_OWNER_IDS=
OCR_AI_REQUIRE_CONSENT=true
```

Owner-approved synthetic test allowance is **lifetime US$0.25 / 20 generation requests**, not a recurring daily allowance. All admissions with approval reference `owner-20261215-ocr-synthetic-025` count across pricing/model versions; changing configuration cannot reset it. Lower daily/monthly ceilings are honored. Last aggregate: 13 admitted, four succeeded, nine uncertain, US$0.21342130 accounted. Do not infer additional approval from a remaining budget. No further live calls are needed for the delivered evidence.

A future separately authorized synthetic run requires temporary process-local live flag and a specific disposable synthetic owner's UUID, current clean version, explicit version-bound consent and available reservation. Production always rejects live dispatch. Never add real student IDs to the test allowlist or persist enabled defaults. Restore false/empty values and restart the backend after testing. This was done after current live verification.

Model/pricing selection is pinned, not discovered and selected automatically. Standard rate reviewed: US$0.30/M input and US$2.50/M output, including thinking usage. Cache discounts/invoices are not independently reconciled. Requests have fixed HTTPS host, no redirects/tools/automatic retries, 15-second total timeout, bounded excerpt/crop and strict schema/evidence validation. Unknown delivery retains the maximum reservation. Do not manually zero it: the offline reconciliation method requires an active administrator and a provider billing receipt digest, grace period and amount no greater than reserved; this workflow has only synthetic database verification so far.

## Verification commands and evidence

Offline preflight from `ai-service`:

```powershell
$env:PYTHONPATH=".packages;$PWD"
python scripts/gemini_preflight.py
```

`--discover-models` explicitly performs bounded authenticated metadata requests with no documents/generation. A listed model alone does not prove successful inference. Synthetic live calls were separately approved and recorded in [acceptance](../planning/PHASE42_ACCEPTANCE.md). Read-only root aggregate command: `node --env-file=.env backend/scripts/report-ocr-approval.cjs`. It exports aggregate counters only.

The browser harness uses an ignored local Playwright runtime and existing Chromium. Run `node --env-file=.env scripts/browser-phase42.cjs` from root for local synthetic checks; do not set its optional Gemini test flag absent an appropriate temporary owner allowlist and remaining approved cap. It creates disposable accounts, disables them afterward, sends no emails and stores private screenshots only under ignored `.local-tools`. It is not a production end-to-end load tool.

## Primary sources reviewed 15 December 2026

[Model metadata API](https://ai.google.dev/api/models), [configured model](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite), [structured output](https://ai.google.dev/gemini-api/docs/structured-output), [thinking configuration](https://ai.google.dev/gemini-api/docs/thinking), [pricing](https://ai.google.dev/gemini-api/docs/pricing), [terms](https://ai.google.dev/gemini-api/terms).

Recheck model/account availability, paid/free processing terms, age/region restrictions, retention and actual prices before any expansion. Draft product policies do not authorize sensitive real-document transfer. Real-data approval, provider billing reconciliation, shared storage and staged capacity remain open.


## Phase 4.3 superseding test authorization

The owner later approved a separate additional USD 0.40 / 100 synthetic generation requests. Its stable approval reference is `owner-20261215-phase43-040`; the earlier ledger is never reset. Normal app acceptance remains local-only. The explicit harness `backend/scripts/smoke-gemini-phase43.cjs` temporarily enables only its disposable synthetic owner in its own process; no real owner identity is allowlisted. Current evidence/limits: [Phase 4.3 report](../planning/PHASE43_FINAL_ACCEPTANCE.md) and `backend/scripts/report-phase43-gemini.cjs`. Do not infer further generation needs from unused budget or enable billing. Root `.env` remains private and uncommitted.
