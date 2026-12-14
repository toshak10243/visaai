# Phase 4 local setup - Windows PowerShell

No Docker, paid key, global Python downgrade, firewall change or Windows service is required. Existing Python 3.14.2 CPU service is preserved. Observed critical runtime pins are in ai-service/requirements-ocr.lock.txt; the broader requirements file preserves other AI modules. New python-docx dependency was installed only under ignored project .packages. On another approved Python installation a virtual environment can replace this target directory; do not combine both interpreter environments accidentally.

```powershell
# Repository root
./scripts/clamav-local.ps1 Update
./scripts/clamav-local.ps1 Start
./scripts/clamav-local.ps1 Status
cd backend
node --env-file=.env scripts/migrate-auth.cjs
npm run start:dev
```

Separate terminal:

```powershell
cd ai-service
python -m pip install --target .packages -r requirements.txt -r requirements-ocr.lock.txt
$env:PYTHONPATH=".packages;$PWD;tests;scripts"
python scripts/prepare_hybrid_models.py
# Only explicit operator setup may download absent models:
python scripts/prepare_hybrid_models.py --prefetch
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Separate terminal: `cd frontend` then `npm run dev`. Existing ports 3000/4000/8000 retained. PostgreSQL and existing private env/service key/encryption config must be present; never print their values. Model integrity baseline must match; investigate provenance/version changes rather than silently regenerating the manifest on mismatch. Native engine remains CPU-only.

Open Documents, upload a safe supported file, wait for real security approval, then Extraction & review -> Extract information. Queue progress is persisted; review actual original/fields/tables, save/confirm, and explicitly select a profile record/field if desired. No automatic historical processing.

Environment examples document OCR_ENABLED, OCR_WORKER_ENABLED, verified default engine, bounded pages/pixels/duration and AI fallback false. Automatic OCR-on-upload is intentionally not enabled. Worker concurrency is initially one and not arbitrarily increased by configuration. See [scanner restart guide](../security/CLAMAV_LOCAL_SETUP.md). After reboot, update/start/probe ClamAV and start app services. Production supervision remains open.

Phase 4.1 subsequently installed an isolated Python 3.13 Paddle candidate and executed real inference/comparison while preserving native RapidOCR. See [current setup and operator controls](OCR_PHASE41_SETUP.md). The original Phase 4 compatibility blocker is historical; browser/live-provider/production gates remain open.
