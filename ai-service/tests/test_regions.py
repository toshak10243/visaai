import io
from PIL import Image
from app.document_intelligence.regions import secondary_input
from app.document_intelligence.academic import academic_table, validate_table
from test_academic import page_fixture


def fixture():
    page=page_fixture(maximum=True)
    table=academic_table(page);validate_table(table)
    stream=io.BytesIO()
    with Image.new('RGB',(page.width,page.height),'white') as image:image.save(stream,format='PNG')
    return stream.getvalue(),{'pages':[page.model_dump()],'tables':[table]}


def test_supported_subject_rows_allow_explicit_header_only_hindi_reading():
    original,result=fixture();processed,scope=secondary_input(original,result,True)
    assert scope['kind']=='HEADER_REGION' and scope['bbox']==[0,0,1100,365]
    assert scope['originalHeight']==800
    with Image.open(io.BytesIO(processed)) as crop:assert crop.size==(1100,365)
    with Image.open(io.BytesIO(original)) as preserved:assert preserved.size==(1100,800)


def test_uncertain_rows_require_full_reading_and_no_skipped_conflict():
    data,result=fixture();result['tables'][0]['rows'][0]['academicChecks'][0]['outcome']='REVIEW_REQUIRED'
    assert secondary_input(data,result,True)==(data,{'kind':'FULL_DOCUMENT','reviewRequired':True})


def test_unknown_layout_non_hindi_pdf_and_misaligned_geometry_are_not_cropped():
    data,result=fixture()
    assert secondary_input(data,result,False)[0]==data
    assert secondary_input(b'%PDF-example',result,True)[0]==b'%PDF-example'
    result['pages'][0]['width']=999
    assert secondary_input(data,result,True)[0]==data
    result['tables']=[]
    assert secondary_input(data,result,True)[0]==data
