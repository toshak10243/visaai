"""Non-generating Gemini configuration and model metadata preflight.

Never dispatches document content. Availability of generateContent is not evidence
of vision/schema compatibility; those require a separately budget-approved test.
"""
import re
import json
from decimal import Decimal, InvalidOperation


def readiness(environment):
    missing = [key for key in ("GEMINI_API_KEY", "GEMINI_MODEL") if not (environment.get(key) or "").strip()]
    issues = []
    model = (environment.get("GEMINI_MODEL") or "").strip()
    if model and not re.fullmatch(r"[A-Za-z0-9._-]{1,100}", model):
        issues.append("invalid_model_identifier")
    if environment.get("OCR_AI_REQUIRE_CONSENT", "true").lower() != "true":
        issues.append("consent_must_be_required")
    for key in ("OCR_AI_DAILY_BUDGET_USD", "OCR_AI_MONTHLY_BUDGET_USD"):
        try:
            amount = Decimal(environment.get(key, "0"))
            if not amount.is_finite() or amount <= 0 or amount.as_tuple().exponent < -8:
                issues.append("invalid_" + key.lower())
        except (InvalidOperation, ValueError):
            issues.append("invalid_" + key.lower())
    return {"configurationComplete": not missing and not issues, "missing": missing,
            "issues": issues, "generationEnabled": False,
            "liveVisionVerified": False,
            "nextGate": "Model metadata, approved pricing, consent, budget-approved synthetic test and production orchestration are still required."}


def list_models(api_key, *, transport=None):
    """Explicit metadata-only operation; bounded pages/body, no redirects/retries."""
    import httpx
    if not api_key or not api_key.strip():
        raise ValueError("Gemini key is not configured")
    models, page_token = [], None
    with httpx.Client(transport=transport, timeout=10, follow_redirects=False, trust_env=False) as client:
        for _ in range(3):
            params = {"pageSize": 100}
            if page_token:
                params["pageToken"] = page_token
            with client.stream("GET", "https://generativelanguage.googleapis.com/v1beta/models",
                               headers={"x-goog-api-key": api_key}, params=params) as response:
                if response.status_code != 200:
                    return {"status": {400: "configuration_rejected", 401: "authentication_rejected",
                                       403: "access_denied", 429: "rate_or_quota_limited"}.get(response.status_code, "provider_unavailable"),
                            "models": [], "complete": False}
                body = bytearray()
                for chunk in response.iter_bytes():
                    body.extend(chunk)
                    if len(body) > 262144:
                        raise ValueError("Provider metadata exceeded size limit")
                data = json.loads(body)
            if not isinstance(data, dict) or not isinstance(data.get("models", []), list):
                raise ValueError("Invalid provider metadata")
            for entry in data.get("models", [])[:100]:
                if not isinstance(entry, dict):
                    continue
                name = entry.get("name", "")
                methods = entry.get("supportedGenerationMethods", [])
                if isinstance(name, str) and re.fullmatch(r"models/[A-Za-z0-9._-]{1,100}", name) and isinstance(methods, list):
                    models.append({"model": name.removeprefix("models/"),
                                   "generateContent": "generateContent" in methods})
            page_token = data.get("nextPageToken")
            if page_token is None:
                return {"status": "metadata_only", "models": models, "complete": True}
            if not isinstance(page_token, str) or len(page_token) > 2000:
                raise ValueError("Invalid metadata pagination")
    return {"status": "metadata_only", "models": models, "complete": False}
