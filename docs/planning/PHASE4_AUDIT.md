# Phase 4 initial repository audit

Baseline 16d5a73; Phase 3 core/live local ClamAV accepted. Owner authorized Phase 4 detailed requirements, preserving all eight acceptance gates and remaining production operational gates. No Phase 5 authorization. Browser remains deferred.

Existing: RapidOCR/ONNX image and rendered-PDF prototype, private authenticated FastAPI, PDFium/Pillow structural inspection, encrypted versioned vault, clean malware release, PostgreSQL extraction jobs with claim fencing, consultant assignment/review and bounded profile portfolio. Prototype limited to five pages and four regex fields; result text stored in legacy document JSON; no real DOCX path, page progress, encrypted immutable extraction results or controlled reconciliation.

Reuse the same document module, same extraction queue/table and security worker. New result payloads/reviews must be encrypted with existing envelope/key compatibility; old reports retained, not silently rewritten. New queue jobs require current version READY plus scan_result clean, not development bypass, checked before read and publication. Legacy synchronous endpoint remains historical and must not provide a bypass into the new workflow.

Environment observed: native Windows x64 Python 3.14.2, ONNX Runtime 1.32.0, NumPy 2.5.5, Pillow 13.0.0, OpenCV 4.13.0.92. RapidOCR supplied model files: PP-OCRv6 small detection/recognition and mobile v2 classifier. RapidOCR 3.10.1 and pypdfium2 5.15.2 versions were verified in the project package environment; exact observed pins are recorded in requirements-ocr.lock.txt. Working engines preserved.

Official PyPI wheel resolution: no matching PaddlePaddle distribution for current Python 3.14; official cp313 Windows wheel exists for 3.3.1. A separate compatible runtime may be used later; global Python is not downgraded. Until actual execution/benchmark, Paddle is unavailable, never selected and never reported as tested. Official documentation: https://www.paddleocr.ai/main/en/version3.x/installation.html ; https://github.com/PaddlePaddle/docs/blob/develop/docs/install/pip/windows-pip_en.md .

Implementation proceeds with real local hybrid processing, explicit supported label/table templates, missing/unknown outputs, retained original evidence, deterministic checks and truthful uncertainty. No paid AI calls, identity changes, university/visa decisions or real student benchmark documents.
