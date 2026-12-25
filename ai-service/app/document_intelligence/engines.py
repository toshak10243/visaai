"""Offline-only CPU OCR adapters. Explicit setup precedes student requests."""

import json
import hashlib
import importlib.metadata
import threading
import time
from pathlib import Path
import numpy as np

_lock = threading.Lock()
_engine = None
_metadata = None


def package_version(name):
    try:
        return importlib.metadata.version(name) or "metadata-unavailable"
    except importlib.metadata.PackageNotFoundError:
        return "not-installed"


def model_paths():
    import rapidocr

    root = Path(rapidocr.__file__).parent / "models"
    return {
        "Det.model_path": root / "PP-OCRv6_det_small.onnx",
        "Cls.model_path": root / "ch_ppocr_mobile_v2.0_cls_mobile.onnx",
        "Rec.model_path": root / "PP-OCRv6_rec_small.onnx",
    }


def readiness():
    from app.core.config import settings

    if settings.OCR_DEFAULT_ENGINE == "paddleocr":
        from . import paddle_engine

        return {
            "engine": "paddleocr",
            "packageVersion": package_version("paddleocr"),
            "available": paddle_engine.available()
            and package_version("paddlepaddle") != "not-installed",
            "initialized": paddle_engine._engine is not None,
            "device": "CPU",
            "models": [
                {"name": p.name, "available": p.is_dir()} for p in paddle_engine.paths()
            ],
            "paddle": {"available": paddle_engine.available(), "routingEnabled": True},
            "aiFallback": {"enabled": False, "status": "DISABLED"},
        }
    try:
        paths = model_paths()
        return {
            "engine": "rapidocr",
            "packageVersion": package_version("rapidocr"),
            "available": all(p.is_file() for p in paths.values()),
            "initialized": _engine is not None,
            "device": "CPU",
            "models": [
                {"name": p.name, "available": p.is_file()} for p in paths.values()
            ],
            "paddle": {
                "available": package_version("paddlepaddle") != "not-installed",
                "routingEnabled": False,
            },
            "aiFallback": {"enabled": False, "status": "DISABLED"},
        }
    except ImportError:
        return {
            "engine": "rapidocr",
            "available": False,
            "initialized": False,
            "aiFallback": {"enabled": False},
        }


def initialize():
    global _engine, _metadata
    with _lock:
        if _engine is None:
            paths = model_paths()
            if not all(p.is_file() for p in paths.values()):
                raise RuntimeError(
                    "MODEL_UNAVAILABLE: run explicit model setup; no request-time downloads"
                )
            manifest = json.loads(
                (Path(__file__).parent / "models.json").read_text(encoding="utf-8")
            )
            expected = {m["name"]: m["sha256"] for m in manifest["models"]}
            if any(
                hashlib.sha256(p.read_bytes()).hexdigest() != expected.get(p.name)
                for p in paths.values()
            ):
                raise RuntimeError("Model integrity baseline mismatch")
            from rapidocr import RapidOCR

            started = time.perf_counter()
            _engine = RapidOCR(
                params={
                    **{k: str(p) for k, p in paths.items()},
                    "EngineConfig.onnxruntime.intra_op_num_threads": 2,
                    "EngineConfig.onnxruntime.inter_op_num_threads": 1,
                }
            )
            _metadata = {
                "name": "rapidocr",
                "version": package_version("rapidocr"),
                "runtime": "onnxruntime-" + package_version("onnxruntime"),
                "device": "CPU",
                "initializationMs": round((time.perf_counter() - started) * 1000, 2),
                "models": [
                    {
                        "name": p.name,
                        "sha256": hashlib.sha256(p.read_bytes()).hexdigest(),
                    }
                    for p in paths.values()
                ],
            }
    return _engine, _metadata


def recognize(image):
    from app.core.config import settings

    if settings.OCR_DEFAULT_ENGINE == "paddleocr":
        from .paddle_engine import recognize as paddle_recognize

        with _lock:
            return paddle_recognize(image)
    engine, metadata = initialize()
    with _lock:
        result = engine(np.asarray(image.convert("RGB")))
    texts = result.txts if result.txts is not None else []
    scores = result.scores if result.scores is not None else []
    boxes = result.boxes if result.boxes is not None else []
    lines = []
    for i, text in enumerate(texts):
        box = np.asarray(boxes[i], dtype=float).tolist() if i < len(boxes) else None
        score = float(scores[i]) if i < len(scores) else None
        lines.append(
            {"text": str(text), "bbox": box, "confidence": score, "method": "rapidocr"}
        )
    # Reading order by actual detection coordinates; no invented boxes.
    lines.sort(
        key=lambda x: (
            min(p[1] for p in x["bbox"]) if x["bbox"] else 0,
            min(p[0] for p in x["bbox"]) if x["bbox"] else 0,
        )
    )
    return lines, metadata


def recognize_region(image):
    """A caller-cropped local line: no detection or independent 180 classifier.

    Recognition can still be wrong; this is alternative evidence only. RapidOCR
    mutates call options, so restore them under the same lock even on failure.
    """
    from app.core.config import settings
    if settings.OCR_DEFAULT_ENGINE != 'rapidocr':
        return recognize(image)
    engine, metadata = initialize()
    with _lock:
        previous = (engine.use_det, engine.use_cls, engine.return_word_box)
        try:
            result = engine(np.asarray(image.convert('RGB')), use_det=False,
                            use_cls=False, return_word_box=False)
            texts = result.txts if result.txts is not None else []
            scores = result.scores if result.scores is not None else []
            lines = [dict(text=str(text), bbox=None,
                          confidence=float(scores[i]) if i < len(scores) else None,
                          method='rapidocr-region-no-orientation-classifier')
                     for i, text in enumerate(texts)]
        finally:
            engine.use_det, engine.use_cls, engine.return_word_box = previous
    return lines, {**metadata, 'scope':'cropped-region', 'orientationClassifier':False}
