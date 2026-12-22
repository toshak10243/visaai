# Owner-assisted real-document OCR acceptance

## Phase 4.4 current workflow

The first authorized resume test exposed a legacy preparation export/classification defect. See [the corrective report and retest instructions](../planning/PHASE43_REPORT_EXPORT_FIX.md). Preparation now links **Review extracted details** to the modern workspace; download a fresh report because previously downloaded HTML does not update. The owner subsequently verified major searchable-resume checks; broader real-document acceptance remains pending. Do not populate machine readings from expected answers or automatically import them into profiles.

The local application stays at **http://localhost:3000/documents**. Normal app/worker external generation remains disabled even when the ignored environment contains Gemini credentials. Historical separately authorized synthetic requests remain in `docs/testing/results/phase43-gemini-ledger.json`; Phase 4.4 has no new generation evidence. The existing authorized owner resume and academic image are development regressions. A representative independent private held-out set is still missing; final OCR closure remains pending.

1. Sign in with the existing owner account. Upload only documents you are authorized to use. Do not send passports or bank statements through chat or GitHub.
2. Choose the closest category as a hint. **Automatically extract information after the security scan** is selected for new uploads; it requests local processing only under existing limits. Open **Extraction & review** and wait for the result. If disabled or AUTO_BLOCKED, use **Extract information** to see the current restriction/retry. Language routing is automatic within supported local models; a manual Hindi override remains optional. Scan failures stay quarantined; never bypass them.
3. Compare every important field against the original, including nested education/employment records, tables, alternative readings, missing-field and consistency findings. DOCX text/tables are logical blocks; embedded raster images have private image previews rather than invented Word pagination.
4. Save corrections as a draft. The review category is saved separately from the original machine category; it does not rerun extraction or verify authenticity. Confirm only checked information; request expert review as required. Explicit profile reconciliation is a separate user action and does not import whole records automatically.
5. Capture each clean version privately before parser tuning. Keep development cases separate from an untouched held-out set. Include readable and difficult examples across passports, school/semester marksheets, degrees/transcripts, resumes, English reports, employment, bank/loan/fee documents, offer/immigration documents, Hindi/mixed language, mobile images, searchable/scanned/mixed PDFs and embedded-image Word files.

Private annotation commands run at repository root:

```powershell
# Replace DOCUMENT_UUID / CASE_UUID with the local document/case identifiers.
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs capture DOCUMENT_UUID --authorized
# Capture a separate untouched evaluation case instead:
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs capture DOCUMENT_UUID --authorized --heldout
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs edit CASE_UUID
```

Open the private annotation file path returned by `edit` in a local editor. For each printed scalar set `reviewed=true`, `critical` explicitly and `expected` to the correct canonical value. An OCR omission must still have the printed expected value; use null only for genuinely absent information. Add omitted field/record/cell paths manually. `classification.document` can score the original machine category. Record unsupported regions/layouts explicitly. Never copy the OCR output as ground truth. Table and nested-record indices need manual alignment.

```powershell
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs score CASE_UUID
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs report CASE_UUID
# Close the editor/viewer, then remove temporary plaintext exports:
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs seal CASE_UUID
```

Cases, expected values, errors and reports remain encrypted under ignored restricted `.local-tools/ocr-acceptance`. Editor/report scratch files are private plaintext until sealed; filesystem/backup retention remains an operational policy dependency. Do not commit these files or screenshots. Supply only case UUIDs when requesting a reproducible fix. A held-out case must not be used for tuning; explicit `promote CASE_UUID --authorized` reclassifies it as development and requires a fresh independent evaluation replacement. Metrics report critical-field matches, missing values, table-cell matches and saved pipeline time; sparse annotations do not establish full-document accuracy or a universal percentage.

### Phase 4.3 local operation additions

`python scripts/acceptance-local.py start|status|stop|restart` remains the exact stack interface described below. Startup now owns a project-local scanner watcher: daily definition-update attempts with cooldown, availability/freshness checks and guarded restart. Stop terminates the owned watcher before stopping ClamAV. It is not installed as a Windows service and does not auto-start after PC reboot. After reboot, run `start`. Scanner freshness is also checked before releasing new uploads; stale/unavailable definitions retain quarantine.

```powershell
# Standalone bounded scanner health/update check, if the stack watcher is stopped:
python scripts/scanner-watch.py once
# Optional foreground supervision; stop with Ctrl+C before stopping ClamAV:
python scripts/scanner-watch.py run
# Read-only OAuth start/state/PKCE checks, no provider sign-in:
node --env-file=.env backend/scripts/check-google-local.cjs
# Read-only preserved approval ledger:
node --env-file=.env backend/scripts/report-phase43-gemini.cjs
```

