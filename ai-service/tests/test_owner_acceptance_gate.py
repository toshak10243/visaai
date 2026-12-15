import pytest
import httpx
from app.document_intelligence.providers import VisionProvider, DispatchPermit
from app.document_intelligence.ai_fallback import FallbackRequest


@pytest.mark.parametrize('provider',['gemini','openai'])
def test_local_acceptance_rejects_even_an_authorized_provider_before_transport(monkeypatch,provider):
    monkeypatch.setenv('LOCAL_OCR_ACCEPTANCE','true')
    def forbidden(_request):
        pytest.fail('No provider transport may run during owner acceptance')
    adapter=VisionProvider(provider,'fixture-model','fixture-key',transport=httpx.MockTransport(forbidden),allow_external=True)
    permit=DispatchPermit(reservation_id='00000000-0000-4000-8000-000000000001',consent_reference='fixture',provider=provider,model='fixture-model',live_authorized=True)
    request=FallbackRequest(necessary_text='Name: SPECIMEN',allowed_fields=['fullName'],consent_reference='fixture')
    with pytest.raises(PermissionError,match='disabled'):
        adapter.extract(request,permit)


def test_saved_pipeline_duration_includes_secondary_comparison(monkeypatch):
    from app.document_intelligence import pipeline, multi_engine
    times=iter([100.0,100.01,105.0])
    monkeypatch.setattr(pipeline.time,'perf_counter',lambda:next(times))
    monkeypatch.setattr(pipeline,'analyze_local',lambda *a,**k:{'durationMs':1})
    monkeypatch.setattr(multi_engine,'selective',lambda data,selected,result,settings:result)
    assert pipeline.analyze(b'fixture','fixture')['durationMs']==5000
