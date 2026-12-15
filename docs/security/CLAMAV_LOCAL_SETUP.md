# Live local ClamAV - native Windows operations

Phase 3 local security verification only. No Docker, paid antivirus API, Windows service installation or firewall opening. Existing application files, encryption keys and UI are preserved. Production operations and the eight earlier acceptance gates remain open.

## Installation choice and provenance

Windows x64 was detected. No ClamD/FreshClam installation was found; WSL exists but only the Docker-managed distribution was registered. Docker exists but was not used. The simplest project-local option is the official Windows x64 portable LTS package, installed under ignored `.local-tools/clamav/`. It does not require administrator privileges or system PATH changes.

Verified package: `clamav-1.4.7.win.x64.zip`, downloaded from the [official release page](https://www.clamav.net/downloads). Its detached signature was verified with the Cisco Talos public key linked by the [official installation guide](https://docs.clamav.net/manual/Installing.html#verifying-clamavnet-downloads-with-gpg). Fingerprint: `5BAD CA26 65EF 59DC F8A2 3D8B 707F 0DB4 8083 6771`. GPG reported a good signature. The key was obtained over HTTPS from official documentation; it was not independently certified through an out-of-band trust channel. Never execute an archive when signature verification fails.

Reinstallation in PowerShell from repository root (recheck supported releases before upgrading):

```powershell
New-Item -ItemType Directory -Path '.local-tools/clamav/gnupg' -Force
curl.exe --fail --location --proto '=https' --output '.local-tools/clamav/clamav-1.4.7.win.x64.zip' 'https://www.clamav.net/downloads/production/clamav-1.4.7.win.x64.zip'
curl.exe --fail --location --proto '=https' --output '.local-tools/clamav/clamav-1.4.7.win.x64.zip.sig' 'https://www.clamav.net/downloads/production/clamav-1.4.7.win.x64.zip.sig'
curl.exe --fail --location --proto '=https' --output '.local-tools/clamav/cisco-talos.gpg' 'https://raw.githubusercontent.com/Cisco-Talos/clamav-documentation/main/src/manual/cisco-talos.gpg'
& 'C:/Program Files/Git/usr/bin/gpg.exe' --homedir '.local-tools/clamav/gnupg' --batch --import '.local-tools/clamav/cisco-talos.gpg'
& 'C:/Program Files/Git/usr/bin/gpg.exe' --homedir '.local-tools/clamav/gnupg' --batch --verify '.local-tools/clamav/clamav-1.4.7.win.x64.zip.sig' '.local-tools/clamav/clamav-1.4.7.win.x64.zip'
if ($LASTEXITCODE -ne 0) { throw 'Signature verification failed; stop.' }
Expand-Archive -LiteralPath '.local-tools/clamav/clamav-1.4.7.win.x64.zip' -DestinationPath '.local-tools/clamav'
```

GPG is bundled with this machine's Git installation; another machine may need an approved GnuPG installation. Downloads/binaries/definitions/logs are ignored by Git. The scripts do not install services or alter execution policy; if organizational policy prohibits script execution, ask the administrator to approve the script rather than changing policy globally.

## Configure, update and start

```powershell
./scripts/clamav-local.ps1 Configure
./scripts/clamav-local.ps1 Update
./scripts/clamav-local.ps1 Start
./scripts/clamav-local.ps1 Status
```

`Configure` writes only project-local configs. `Update` runs real FreshClam against `database.clamav.net`, with database verification enabled. Let the initial main/daily/bytecode download finish before starting ClamD. Respect CDN cooldowns/HTTP 429/403; do not aggressively retry, use random mirrors or disable signature validation. `Start` uses a hidden managed process, not a visible console window. Initial signature loading may take minutes. A listening socket alone does not prove readiness: the probe must return `PONG` and the actual engine/database version.

Application configuration in the existing ignored root and backend `.env`:

```dotenv
CLAMAV_HOST=127.0.0.1
CLAMAV_PORT=3310
DOCUMENT_SCAN_TIMEOUT_MS=30000
DOCUMENT_ALLOW_UNSCANNED_DEVELOPMENT=false
```

No credential or document key changes. Restart the backend after changing env. Keep the existing private Python inspection service running on loopback with the matching existing internal service key; a clean virus scan alone does not replace structural parsing.

ClamD listens only on IPv4 loopback, not `0.0.0.0` or a LAN interface. The [ClamD TCP protocol](https://docs.clamav.net/manual/Usage/ClamdProtocol.html) has no built-in authentication: never expose this listener publicly. Local loopback is not an isolation boundary against other processes running on the same host. No firewall rule is created. Host ACL validation remains open.

Limits: 25 MiB input stream/file, 100 MiB expanded scan, 1000 contained files, recursion 16, two scanner threads, queue eight, 20-second engine scan budget. Exceeding scan limits is flagged instead of knowingly releasing a partially scanned file. App inactivity timeout is 30 seconds and queue leases remain 90 seconds. Large-file throughput/memory and production tuning are unverified. `FailIfCvdOlderThan 7` refuses startup with old daily definitions; it is not a substitute for update scheduling/monitoring. Self-check every ten minutes detects changed definitions.

## Routine operation and recovery

Run `Update` at least daily during development; preferably twice daily while actively serving uploads. The one-shot helper does not create a scheduled task, autostart service or guaranteed updater daemon. Production needs supervised daemon/update scheduling, restart policy and freshness/queue/error monitoring. After Windows reboot run Update/Start and restart application services as needed.

```powershell
./scripts/clamav-local.ps1 Update
node --env-file=backend/.env backend/scripts/check-clamav.cjs
./scripts/clamav-local.ps1 Stop
./scripts/clamav-local.ps1 Start
```

The Stop command checks recorded PID, executable path and exact project config before stopping anything. It refuses unrelated processes. Update failures, unavailable scanner or private parser failures must retain encrypted quarantine and deny preview/download/OCR. Pending jobs use bounded backoff; exhausted jobs become SCAN_FAILED. Once services are healthy, the authenticated student can use the existing Retry security check action. It requeues only eligible owned SCAN_FAILED versions. REJECTED malware files are not retried into acceptance; upload a new clean replacement. Do not blanket-update all states to READY or run direct SQL to bypass security. Previously released clean versions remain accessible while an unsuccessful replacement remains inaccessible.

Inspect `.local-tools/clamav/logs/{freshclam,clamd,stdout,stderr}.log`. Typical failures: port already owned (inspect, don't kill unrelated process), definitions absent/stale (run Update), private Python service unavailable (restore service/key configuration), stream/expanded limits exceeded (reject or process under a separately reviewed policy). Do not disable Windows Defender or add antivirus exclusions to make tests pass.

## Reproducible verification

```powershell
cd backend
node --env-file=.env scripts/check-clamav.cjs
node --env-file=.env scripts/smoke-live-clamav.cjs
node --env-file=.env scripts/smoke-live-clamav-http.cjs
npm run test -- --runInBand src/modules/documents/private-file-security.spec.ts src/modules/documents/document-vault.spec.ts
node --env-file=.env scripts/smoke-document-vault.cjs
```

The isolated test creates a temporary PostgreSQL schema and private encrypted directory, uses real ClamD and real private PDF parser, and removes only its synthetic schema/files. Failure tests point only its own worker at a verified closed loopback port; they do not stop the scanner or alter real student jobs. Backoff time is advanced only for isolated test rows so bounded retry tests finish promptly. Tests include a safe generated PDF, memory-only standard harmless EICAR fixture, scanner failure/retry/recovery and structurally invalid replacement preservation. No actual malware or real student document is used. The HTTP test creates disposable synthetic identities, checks quarantine OCR denial/no extraction job, real background release and byte-identical private PDF responses, then removes only its own records/files. File-type validation rejects raw EICAR masquerading as PDF, so malware detection is independently tested directly through the real adapter/engine.

See [acceptance evidence](../planning/PHASE3_ACCEPTANCE.md) for observed results, exact signature versions and remaining gates. No new OCR, AI provider or Phase 4 implementation is authorized by this scanner work.


## Phase 4.3 local supervision

`python scripts/acceptance-local.py start` now owns a project-local watcher with daily update attempts/cooldown and health/freshness checks. It stops the watcher before scanner shutdown. This is not a Windows service and does not auto-start after reboot. New uploads fail closed when definition freshness cannot be verified; there is no unscanned bypass. `python scripts/scanner-watch.py once` provides a standalone check; avoid parallel manually started watchers. Private status/log files stay under ignored `.local-tools`.

Scanner Stop verifies exact binary/config ownership, waits boundedly for process exit and only then removes its PID record. Recovery without a PID file requires one uniquely listening exact project binary/config; unrelated processes are never adopted or stopped. Production automated updates/restart/alerts, approved host isolation and operations ownership remain open despite this local improvement.
