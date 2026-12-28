import pytest
from app.document_intelligence.pipeline import analyze
from app.document_intelligence.resume import union_months
from app.document_intelligence.contracts import ResumeRecord,Source
from intelligence_fixtures import multicolumn_resume_fixture
from intelligence_fixtures import complete_resume_fixture, COMPLETENESS_SUMMARY, COMPLETENESS_RESPONSIBILITIES, COMPLETENESS_PROJECTS, pdf_fixture


def test_complete_printed_skills_and_conservative_semantic_aliases():
    result=analyze(pdf_fixture('RESUME\nNora Example\nSoftware Engineer\nSUMMARY\nBuilds reliable systems.\nSKILLS\nPython, React.js\nSQL\nEXPERIENCE\nCompany: Example Systems\nRole: Engineer\n01 2020 - Present\nPROJECTS\nExample scheduling tool\nTECHNOLOGIES USED\nBackend: MSSQL, RESTful APIs\nFrontend: React, MS SQL Server, REST API\nMobile: React Native\nVersions: React 18'), 'resume')
    field=next(field for field in result['fields'] if field['key']=='skillsText')
    printed='\n'.join(source['text'] for source in result['resume']['sectionSources']['skills'])
    assert field['original'] == printed == field['normalized']
    assert 'Python, React.js' in printed and 'Backend: MSSQL, RESTful APIs' in printed
    assert set(result['resume']['skills']) == {'Python','React','SQL','Microsoft SQL Server','REST API','React Native','React 18'}
    assert len(result['resume']['skills']) == 7
    assert result['resume']['skillCategories']['Backend'] == ['MSSQL','RESTful APIs']
    assert len([field for field in result['fields'] if field['key']=='skillsText']) == 1


def test_complete_summary_education_locations_and_wrapped_paragraphs():
    result = analyze(complete_resume_fixture(), 'resume')
    fields = {field['key']:field for field in result['fields']}
    assert fields['summary']['original'] == '\n'.join(COMPLETENESS_SUMMARY)
    assert fields['summary']['source']['text'] == '\n'.join(COMPLETENESS_SUMMARY)
    education = result['resume']['education']
    assert [record['location'] for record in education] == ['Lakeside, Country', 'Hilltown, Region']
    assert all(record['location'] in record['source']['text'] for record in education)
    assert [record['gradeText'] for record in education] == ['CGPA - 8.15 ', 'Percentage - 76%']
    paragraphs = result['resume']['employment'][0]['responsibilities']
    assert paragraphs == [' '.join(COMPLETENESS_RESPONSIBILITIES[i:i+2]) for i in range(0,6,2)]
    assert set(result['resume']['skills']) == {'Python','React','SQL','Docker','TypeScript'}
    assert len(result['resume']['skills']) == 5
    for line in COMPLETENESS_PROJECTS:
        assert line.lstrip('- ') in result['resume']['projects']
    assert result['aiFallback']['externalRequests'] == 0


def test_location_is_not_copied_from_header_and_explicit_record_location_is_kept():
    result = analyze(pdf_fixture('RESUME\nNora Example\nSoftware Engineer\nHarbortown, Region | nora@example.test\nEDUCATION\nInstitution: Example College\nDegree: BSc\n01 2017 - 06 2020\nInstitution: Other University\nDegree: MSc\nLocation: Lakeside, Country\n01 2020 - 06 2022\nSKILLS\nPython, SQL'), 'resume')
    assert result['resume']['education'][0]['location'] is None
    assert result['resume']['education'][1]['location'] == 'Lakeside, Country'


def test_long_summary_limit_is_explicit_and_full_source_remains_available():
    summary = ('A detailed printed narrative with supported work and education history. '*35).strip()
    # DOCX keeps the complete paragraph without running beyond a PDF page edge.
    import io
    from docx import Document
    document = Document()
    for text in ['Nora Example','Software Engineer','PROFESSIONAL SUMMARY',summary,'EDUCATION','University: Example University','Degree: BSc','01 2020 - 06 2023','SKILLS','Python, SQL']:
        document.add_paragraph(text)
    output = io.BytesIO();document.save(output)
    result = analyze(output.getvalue(), 'resume')
    field = next(field for field in result['fields'] if field['key'] == 'summary')
    assert len(field['normalized']) == 2000
    assert any(f['ruleId'] == 'resume.summary-limit' for f in result['findings'])
    assert summary in result['rawText']

def test_coordinate_order_and_final_candidates():
    result=analyze(multicolumn_resume_fixture(),'resume')
    resume=result['resume'];fields={f['key']:f for f in result['fields']}
    assert fields['fullName']['normalized']=='Nora Example'
    assert fields['location']['normalized']=='Exampletown, Region'
    assert fields['phone']['original']=='9876543210'
    assert resume['employment'][0]['title']=='Software Engineer'
    assert resume['employment'][0]['location']=='Exampletown, Region'
    assert resume['employment'][0]['source']['bbox']
    assert resume['employment'][1]['title']=='Analyst'
    assert len(resume['employment'])==2
    assert not any('Kubernetes' in text or text.startswith('Node.js,') for record in resume['employment'] for text in record['responsibilities'])
    assert any('Node.js' == value for value in resume['skills'])
    assert len([value for value in resume['skills'] if value.casefold()=='react'])==1
    assert 'Backend' in resume['skillCategories']
    assert any('200+' in value for value in resume['projects'])
    assert resume['sectionSources']['projects']
    assert not any(f['ruleId']=='field.missing' and fields.get(f['field'],{}).get('normalized') for f in result['findings'])
    assert all(line['bbox'] for line in result['pages'][0]['lines'])
    assert result['pages'][0]['quality']['rawOrderPreserved'] is True
    assert result['aiFallback']['externalRequests']==0

@pytest.mark.parametrize('intervals,expected',[
    ([('2024-01','2024-06',False),('2024-05','2024-12',False)],12),
    ([('2025-02',None,True)],0),
    ([('2026-01',None,True)],None),
    ([('2024-01','2024-01',False)],1),
    ([('2024-06','2024-01',False)],None),
])
def test_derived_month_boundaries(intervals,expected):
    records=[ResumeRecord(startMonth=a,endMonth=b,current=current,source=Source(text='Synthetic dates',method='fixture')) for a,b,current in intervals]
    assert union_months(records,'2025-02-12')==expected


def test_header_location_after_job_title_on_the_same_line():
    result = analyze(pdf_fixture('Nora Example\nSoftware Developer | Jaipur, Rajasthan\nnora@example.test\nSUMMARY\nBuilds reliable systems.\nSKILLS\nPython, SQL\nEXPERIENCE\nCompany: Example Systems\nRole: Engineer\n01 2020 - Present\nEDUCATION\nExample College'), 'resume')
    fields = {field['key']: field for field in result['fields']}
    assert fields['location']['original'] == 'Jaipur, Rajasthan'
    assert fields['designation']['original'] == 'Software Developer'
