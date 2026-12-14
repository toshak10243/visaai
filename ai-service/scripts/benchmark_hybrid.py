"""Bounded reproducible synthetic hybrid OCR benchmark; no external requests."""

import sys, os, json, time, threading, platform
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tests"))
import psutil
from intelligence_fixtures import CASES, pdf_fixture, image_fixture
from app.document_intelligence.pipeline import analyze
from app.document_intelligence.engines import readiness
from benchmark_ocr import edit_distance


def main():
    process = psutil.Process()
    records = []
    cases = [
        (kind, "digital", "development", pdf_fixture(text), text, truth)
        for kind, (text, truth) in CASES.items()
    ]
    for kind in ["marksheet_12", "passport", "bank_statement", "resume", "ielts_trf"]:
        text, truth = CASES[kind]
        text = text.replace("Asha Sharma", "Meera Rao")
        truth = {k: v.replace("Asha Sharma", "Meera Rao") for k, v in truth.items()}
        cases.append(
            (
                kind,
                "clear_scan",
                "heldout-synthetic-variant",
                image_fixture(text),
                text,
                truth,
            )
        )
    text, truth = CASES["marksheet_12"]
    for variant in ["blurred", "rotated", "skewed", "low_resolution"]:
        cases.append(
            (
                "marksheet_12",
                variant,
                "heldout-synthetic-variant",
                image_fixture(text, variant),
                text,
                truth,
            )
        )
    for kind, quality, split, data, text, truth in cases:
        samples = []
        stop = threading.Event()

        def sample():
            while not stop.wait(0.01):
                samples.append(process.memory_info().rss)

        thread = threading.Thread(target=sample, daemon=True)
        thread.start()
        start = time.perf_counter()
        cpu = time.process_time()
        try:
            was_initialized = readiness()["initialized"]
            result = analyze(data, kind)
            values = {f["key"]: f["normalized"] for f in result["fields"]}
            actual = result["rawText"]
            a = " ".join(actual.split())
            b = " ".join(text.split())
            field = {k: values.get(k) == v for k, v in truth.items()}
            expected_cells = (
                [["English", "100", "80"], ["Math", "100", "79"]]
                if kind == "marksheet_12"
                else [["2026-01-01", "TEST deposit", "0", "200", "1200"]]
                if kind == "bank_statement"
                else []
            )
            found_rows = [
                row["cells"] for table in result["tables"] for row in table["rows"]
            ]
            cell_matches = sum(
                sum(a == b for a, b in zip(row, found_rows[index]))
                if index < len(found_rows)
                else 0
                for index, row in enumerate(expected_cells)
            )
            record = {
                "type": kind,
                "modelColdStartIncluded": not was_initialized
                and any(e.get("name") == "rapidocr" for e in result["engines"]),
                "quality": quality,
                "split": split,
                "status": result["status"],
                "methods": [p["method"] for p in result["pages"]],
                "characterErrorRate": edit_distance(b, a) / max(1, len(b)),
                "wordErrorRate": edit_distance(b.split(), a.split())
                / max(1, len(b.split())),
                "fieldMatches": sum(field.values()),
                "fieldCount": len(field),
                "fieldOutcomes": field,
                "annotatedTableCells": sum(map(len, expected_cells)),
                "matchingTableCells": cell_matches,
                "annotatedNumericFields": sum(
                    1
                    for v in truth.values()
                    if __import__("re").fullmatch(r"-?\d+(?:\.\d+)?", v)
                ),
                "matchingNumericFields": sum(
                    1
                    for k, v in truth.items()
                    if __import__("re").fullmatch(r"-?\d+(?:\.\d+)?", v) and field[k]
                ),
                "tables": len(result["tables"]),
                "findings": len(result["findings"]),
                "engineInitializationMs": next(
                    (
                        e.get("initializationMs")
                        for e in result["engines"]
                        if e.get("name") == "rapidocr"
                    ),
                    None,
                ),
            }
        except Exception as exc:
            record = {
                "type": kind,
                "quality": quality,
                "split": split,
                "status": "FAILED",
                "errorClass": type(exc).__name__,
                "fieldMatches": 0,
                "fieldCount": len(truth),
            }
        finally:
            stop.set()
            thread.join()
        record.update(
            {
                "durationMs": round((time.perf_counter() - start) * 1000, 2),
                "cpuSeconds": round(time.process_time() - cpu, 3),
                "peakSampledRssBytes": max(samples or [process.memory_info().rss]),
            }
        )
        records.append(record)
        print(
            kind,
            quality,
            record["status"],
            record["fieldMatches"],
            "/",
            record["fieldCount"],
            flush=True,
        )
    report = {
        "timestamp": __import__("datetime")
        .datetime.now(__import__("datetime").timezone.utc)
        .isoformat(),
        "dataset": "Generated SPECIMEN documents; no representative real student or mobile-camera dataset",
        "sampleCount": len(records),
        "hardware": {
            "platform": platform.system(),
            "python": platform.python_version(),
            "logicalCpuCount": os.cpu_count(),
            "totalRamBytes": psutil.virtual_memory().total,
        },
        "engine": readiness(),
        "paddleStatus": "NOT_BENCHMARKED: Python 3.14 has no compatible official Windows wheel; isolated cp313 wheel availability checked",
        "limitations": [
            "Variants share development templates; no independent real-world accuracy claim.",
            "RSS sampled every 10 ms; not an OS-enforced memory limit.",
            "No 10,000-user capacity evidence.",
            "Mixed Hindi/mobile photos/multi-column table cell calibration pending.",
        ],
        "results": records,
    }
    destination = (
        Path(__file__).resolve().parents[2]
        / "docs/testing/results/phase4-synthetic-benchmark.json"
    )
    destination.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("Benchmark aggregate saved; all failures retained.")


if __name__ == "__main__":
    main()