Spawned Windows OCR/preview workers now install per-child Job Object limits (default 3072 MiB committed memory, 50% CPU hard cap). Pixel/page/time/response limits and global serial OCR queue remain. This is not a filesystem/network sandbox or a 10,000-user capacity certification. Deployment-wide resource budgets remain open.

An authorized local database/vault recovery drill is available via `node --env-file=.env backend/scripts/ocr-recovery-local.cjs --authorized`. It writes a private encrypted logical backup, restores only a newly created isolated database, verifies data/files/keys/ledger and drops only that temporary restore database. It never overwrites the working database. This requires local create-database privilege, installed PostgreSQL tools, bounded inventory and existing encryption keys. It is not an off-host/PITR disaster recovery claim.

Google callback testing reached `LINK_REQUIRED` for the existing unlinked account. Sign in with the existing password, open **http://localhost:3000/settings/security**, authorize linking with the current password, then complete Google. Matching email alone never links accounts. Successful linked login/logout remains owner verification until completed; generic callback failures log fixed categories only, without codes, tokens, email addresses or provider bodies.

15 December 2026. Commit `1ef929c` is accepted only as a substantial intermediate milestone. Phase 5 remains on hold. This workflow prepares local testing; no owner-provided real documents have yet been evaluated and no real accuracy result is claimed.

## Local URL and startup

Open **http://localhost:3000/documents** and sign in with the existing owner/demo student account. Existing passwords have not been reset. Frontend 3000, backend 4000, native RapidOCR 8000, isolated English Paddle 8001, isolated Hindi Paddle 8002, PostgreSQL 5432 and ClamAV 3310. Redis is an existing shared Windows service; document jobs use PostgreSQL.

All commands below run in PowerShell at repository root:

```powershell
Set-Location 'C:\Users\Toshak Sharma\Saas Softwares\visaai-platform'
# Build only after source changes; existing dependencies/runtimes must be installed.
npm --prefix backend run build
npm --prefix frontend run build
# Update definitions daily; respect FreshClam cooldown if an update fails.
./scripts/clamav-local.ps1 Update
python scripts/acceptance-local.py start
python scripts/acceptance-local.py status
```

Exact shutdown and restart commands:

```powershell
python scripts/acceptance-local.py stop
python scripts/acceptance-local.py start
# Or stop/start the project stack in one command:
python scripts/acceptance-local.py restart
```

The helper verifies repository cwd/entry before stopping app processes. It stops only repository frontend/backend, helper-owned OCR workers and project-managed ClamAV. Shared PostgreSQL/Redis services are deliberately left running. If a complete machine-local shutdown is intended and no other app uses them, an authorized Windows PowerShell session can additionally run `Stop-Service postgresql-x64-18` and `Stop-Service Redis`; startup equivalents are `Start-Service postgresql-x64-18` and `Start-Service Redis`. Starting stopped Windows services may require owner/admin service permissions. No service installation or Docker is performed.

Cold ClamAV loading can take time; start/restart waits up to approximately one minute for PONG. If it reports loading, leave the scanner running and rerun status. Do not disable scanning. An unrelated process owning a required port is a blocker; the helper will not kill it. The helper is a local convenience, not a Windows service or production supervisor.

Individual probes/recovery:

```powershell
./scripts/clamav-local.ps1 Status
python scripts/ocr-local.py status
node --env-file=.env backend/scripts/check-clamav.cjs
# Only when individually stopped:
./scripts/clamav-local.ps1 Start
python scripts/ocr-local.py start --acceptance
```

Status checks real HTTP responses, private service-key authorization, ClamAV PONG and a PostgreSQL SELECT 1. Backend is bound to 127.0.0.1 in local acceptance mode; the frontend start command is also loopback-only. Backend processes must have LOCAL_OCR_ACCEPTANCE=true, live flag=false, no test-owner allowlist and empty Gemini/OpenAI keys. The launcher enforces these regardless of credentials retained securely in ignored .env. Python provider dispatch and backend Gemini dispatch additionally reject local acceptance mode before transport. No paid generation is authorized. Automatic fallback remains false; do not re-enable flags for real samples.

## Owner document workflow

