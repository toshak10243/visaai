import io
import pytest
from PIL import Image
from docx import Document
from app.document_intelligence.docx_images import embedded_images
from app.document_intelligence.pipeline import analyze_local
from app.document_intelligence.resume import parse_resume
from app.document_intelligence.contracts import Page, Source
from app.document_intelligence.transport import render_page_job
from intelligence_fixtures import image_fixture,pdf_fixture


def word_image(text='SPECIMEN MARKSHEET\nStudent Name: Local Specimen\nObtained Marks: 81\nMaximum Marks: 100',repeat=1):
    document=Document()
    for _ in range(repeat):document.add_picture(io.BytesIO(image_fixture(text)))
    output=io.BytesIO();document.save(output)
    return document,output.getvalue()


def test_internal_word_images_preserve_occurrences_and_private_preview():
    document,data=word_image(repeat=2)
    images,skipped=embedded_images(document)
    assert len(images)==1 and len(images[0]['occurrences'])==2 and skipped==0
    assert render_page_job(data,2).startswith(b'\x89PNG')
    with pytest.raises(ValueError):render_page_job(data,1)


def test_word_image_limits_fail_closed():
    document,_=word_image()
    with pytest.raises(ValueError):embedded_images(document,max_pixels=1)
    with pytest.raises(ValueError):embedded_images(document,max_images=0)


def test_actual_word_embedded_scan_ocr():
    _,data=word_image()
    result=analyze_local(data,'marksheet_12')
    assert len(result['pages'])==2
    assert result['pages'][1]['quality']['docxImage']['logicalImage']==1
    fields={f['key']:f for f in result['fields']}
    assert fields['obtainedMarks']['normalized']=='81'
    assert fields['fullName']['source']['page']==2


def test_mixed_pdf_abstains_from_cross_document_fields_and_redacts_bank_identifiers():
    import pypdfium2 as pdfium
    sources=[pdfium.PdfDocument(pdf_fixture(text)) for text in ['SPECIMEN PASSPORT\nFull Name: Identity Specimen\nPassport Number: AB1234567','SPECIMEN BANK STATEMENT\nAccount Holder: Other Specimen\nAccount Number: 123456789012\nClosing Balance: 100.00']]
    merged=pdfium.PdfDocument.new()
    try:
        for source in sources:merged.import_pages(source)
        out=io.BytesIO();merged.save(out)
        result=analyze_local(out.getvalue(),'passport')
        assert result['detectedType']=='UNKNOWN'
        assert [p['detectedType'] for p in result['pageClassifications']]==['passport','financial']
        assert not any(f['key']=='fullName' and f['normalized'] for f in result['fields'])
        assert any(f['ruleId']=='document.mixed-bundle' for f in result['findings'])
        assert '123456789012' not in result['rawText']
    finally:
        merged.close()
        for source in sources:source.close()


def test_year_only_resume_intervals_are_not_fabricated_as_months():
    text='Experience\nCompany: Example Specimen\nRole: Analyst\n2019 - 2021'
    page=Page(number=1,method='fixture-direct',text=text,lines=[Source(text=line,method='fixture-direct') for line in text.splitlines()],durationMs=0)
    result=parse_resume([page])
    assert result['employment'][0]['startYear']==2019 and result['employment'][0]['endYear']==2021
    assert result['employment'][0]['datePrecision']=='year'
    assert result['employment'][0]['startMonth'] is None and result['experienceMonths'] is None


def test_nested_word_tables_retain_paths_and_source_values():
    document=Document()
    table=document.add_table(rows=2,cols=2)
    table.cell(0,0).text='Course';table.cell(0,1).text='Record'
    table.cell(1,0).text='SPECIMEN BSc'
    nested=table.cell(1,1).add_table(rows=2,cols=2)
    nested.cell(0,0).text='Subject';nested.cell(0,1).text='Marks'
    nested.cell(1,0).text='Statistics';nested.cell(1,1).text='83'
    out=io.BytesIO();document.save(out)
    result=analyze_local(out.getvalue(),'degree_certificate')
    assert any('Statistics' in str(t) and '83' in str(t) and 'docxPath' in t for t in result['tables'])


def test_explicit_academic_metadata_and_no_inferred_backlogs():
    data=pdf_fixture('SPECIMEN TRANSCRIPT\nStudent Name: Academic Specimen\nAcademic Session: 2021-2024\nSGPA: 8.25\nGrading Scale: 10\nDivision: First\nBacklogs: 2')
    result=analyze_local(data,'degree_certificate')
    fields={f['key']:f['normalized'] for f in result['fields']}
    assert fields['academicSession']=='2021-2024' and fields['sgpa']=='8.25'
    assert fields['division']=='First' and fields['backlogs']=='2'
    no_backlog=analyze_local(pdf_fixture('SPECIMEN TRANSCRIPT\nSGPA: 8.25'),'degree_certificate')
    assert next(f for f in no_backlog['fields'] if f['key']=='backlogs')['normalized'] is None


