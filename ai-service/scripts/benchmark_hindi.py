"""Actual isolated Hindi candidate evaluation, generated SPECIMEN text only."""

import os, sys, json, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tests"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
os.environ["OCR_DEFAULT_ENGINE"] = "paddleocr"
os.environ["OCR_PADDLE_LANGUAGE"] = "hi"
from hardening_fixtures import hindi_fixture
from app.document_intelligence.pipeline import analyze
from benchmark_ocr import edit_distance
import psutil


def main():
    data, expected = hindi_fixture()
    start = time.perf_counter()
    cpu = time.process_time()
    result = analyze(data, "marksheet_hindi")
    actual = " ".join(result["rawText"].split())
    truth = " ".join(expected.split())
    report = {
        "dataset": "One generated Hindi SPECIMEN, not representative real-world language accuracy",
        "engine": result["engines"],
        "detectedType": result["detectedType"],
        "status": result["status"],
        "characterErrorRate": edit_distance(truth, actual) / max(1, len(truth)),
        "wordErrorRate": edit_distance(truth.split(), actual.split())
        / max(1, len(truth.split())),
        "durationMs": round((time.perf_counter() - start) * 1000, 2),
        "cpuSeconds": round(time.process_time() - cpu, 3),
        "rssAtCompletionBytes": psutil.Process().memory_info().rss,
        "fields": {
            f["key"]: f["normalized"]
            for f in result["fields"]
            if f["normalized"] is not None
        },
        "limitations": [
            "No representative Hindi/camera dataset; completion RSS is not sampled peak.",
            "Hindi routing is explicit isolated-runtime opt-in; not automatic language detection.",
        ],
    }
    (
        Path(__file__).resolve().parents[2]
        / "docs/testing/results/phase41-hindi-candidate.json"
    ).write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("Actual Hindi candidate aggregate saved; no private documents used.")


if __name__ == "__main__":
    main()
