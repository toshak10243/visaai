# Phase 4.2 Gemini preparation

This first batch provides safe configuration preparation and metadata preflight. It does **not** enable live OCR fallback. Existing startup rejection of enabled external fallback remains in place until orchestration, version-specific consent, approved prices and usage settlement are integrated end to end.

Root `.env` has blank `GEMINI_API_KEY` and `GEMINI_MODEL` placeholders. Fill them locally; never commit the file. Existing values were preserved. Keep `OCR_AI_FALLBACK_ENABLED=false`. The daily/monthly example budgets are proposed ceilings, not price estimates or spending approval. Existing `OCR_DEFAULT_ENGINE=rapidocr` remains authoritative; no misleading primary/secondary engine aliases were added.

From `ai-service` in PowerShell:

```powershell
$env:PYTHONPATH=".packages;$PWD"
python scripts/gemini_preflight.py
```

This default command is offline and prints missing key names, never values. It cannot enable generation. To explicitly request provider model metadata after configuring the key:

```powershell
python scripts/gemini_preflight.py --discover-models
```

The explicit metadata request sends the key in an HTTPS header, no documents, and no generateContent request. Three pages maximum, bounded responses, no redirects or retries. A listed generateContent method alone does not establish vision or schema compatibility. No model is selected automatically. Provider failures are reported without raw responses or authenticated exception details.

Before generation: verify the selected model's supported inputs/schema and approved versioned pricing; integrate owner/current-clean-version consent and atomic budget reservation; obtain approval for a concrete maximum synthetic-test budget. Key configuration alone is insufficient. Live integration, token cost, cancellation reconciliation and unknown-spend behavior remain unverified in this batch.

Official references reviewed on 15 December 2026: [model metadata](https://ai.google.dev/api/models), [structured outputs](https://ai.google.dev/gemini-api/docs/structured-output), [provider terms](https://ai.google.dev/gemini-api/terms). Availability and terms must be rechecked for the actual selected model/account/deployment. Provider terms include age and region restrictions; legal/privacy review must cover the actual audience before real student documents are considered. No approval of those policies is implied here.
