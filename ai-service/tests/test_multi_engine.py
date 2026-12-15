import copy
import json
from types import SimpleNamespace
import httpx
from app.document_intelligence.pipeline import analyze_local
from app.document_intelligence.multi_engine import compare, selective
from intelligence_fixtures import pdf_fixture


def specimen():
    return analyze_local(pdf_fixture('SPECIMEN MARKSHEET\nName: Test Specimen\nObtained Marks: 81\nMaximum Marks: 100'), 'marksheet_12')


def test_comparison_never_overwrites_critical_values():
    first = specimen()
    second = copy.deepcopy(first)
    target = next(f for f in second['fields'] if f['key'] == 'obtainedMarks')
    target['normalized'] = target['original'] = '91'
    original = copy.deepcopy(first)
    compared = compare(first, second)
    assert first == original
    assert next(f for f in compared['fields'] if f['field'] == 'obtainedMarks')['outcome'] == 'CONFLICT'
    assert compared['reviewRequired']


def test_routing_skips_complete_clean_results():
    first = specimen()
    first['fields'] = [f for f in first['fields'] if f['normalized'] is not None]
    first['findings'] = []
    called = []
    result = selective(b'fixture', 'marksheet', first, SimpleNamespace(OCR_SECONDARY_ENABLED=True, OCR_DEFAULT_ENGINE='rapidocr'), transport=httpx.MockTransport(lambda req: called.append(req)))
    assert not called and result['multiEngine']['status'] == 'NOT_NEEDED'


def test_bounded_private_secondary_and_failure():
    first = specimen()
    first['detectedType'] = 'UNKNOWN'
    first['pages'][0]['method'] = 'rapidocr'
    options = SimpleNamespace(OCR_SECONDARY_ENABLED=True,OCR_DEFAULT_ENGINE='rapidocr',OCR_SECONDARY_URL='http://127.0.0.1:8001',OCR_SERVICE_KEY='fixture-private')
    def handler(request):
        assert request.headers['x-service-key'] == 'fixture-private'
        return httpx.Response(200, text=json.dumps({'event':'result','result':specimen()})+'\n')
    result = selective(b'fixture', 'marksheet', first, options, transport=httpx.MockTransport(handler))
    assert result['multiEngine']['status'] == 'COMPARED'
    result = selective(b'fixture', 'marksheet', first, options, transport=httpx.MockTransport(lambda _: httpx.Response(503)))
    assert result['multiEngine']['status'] == 'UNAVAILABLE_REVIEW_REQUIRED'


def test_table_disagreement_keeps_secondary_evidence_separate():
    first=specimen(); second=copy.deepcopy(first)
    second['tables']=[{'page':1,'headers':['Subject','Marks'],'rows':[{'cells':['Math','91'],'source':{'text':'Math | 91'}}]}]
    comparison=compare(first,second)
    assert comparison['tables'][0]['outcome']=='REVIEW_REQUIRED'
    assert first['tables']==[]