1. Use only documents you own or have explicit authorization to evaluate. Prefer redacted copies where practical. Decide **development** versus **held-out evaluation** before tuning; keep that decision and authorization reference private. A sample used to fix a parser can never later be called independent evaluation.
2. Upload the file at `/documents`, selecting the right registry type. Wait for the actual clean security scan. Rejected/quarantined/unreadable files must not bypass it.
3. Open **Extraction & review**. Select printed language (Hindi when appropriate) and **Extract information**. Unsupported/uncertain layouts remain review-required. Local routing uses RapidOCR and selective private Paddle; a direct-text PDF does not require a second redundant OCR call.
4. Compare original page/zoom with scalar fields, nested resume education/jobs, supported tables, alternative candidates, source evidence and validation findings. Select the newest extraction before capturing an acceptance case. DOCX is text/table extraction, not a rendered-page fidelity guarantee. Bank identifiers remain masked where supported; lack of an identifier in review is not automatically an OCR error.
5. Do not use **Apply this field to selected record** during baseline measurement. Student drafts/corrections and expert decisions remain separate from original machine output. Confirmation does not automatically import data; explicit profile reconciliation is separately authorized by the student. No test helper writes profile or document records.
6. Copy the document UUID from `/documents/DOCUMENT_UUID/review`. Capture its latest current clean extraction with the private local utility:

```powershell
$documentId='paste-document-UUID-here'
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs capture $documentId --authorized --heldout
# Development samples: omit --heldout.
# A terminal failed/cancelled job with no readable result can be recorded explicitly:
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs capture $documentId --authorized --failed
```

This is a privileged local operator utility using the configured DB/encryption keys, not a new public API or a substitute for application authorization. It reads only the explicitly selected current clean document, never bulk-processes historical files, never invokes a provider and never writes the database. It captures the original encrypted-result hash, document hash, version, job metadata and immutable machine readings. Same document hashes cannot silently cross splits, including reuploads.

## Private annotations and metrics

The capture command returns a pseudonymous case UUID. All artifacts stay under ignored `.local-tools/ocr-acceptance`. AES-GCM encrypted cases use existing document key compatibility and separate acceptance context. The utility restricts the new directory to the current Windows user (or mode 0700 on POSIX); privileged administrators/compromised local accounts are outside that protection. Never move private files into docs/testing, screenshots, Git, shared drives or chat.

```powershell
$caseId='paste-returned-case-UUID-here'
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs edit $caseId
code ".local-tools/ocr-acceptance/$caseId.annotations.json"
# After saving owner-reviewed expectations:
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs score $caseId
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs report $caseId
code ".local-tools/ocr-acceptance/$caseId.report.json"
# Remove explicitly generated readable scratch files after inspection:
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs seal $caseId
```

`edit` is deliberately explicit: the scratch annotation file is readable plaintext inside the restricted ignored folder. `report` likewise exports a private readable report. These are not claimed encrypted while open in an editor, and editor history/backups must remain private. `score` seals annotations/report history and removes the annotation scratch file. `seal` discards any remaining annotation scratch edits as well as the report export; save/score before using it. It does not securely erase OS/editor backups. Do not synchronize this directory externally.

Every entry starts **reviewed=false**, expected=null, critical=false. Read the original and set reviewed=true only after supplying ground truth. Set critical=true for important identity/academic/financial fields. A non-null expected value means it should be extracted; **null explicitly means genuinely absent**, not unchecked or unreadable. Add paths for omitted data:

- `fields.fullName`, `fields.dateOfBirth`, `fields.obtainedMarks` etc. (use exact schema key).
- `resume.education.0.organization`, `resume.employment.1.startMonth` etc.
- `tables.0.rows.0.cells.1` for a manually aligned cell. Annotate every relevant cell, including omitted rows, to claim whole-table coverage; do not let indices hide shifted columns/records.
- `unsupportedLayouts`: private notes such as area, page, expected structure and reproducible problem. Leave unreadable/unscorable regions unreviewed and explain why. They are excluded, not silently counted correct.

Scoring uses **original machine readings**, never student corrections, best-of-alternatives or an edited profile. It records exact/whitespace-normalized matches, incorrect values, missing present values, incorrectly filled absent values, critical-field accuracy, annotated table/nested-value accuracy, known-absent field detection, denominators and unreviewed count. Numeric units, case, ambiguous dates and decimals are not normalized away. Missing detection is explicitly defined on owner-annotated absent scalar fields; it is not universal completeness recall. Zero denominators are null/unknown, never 100%.

