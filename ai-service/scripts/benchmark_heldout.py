"""First-use evaluation; records every error without retraining/tuning on failures."""

import os, sys, json, time, hashlib, threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tests"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import psutil
from intelligence_fixtures import pdf_fixture, image_fixture
from heldout_ocr_fixtures import EVALUATION
from app.document_intelligence.pipeline import analyze
from benchmark_ocr import edit_distance


def main():
    records = []
    process = psutil.Process()
    for kind, (text, truth) in EVALUATION.items():
        data = image_fixture(text) if kind.startswith("resume") else pdf_fixture(text)
        samples = []
        stop = threading.Event()

        def sample():
            while not stop.wait(0.01):
                samples.append(process.memory_info().rss)

        thread = threading.Thread(target=sample, daemon=True)
        thread.start()
        start = time.perf_counter()
        cpu = time.process_time()
        record = {
            "fixture": kind,
            "fixtureSha256": hashlib.sha256(data).hexdigest(),
            "fieldCount": len(truth),
        }
        try:
            result = analyze(data, kind)
            values = {f["key"]: f["normalized"] for f in result["fields"]}
            actual = " ".join(result["rawText"].split())
            expected = " ".join(text.split())
            outcomes = {k: values.get(k) == v for k, v in truth.items()}
            record.update(
                status=result["status"],
                detectedType=result["detectedType"],
                fieldMatches=sum(outcomes.values()),
                fieldOutcomes=outcomes,
                characterErrorRate=edit_distance(expected, actual)
                / max(1, len(expected)),
                wordErrorRate=edit_distance(expected.split(), actual.split())
                / max(1, len(expected.split())),
            )
            if kind.startswith("resume"):
                employment = (
                    result.get("resume", {}).get("employment", [])
                    if result.get("resume")
                    else []
                )
                expected_jobs = [
                    ("SPECIMEN North", "Research Engineer", "2021-03", "2023-02"),
                    ("SPECIMEN South", "Software Engineer", "2022-01", "2024-12"),
                ]
                record["employmentRelationshipMatches"] = sum(
                    any(
                        (r["organization"], r["title"], r["startMonth"], r["endMonth"])
                        == job
                        for r in employment
                    )
                    for job in expected_jobs
                )
                record["employmentRelationshipCount"] = 2
        except Exception as error:
            record.update(
                status="FAILED", errorClass=type(error).__name__, fieldMatches=0
            )
        finally:
            stop.set()
            thread.join()
        record.update(
            durationMs=round((time.perf_counter() - start) * 1000, 2),
            cpuSeconds=round(time.process_time() - cpu, 3),
            peakSampledRssBytes=max(samples or [process.memory_info().rss]),
        )
        records.append(record)
        print(
            kind,
            record["status"],
            record["fieldMatches"],
            "/",
            record["fieldCount"],
            flush=True,
        )
    report = {
        "dataset": "Five first-use synthetic evaluation layouts; parser not tuned after inspecting these results; not independent real documents",
        "engine": os.environ.get("OCR_DEFAULT_ENGINE", "rapidocr"),
        "results": records,
        "limitations": [
            "Generated specimens only; failures retained.",
            "Only this first use is treated as held-out. Subsequent tuning must relabel these as development.",
            "Separate engine/model/runtime configurations; no universal accuracy or capacity claim.",
        ],
    }
    (
        Path(__file__).resolve().parents[2]
        / (
            "docs/testing/results/phase41-"
            + os.environ.get("OCR_DEFAULT_ENGINE", "rapidocr")
            + "-heldout.json"
        )
    ).write_text(json.dumps(report, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
