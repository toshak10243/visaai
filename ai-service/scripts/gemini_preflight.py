"""Offline by default. --discover-models sends API key only, never document data."""
import argparse
import json
import os
from pathlib import Path
from dotenv import dotenv_values
from app.document_intelligence.gemini_readiness import readiness, list_models


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--discover-models", action="store_true")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[2]
    env = {**dotenv_values(root / ".env"), **dotenv_values(root / "ai-service" / ".env"), **os.environ}
    report = readiness(env)
    if args.discover_models:
        try:
            report["discovery"] = list_models(env.get("GEMINI_API_KEY"))
        except Exception:
            # Provider exceptions may carry authenticated request headers/URLs.
            report["discovery"] = {"status": "metadata_check_failed", "models": [], "complete": False}
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
