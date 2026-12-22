"""Loopback-only integration check; generated fixture, private key never printed."""

import sys, json
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tests"))
import httpx
from app.core.config import settings
from intelligence_fixtures import CASES, image_fixture


def main():
    base = "http://127.0.0.1:8001/api/v1/documents"
    with httpx.Client(timeout=190, trust_env=False) as client:
        assert client.get(base + "/capabilities").status_code == 403
        headers = {"X-Service-Key": settings.OCR_SERVICE_KEY}
        capability = client.get(base + "/capabilities", headers=headers)
        assert (
            capability.status_code == 200 and capability.json()["engine"] == "paddleocr"
        )
        # Cancel before completion, then prove the Python 3.13 pool is reusable.
        with client.stream('POST',base+'/analyze',headers=headers,data={'selected_type':'marksheet_12'},files={'file':('SPECIMEN-cancel.png',image_fixture(CASES['marksheet_12'][0]),'image/png')}) as cancelled:
            assert cancelled.status_code == 200
            next(cancelled.iter_lines())
        import time
        time.sleep(1)
        result = client.post(
            base + "/analyze",
            headers=headers,
            data={"selected_type": "marksheet_12"},
            files={
                "file": (
                    "SPECIMEN.png",
                    image_fixture(CASES["marksheet_12"][0]),
                    "image/png",
                )
            },
        )
        assert result.status_code == 200, f'Private Paddle status {result.status_code}'
        events = [json.loads(line) for line in result.text.splitlines() if line.strip()]
        completed = [event for event in events if event.get("event") == "result"]
        assert len(completed) == 1
        extraction = completed[0]["result"]
        assert extraction["pages"][0]["method"] == "paddleocr"
        values = {f["key"]: f["normalized"] for f in extraction["fields"]}
        assert values["obtainedMarks"] == "391" and values["maximumMarks"] == "500"
        assert (
            extraction["aiFallback"]["externalRequests"] == 0
            and extraction["authenticityVerified"] is False
        )
    (
        Path(__file__).resolve().parents[2]
        / ("docs/testing/results/phase663-paddle.json" if '--phase663' in sys.argv else "docs/testing/results/phase662-paddle.json" if '--phase662' in sys.argv else "docs/testing/results/phase661-paddle.json" if '--phase661' in sys.argv else "docs/testing/results/phase42-private-paddle-http.json")
    ).write_text(
        json.dumps(
            {
                "scope": "Actual isolated loopback Paddle/FastAPI with generated SPECIMEN only",
                "unauthorizedDenied": True,
                "capabilitiesEngine": "paddleocr",
                "streamResult": True,
                "cancelledStreamRecovered": True,
                "method": "paddleocr",
                "annotatedMarksMatched": True,
                "externalAiRequests": 0,
                "authenticityVerified": False,
                "productionReady": False,
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    print(
        "Isolated private Paddle HTTP/auth/stream/field/security checks passed; generated specimen only."
    )


if __name__ == "__main__":
    main()
