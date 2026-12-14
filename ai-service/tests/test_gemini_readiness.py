import httpx
import pytest
from app.document_intelligence.gemini_readiness import readiness, list_models


def test_offline_preflight_never_enables_dispatch():
    result = readiness({"GEMINI_API_KEY": "private-test-key", "GEMINI_MODEL": "specimen-model",
                        "OCR_AI_DAILY_BUDGET_USD": "1", "OCR_AI_MONTHLY_BUDGET_USD": "10"})
    assert result["configurationComplete"]
    assert not result["generationEnabled"] and not result["liveVisionVerified"]
    assert "private-test-key" not in str(result)


@pytest.mark.parametrize("value", ["NaN", "Infinity", "-1", "0", "0.000000001"])
def test_invalid_budget(value):
    assert not readiness({"OCR_AI_DAILY_BUDGET_USD": value})["configurationComplete"]


def test_metadata_does_not_generate_or_claim_vision():
    def handler(request):
        assert request.method == "GET" and request.url.path == "/v1beta/models"
        assert request.headers["x-goog-api-key"] == "private-test-key"
        assert not request.content
        return httpx.Response(200, json={"models": [{"name": "models/specimen-model", "supportedGenerationMethods": ["generateContent"]}]})
    result = list_models("private-test-key", transport=httpx.MockTransport(handler))
    assert result == {"status": "metadata_only", "models": [{"model": "specimen-model", "generateContent": True}], "complete": True}


@pytest.mark.parametrize("status", [401, 403, 429, 500])
def test_provider_failure_is_redacted(status):
    result = list_models("private-test-key", transport=httpx.MockTransport(lambda _: httpx.Response(status, text="sensitive provider error")))
    assert result["models"] == [] and not result["complete"]
    assert "sensitive" not in str(result) and "private-test-key" not in str(result)
