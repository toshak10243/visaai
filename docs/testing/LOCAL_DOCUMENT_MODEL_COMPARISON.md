# Phase 6.6.4 — local document model comparison

Official artifacts were downloaded into ignored storage, pinned to immutable revisions and verified against upstream LFS SHA-256 (or Git blob hash for small files) before inference. See [preflight](results/phase664-model-preflight.json). Inference used local files only, no remote model code, safetensors weights, two CPU threads and a 2,560 MiB process cap. Existing OCR environments were not upgraded. The separate Python 3.13 research environment uses CPU Torch 2.16.0, Transformers 5.27.1 and timm 1.0.32. These experiments do not add a production dependency.

| Component | Actual local execution | Decision |
| --- | --- | --- |
| Native PDF character geometry | Integrated; fragments retain printed text and actual character boxes | Prefer this for searchable PDFs; do not rasterize reliable text merely to invoke a model. |
| Microsoft Table Transformer structure recognition | Ten inferences: five exposed synthetic pages, full page and explicit oracle region | Component evidence only. No trained table-region detector or end-to-end adoption. |
| Multilingual MiniLM cross-encoder | 200 exposed queries, existing top-five candidates | No candidate Recall@1 improvement (97%); no evidence-acceptance authority. |
| Multilingual mDeBERTa NLI | 36 newly frozen authored claim pairs, including natural Hindi and Hinglish | 31/36 argmax labels correct; not reliable enough for automatic evidence acceptance. |
| PP-DocLayout-S | Three actual offline full-page inferences in existing Paddle environment | No table region returned for these three exposed pages; not adopted. Full PP-StructureV3 pipeline was not evaluated. |
| Docling full pipeline | Official installation/model documentation reviewed; not installed or inferred | Additional framework/weights not justified by measured benefit on this resource-constrained host. Not a tested rejection on accuracy. |
| BGE reranker v2-m3 | Official metadata reviewed; no inference | Larger candidate not loaded alongside the smaller measured alternatives. No quality claim. |

The NLI run's sampled available host memory reached approximately 744 MiB; a short overlap with an OCR development run occurred and is disclosed rather than presenting these as isolated capacity results. Research workers must not become always-on application services. No additional model is selected for runtime by this comparison. Full comparable layout inference, larger naturally annotated multilingual evaluation and representative deployment capacity remain open work.

Primary references: [Table Transformer](https://github.com/microsoft/table-transformer), [Paddle structure pipeline](https://www.paddleocr.ai/latest/en/version3.x/pipeline_usage/PP-StructureV3.html), [Paddle layout module](https://www.paddleocr.ai/latest/en/version3.x/module_usage/layout_detection.html), [Docling installation](https://docling-project.github.io/docling/getting_started/installation/), [Docling model registry](https://huggingface.co/docling-project/docling-models).

Model cards identify MIT for Table Transformer and mDeBERTa, Apache-2.0 for MiniLM; this records upstream declarations, not legal approval. Original notices remain with local artifacts. No owner documents or queries were transmitted to model hosts.

PP-DocLayout-S actual run: [predictions](results/phase664-layout-model.json), [revision/hashes](results/phase664-layout-preflight.json). Upstream Apache-2.0, revision `8ac289e66575bb9bba6e15c53719d8b15cc9b3b2`; weights 4,804,904 bytes, SHA-256 `491c3382d84ca04d2033afbee0c105942ed82fea392bb4a19170646adebe088a`. Three pages produced no table-labelled region (two empty detections; one text region). Peak RSS 358,100,992 bytes; cold initialization 32,325.80 ms. This is a very small exposed sample, not a general model verdict. [Official model](https://huggingface.co/PaddlePaddle/PP-DocLayout-S).

## Reproducing the local research safely

The separate environment and weights are deliberately excluded from Git. Preserve the existing native/Paddle environments. Before inference, run `python ai-service/scripts/verify_phase664_models.py`; the [read-only verification](results/phase664-model-integrity.json) checks23files across four pinned revisions, with no network. Each research evaluator now verifies its selected model against the public manifest before loading. Missing or mismatched weights must fail; do not disable verification or enable remote code.

Research commands (one at a time, from the repository root):

```powershell
& '.local-tools/phase664-model-env/Scripts/python.exe' ai-service/scripts/evaluate_phase664_models.py table
& '.local-tools/phase664-model-env/Scripts/python.exe' ai-service/scripts/evaluate_phase664_models.py reranker
& '.local-tools/phase664-model-env/Scripts/python.exe' ai-service/scripts/evaluate_phase664_models.py nli
& 'ai-service/.venv-paddle/Scripts/python.exe' ai-service/scripts/evaluate_phase664_layout.py
```

These are explicit research commands, not normal application startup. Do not run together, retry against real student files, install global dependencies or treat result-file replacement as renewed independent evaluation. The input manifests and historical outputs are versioned. Normal application startup/shutdown remains the existing acceptance helper on3001; no model service was added.