def test_photometric_candidate_preserves_canvas_and_original():
    from app.document_intelligence.preprocessing import photometric_candidate
    image=Image.open(io.BytesIO(image_fixture('SPECIMEN text 123'))).convert('RGB')
    before=image.tobytes()
    candidate=photometric_candidate(image)
    try:
        assert candidate.size==image.size and image.tobytes()==before
        assert set(candidate.convert('L').tobytes()) <= {0,255}
    finally:candidate.close();image.close()


def test_resume_professional_links_are_evidence_only():
    text='SPECIMEN RESUME\nhttps://www.linkedin.com/in/specimen\njavascript:alert(1)\nhttps://github.com/specimen'
    page=Page(number=1,method='fixture',text=text,lines=[Source(text=l,method='fixture') for l in text.splitlines()],durationMs=0)
    result=parse_resume([page])
    assert result['professionalLinks']==['https://www.linkedin.com/in/specimen','https://github.com/specimen']


@pytest.mark.skipif(__import__('os').name != 'nt', reason='Windows native resource boundary')
def test_actual_windows_worker_memory_limit_in_disposable_child():
    import subprocess,sys
    code = "from app.document_intelligence.worker_limits import install_worker_limits; install_worker_limits(64,50);\ntry: bytearray(128*1024*1024)\nexcept MemoryError: print('LIMIT_ENFORCED')\nelse: raise SystemExit(3)"
    result=subprocess.run([sys.executable,'-c',code],capture_output=True,text=True,timeout=15)
    assert result.returncode==0 and result.stdout.strip()=='LIMIT_ENFORCED'


def test_broken_pool_submission_is_discarded_for_next_request(monkeypatch):
    from concurrent.futures.process import BrokenProcessPool
    from fastapi.testclient import TestClient
    from app.main import app
    from app.document_intelligence import transport
    import threading,queue
    class Broken:
        def submit(self,*args):raise BrokenProcessPool('Synthetic dead worker')
    class Manager:
        def Queue(self,**kwargs):return queue.Queue()
    stopped=[]
    monkeypatch.setattr(transport,'_pool',Broken())
    monkeypatch.setattr(transport,'_manager',Manager())
    monkeypatch.setattr(transport,'_slot',threading.BoundedSemaphore(1))
    monkeypatch.setattr(transport,'terminate_pool',lambda pool:stopped.append(True))
    monkeypatch.setattr(transport.settings,'OCR_SERVICE_KEY','synthetic-private-service-key')
    monkeypatch.setattr(transport.settings,'OCR_ENABLED',True)
    client=TestClient(app)
    response=client.post('/api/v1/documents/analyze',headers={'X-Service-Key':'synthetic-private-service-key'},data={'selected_type':'passport'},files={'file':('SPECIMEN.png',image_fixture('SPECIMEN PASSPORT'),'image/png')})
    assert response.status_code==503 and transport._pool is None and stopped==[True]
    assert transport._slot.acquire(False)
    transport._slot.release()


def test_explicit_employment_paragraph_does_not_infer_unprinted_facts():
    result=analyze_local(pdf_fixture('SPECIMEN EXPERIENCE LETTER\nThis is to certify that Career Specimen was employed with Example Specimen Ltd as Data Analyst from 12 January 2020 to 30 June 2023.'),'employment_letter')
    fields={f['key']:f for f in result['fields']}
    assert fields['fullName']['normalized']=='Career Specimen'
    assert fields['organization']['normalized']=='Example Specimen Ltd'
    assert fields['jobTitle']['normalized']=='Data Analyst'
    assert fields['startDate']['normalized']=='2020-01-12' and fields['endDate']['normalized']=='2023-06-30'
    assert fields['compensation']['normalized'] is None
    assert 'was employed' in fields['organization']['source']['text']


def test_academic_scale_and_explicit_backlog_count_are_checked_without_conversion():
    result=analyze_local(pdf_fixture('SPECIMEN TRANSCRIPT\nSGPA: 11\nGrading Scale: 10\nBacklogs: 1.5'),'degree_certificate')
    rules={f['ruleId'] for f in result['findings']}
    assert 'academic.printed-scale' in rules and 'academic.backlog-count' in rules
    assert next(f for f in result['fields'] if f['key']=='sgpa')['normalized']=='11'