Saved processing time and queue-plus-processing time are separate. New pipeline duration includes selective secondary comparison; historical pre-fix duration may cover primary extraction only. Queue-plus-processing includes waiting/retries and is not pure engine latency. Failed/cancelled cases have no fabricated OCR payload or processing time and score expected present values as missing. Original result/file versions and score revisions remain preserved.

For stronger independence, have an authorized person prepare ground truth without viewing OCR, freeze held-out examples before any parser edits and keep parser developers away from those examples. This tool enforces hash-based split separation but cannot prove human blinding or representative sampling. Report each document and actual annotation denominators, not an inflated universal accuracy percentage.

## Reproducible failures and promotion

Use development samples for diagnosis first. Record engine/language, document version, case UUID, page/field/table path and expected-versus-actual in the private case; do not paste sensitive content into GitHub issues/logs. Supply a redacted authorized reproduction when practical. No new real-data parser fix is claimed until such a sample exists.

If an evaluation sample must be used for tuning, explicitly retire it from held-out status:

```powershell
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs promote $caseId --authorized
```

This appends a promotion event and keeps historical reports labelled with their original split. All future reports are development; the same hash cannot be silently recaptured as held-out. Replacement independent samples are required.

## Backup, plans and operational limits

```powershell
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs backup
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs plans
# Optional bounded plan for the authorized user's UUID:
node --env-file=.env backend/scripts/ocr-owner-acceptance.cjs plans 'owner-UUID'
```

Backup copies only encrypted case files into a restricted local backup directory and verifies hashes plus decryptability on restore-read. It excludes readable scratch files. Existing encryption keys are required for recovery and must be backed up separately through approved private key custody. This is **not** full application DB/storage backup or disaster-recovery validation. No production DB restore or key rotation occurred.

Query probes use a read-only transaction, five-second statement limit, one-second lock limit and bounded owner result/job SELECTs with EXPLAIN ANALYZE/BUFFERS. Plans stay private and cannot prove representative cardinality or production performance. Disk saturation, streaming, multi-host locks, backup consistency, storage IAM, distributed limits and staging remain open.

## Nine uncertain Gemini attempts: offline investigation

No new provider request was made. Retained evidence categorizes nine admissions as: **four schema-configuration failures** (two generic, two enum/format), **one other HTTP 400**, **one HTTP 503**, **three without a retained diagnostic code**. Exact causes of those first three cannot be reconstructed honestly. Schema compatibility was corrected before the four previously successful requests; this is historical evidence, not a new live retest. HTTP 503 supports temporary unavailability, not a permanent provider defect.

The read-only audit fingerprints existing ledger rows. Counts remain four successes + nine uncertain; successful standard-rate estimate US$0.00272410, uncertain hold US$0.21069720, total accounted US$0.21342130. No reservations were cleared, refunded, reconciled or reset. UNCERTAIN does not establish that a request was billed; actual billing evidence is needed for authorized reconciliation. [Offline aggregate audit](../testing/results/phase42-uncertain-offline-audit.json).

## Owner-dependent gates

Academic image retest: [academic correction report](../planning/PHASE43_ACADEMIC_ACCEPTANCE.md). The existing authorized marksheet has a fresh unconfirmed result; no re-upload is needed. Review each field and subject cell against the original, then inspect a fresh preparation download. Calculated sums are separate from printed values, and percentage requires a supported maximum basis. Student corrections do not certify issuer authenticity or create official eligibility rules.

Resume review follow-up: [layout and structured corrections report](../planning/PHASE43_RESUME_REVIEW_FIX.md). The authorized sample is reprocessed and awaiting owner review. Open preparation, select the existing document, choose Review extracted details and download a fresh report. Save structured corrections separately; confirm only after comparing original evidence. A pending review can be withdrawn with reason and revision checks; prior events remain preserved. No unconfirmed extraction is an authoritative profile or future interview input.

Authorized representative samples and independently prepared ground truth are still needed. Client-approved legal policies, exposed-key rotation, real-device/assistive-tech checks, Google OAuth, representative DB plans, full backup/restore/key custody, production infrastructure, S3/shared storage, automated scanner supervision and staged 10,000-user testing remain open. No official issuer authenticity, universal accuracy or production readiness is claimed. Phase 5 has not started.
> Phase 6.6.2 current local URL: **http://localhost:3001/documents**. Check `python scripts/acceptance-local.py status --frontend-port 3001` first. Start/restart/stop accept the same explicit port option; port3000 belongs to another repository this session. Preserve all privacy/authorization requirements below. No new real document was read or indexed during Phase6.6.2. [Latest acceptance and limitations](../planning/PHASE662_ACCEPTANCE.md).
