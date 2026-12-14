"""Offline-only alternative in the isolated compatible Python 3.13 runtime."""

import hashlib, json, time
from pathlib import Path
import numpy as np

_engine = None
_metadata = None


def paths():
    from app.core.config import settings

    root = Path(__file__).resolve().parents[2] / ".ocr-models/paddle/official_models"
    language = settings.OCR_PADDLE_LANGUAGE
    if language not in ("en", "hi"):
        raise RuntimeError("Only evaluated Paddle languages may be selected")
    return root / "PP-OCRv5_mobile_det", root / (
        "devanagari_PP-OCRv5_mobile_rec"
        if language == "hi"
        else "en_PP-OCRv5_mobile_rec"
    )


def available():
    return all(
        (p / "inference.json").is_file() and (p / "inference.pdiparams").is_file()
        for p in paths()
    )


def recognize(image):
    global _engine, _metadata
    if _engine is None:
        import os
        from importlib.metadata import version

        manifest = json.loads(
            (Path(__file__).parent / "paddle-models.json").read_text(encoding="utf-8")
        )
        directories = {p.name: p for p in paths()}
        for model in manifest["models"]:
            if model["name"] not in directories:
                continue
            for file in model["files"]:
                p = directories[model["name"]] / file["path"]
                if (
                    not p.is_file()
                    or hashlib.sha256(p.read_bytes()).hexdigest() != file["sha256"]
                ):
                    raise RuntimeError(
                        "MODEL_UNAVAILABLE: Paddle integrity baseline mismatch"
                    )
        os.environ["PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK"] = "True"
        from paddleocr import PaddleOCR

        start = time.perf_counter()
        det, rec = paths()
        _engine = PaddleOCR(
            text_detection_model_name=det.name,
            text_detection_model_dir=str(det),
            text_recognition_model_name=rec.name,
            text_recognition_model_dir=str(rec),
            use_doc_orientation_classify=False,
            use_doc_unwarping=False,
            use_textline_orientation=False,
            device="cpu",
            cpu_threads=2,
            enable_mkldnn=False,
        )
        _metadata = {
            "name": "paddleocr",
            "version": version("paddleocr"),
            "runtime": "paddlepaddle-" + version("paddlepaddle"),
            "device": "CPU",
            "models": [
                m["name"] for m in manifest["models"] if m["name"] in directories
            ],
            "initializationMs": round((time.perf_counter() - start) * 1000, 2),
        }
    result = list(_engine.predict(np.asarray(image.convert("RGB"))))[0]
    lines = [
        {
            "text": str(text),
            "confidence": float(score),
            "bbox": np.asarray(box, dtype=float).tolist(),
            "method": "paddleocr",
        }
        for text, score, box in zip(
            result["rec_texts"], result["rec_scores"], result["rec_polys"]
        )
    ]
    lines.sort(
        key=lambda x: (min(p[1] for p in x["bbox"]), min(p[0] for p in x["bbox"]))
    )
    return lines, _metadata
