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
        assert result.status_code == 200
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
        / "docs/testing/results/phase41-private-paddle-http.json"
    ).write_text(
        json.dumps(
            {
                "scope": "Actual isolated loopback Paddle/FastAPI with generated SPECIMEN only",
                "unauthorizedDenied": True,
                "capabilitiesEngine": "paddleocr",
                "streamResult": True,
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
