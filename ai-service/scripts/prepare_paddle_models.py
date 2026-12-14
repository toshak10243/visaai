"""Explicit operator setup only. Never imported by a student request."""

import os, sys, json, hashlib
from pathlib import Path


def main():
    root = Path(__file__).resolve().parents[1]
    os.environ["PADDLE_PDX_CACHE_HOME"] = str(root / ".ocr-models/paddle")
    os.environ["PADDLE_PDX_MODEL_SOURCE"] = "BOS"
    os.environ["PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK"] = "True"
    if "--prefetch" in sys.argv:
        from paddleocr import PaddleOCR

        for name in ("en_PP-OCRv5_mobile_rec", "devanagari_PP-OCRv5_mobile_rec"):
            model = PaddleOCR(
                text_detection_model_name="PP-OCRv5_mobile_det",
                text_recognition_model_name=name,
                use_doc_orientation_classify=False,
                use_doc_unwarping=False,
                use_textline_orientation=False,
                device="cpu",
                cpu_threads=2,
                enable_mkldnn=False,
            )
            del model
    manifest = json.loads(
        (root / "app/document_intelligence/paddle-models.json").read_text(
            encoding="utf-8"
        )
    )
    for model in manifest["models"]:
        directory = root / ".ocr-models/paddle/official_models" / model["name"]
        for entry in model["files"]:
            path = directory / entry["path"]
            if (
                not path.is_file()
                or hashlib.sha256(path.read_bytes()).hexdigest() != entry["sha256"]
            ):
                raise RuntimeError(
                    "Paddle model missing or integrity baseline differs; explicit reviewed setup required"
                )
    print(
        "Official Paddle candidate model integrity baselines verified; no student requests performed."
    )


if __name__ == "__main__":
    main()
