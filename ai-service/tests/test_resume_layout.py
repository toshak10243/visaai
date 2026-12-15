import pytest
from app.document_intelligence.pipeline import analyze
from app.document_intelligence.resume import union_months
from app.document_intelligence.contracts import ResumeRecord,Source
from intelligence_fixtures import multicolumn_resume_fixture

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
