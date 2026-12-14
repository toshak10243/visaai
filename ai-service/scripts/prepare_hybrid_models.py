"""Explicit model preparation only; ordinary requests never fetch models."""

import argparse, json, hashlib
from pathlib import Path
from app.document_intelligence.engines import model_paths, readiness


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--prefetch", action="store_true")
    args = parser.parse_args()
    paths = model_paths()
    if args.prefetch and not all(p.is_file() for p in paths.values()):
        from rapidocr import RapidOCR

        RapidOCR()  # Explicit operator invocation of the installed official package model setup.
    manifest = json.loads(
        (
            Path(__file__).resolve().parents[1]
            / "app/document_intelligence/models.json"
        ).read_text()
    )
    expected = {m["name"]: m["sha256"] for m in manifest["models"]}
    for p in paths.values():
        if not p.is_file() or hashlib.sha256(
            p.read_bytes()
        ).hexdigest() != expected.get(p.name):
            raise SystemExit(
                "Model missing or does not match reviewed integrity baseline: " + p.name
            )
    print(json.dumps({**readiness(), "integrityBaselineMatched": True}))


if __name__ == "__main__":
    main()
