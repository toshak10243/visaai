# Phase 4.1 local engines and operator controls

Keep the existing Python 3.14.2/RapidOCR service as the default on loopback port 8000. No Docker, global Python downgrade, SMS, AI credit purchase or credential rotation is needed. Existing ClamAV must remain updated/running; only current READY+clean versions are eligible.

## Isolated Paddle environment

The project-local Python 3.13.11 runtime comes from the official CPython NuGet package, with a valid Python Software Foundation Authenticode signature on its executable. This follows the [official Windows NuGet distribution documentation](https://docs.python.org/3.13/using/windows.html#the-nuget-org-packages). CPU PaddlePaddle 3.3.1 and PaddleOCR 3.7.0 were installed from PyPI into ignored `ai-service/.venv-paddle`, without modifying global Python/PATH/registry. Dependency versions are recorded in `requirements-paddle-observed.lock.txt`; `pip check` passed. This is an observed pin file, not a complete hashed supply-chain attestation or production patch-maintenance policy.

From repository root:

```powershell
./scripts/setup-paddle-local.ps1 -InstallPackages -PrefetchModels
```

Model prefetch is an explicit operator action. Official Paddle BOS source URLs, file sizes and observed hashes are in `app/document_intelligence/paddle-models.json`; no model binary is committed. Runtime initialization checks those hashes and supplies local model directories. It never authorizes request-time downloads or silently regenerates a mismatched baseline.

To run the optional compatible service, first stop the existing service on port 8000 using its confirmed project process. Then, from `ai-service`:

```powershell
$env:PYTHONPATH="$PWD;tests;scripts"
$env:OCR_DEFAULT_ENGINE="paddleocr"
$env:OCR_PADDLE_LANGUAGE="en" # explicit alternative: hi
./.venv-paddle/Scripts/python.exe -m uvicorn app.document_intelligence.server:app --host 127.0.0.1 --port 8000
```

Uvicorn 0.54.0 is included in the isolated observed pin file. The minimal optional entrypoint reuses the same existing private documents router, processing code and body/authentication gate; it creates no second queue or storage system. Actual Paddle HTTP extraction/authentication/NDJSON was additionally checked on loopback port 8001 using a generated specimen. Native RapidOCR remains the default service on 8000. Do not run both against real traffic or change backend routing without an operator's measured routing review; this is local functional verification, not production deployment acceptance.

Paddle English uses PP-OCRv5 mobile detection/English recognition; Hindi uses the explicitly selected Devanagari recognition model. These are different models from the native RapidOCR PP-OCRv6 small configuration. There is no automatic production language/engine routing based on this small dataset. The [official Paddle installation guide](https://www.paddleocr.ai/main/en/version3.x/installation.html) remains the upstream compatibility reference.

## Verification commands

```powershell
# ai-service, existing native environment
$env:PYTHONPATH=".packages;$PWD;tests;scripts"
python -m pytest -q
$env:OCR_BENCHMARK_PHASE41="true"
$env:OCR_DEFAULT_ENGINE="rapidocr"
python scripts/benchmark_hybrid.py
python scripts/benchmark_heldout.py

# compatible isolated runtime, same fixtures
$env:PYTHONPATH="$PWD;tests;scripts"
$env:OCR_DEFAULT_ENGINE="paddleocr"
./.venv-paddle/Scripts/python.exe scripts/benchmark_hybrid.py
./.venv-paddle/Scripts/python.exe scripts/benchmark_heldout.py
./.venv-paddle/Scripts/python.exe scripts/benchmark_hindi.py
```

The five first-use evaluation fixtures must be relabelled development if used for future parser tuning. Do not repeatedly tune them and continue claiming an unseen evaluation. `COMPLETED` means processing finished; missing/ambiguous fields still carry review findings and do not establish a complete or genuine document.

## Legacy encryption

The additive hardening migration creates encrypted archives; startup does not migrate legacy reports. Audit only:

```powershell
# backend
node --env-file=.env scripts/legacy-ocr.cjs audit
```

Counts distinguish all unencrypted historical reports from eligible inactive-workflow candidates. Existing records were not bulk-encrypted or restored in this delivery. The local audit reported zero eligible/all unencrypted legacy reports at the recorded check; that is not proof about backups, logs, other environments or future imports.

The `encrypt`/`restore` subcommands require `--explicit-operator-approval`. Do not run them on existing records until an operator reviews backup, retention, readers, active workflows and the migration plan. Batches are bounded, transactional and resumable; current processing/review/correction workflows are excluded. Each payload is encrypted with existing compatible keys, round-trip verified and hash-bound before replacing plaintext with safe workflow metadata. Oversized reports stop for manual review. Rollback refuses changed markers/stages or invalid ciphertext and retains the archive. It restores plaintext by design, so rollback itself is sensitive and must not be automatic. Synthetic isolated tests cover encryption, idempotence, authorized read, foreign denial, tampering and restoration; operational backup/restore remains open.

## External AI remains disabled

No live paid calls were made. Gemini/OpenAI adapters, bounded strict contracts, persisted consent/budget reservations and a closed coordinator are tested with controlled transports. No public fallback route, live consent UI or reviewed live dispatch is enabled. A flag alone cannot enable it. See [fallback controls](../security/AI_FALLBACK_SECURITY.md). Never put keys in browser code or send whole documents when a minimized excerpt/crop suffices.
