import copy
import pytest
from app.document_intelligence.academic import academic_table,extract_academic,validate_table,words_number
from app.document_intelligence.contracts import Page,Source
from app.document_intelligence.parsers import structured,classify


def page_fixture(missing=False,maximum=False,permuted=False):
    lines=[]
    def line(text,y,fragments=None):
        box=[[20,y],[950,y],[950,y+18],[20,y+18]]
        source=Source(text=text,bbox=box,page=1,method='synthetic-evidence',fragments=fragments or [])
        lines.append(source)
    for index,text in enumerate(['CENTRAL BOARD OF SECONDARY EDUCATION','अंक विवरण / MARKS STATEMENT','SECONDARY SCHOOL EXAMINATION, 2020','नाम / Name of Mira Example','Roll No. 1234567',"Mother's Name: Ria Example","Father's / Guardian's Name: Ari Example",'Date of Birth | 02/10/2004 02ND OCTOBER TWO THOUSAND FOUR','School 12345-Example School','SUBJECT CODE | SUBJECT | THEORY | IA | TOTAL | TOTAL (IN WORDS) | POSITIONAL GRADE']):
        line(text,20+index*30)
    xs=[50,230,420,510,610,750,900,990]
    if permuted:xs[2],xs[3]=xs[3],xs[2]
    def units(cells,y):
        return [{'text':value,'bbox':[[xs[i]-25,y],[xs[i]+25,y],[xs[i]+25,y+18],[xs[i]-25,y+18]],'confidence':.95,'method':'synthetic-evidence'} for i,value in enumerate(cells) if value]
    labels=['CODE','SUBJECT','THEORY','IA/PR.','TOTAL','TOTAL (IN WORDS)','GRADE']+(['MAXIMUM MARKS'] if maximum else [])
    line(' | '.join(labels),330,units(labels,330))
    rows=[['101','ENGLISH','061','017','078','SEVENTY EIGHT','B2'],['041','MATHEMATICS','072','018','090','NINETY','A1'],['086','SCIENCE','055','019','074','SEVENTY FOUR','B1']]
    if missing:rows[1][2]=''
    for index,cells in enumerate(rows):
        if maximum:cells.append('100')
        line(' | '.join(cells),370+index*35,units(cells,370+index*35))
    line('Abbreviations: IA Internal Assessment',650)
    line('Result | PASS',680)
    line('123 | Controller | 12 | 10 | 22 | TWENTY TWO | A1',710)
    return Page(number=1,method='synthetic-evidence',width=1100,height=800,text='\n'.join(source.text for source in lines),lines=lines,durationMs=0)


def test_bilingual_classification_and_header_candidates():
    page=page_fixture();kind,evidence,fields,tables,findings=structured([page],'marksheet_10')
    assert kind=='academic'
    fields,tables,findings=extract_academic([page],fields,tables,findings)
    values={field.key:field.normalized for field in fields}
    assert values['fullName']=='Mira Example'
    assert values['motherName']=='Ria Example' and values['fatherName']=='Ari Example'
    assert values['dateOfBirth']=='2004-10-02'
    assert next(field for field in fields if field.key=='dateOfBirth').original=='02/10/2004'
    assert values['schoolCode']=='12345' and values['institution']=='Example School'
    assert values['passingYear']=='2020' and values['result']=='PASS'
    assert len(tables)==1 and len(tables[0]['rows'])==3
    assert values['obtainedMarks']=='242'
    assert tables[0]['calculation']['maximum'] is None and tables[0]['calculation']['percentage'] is None
    assert any(f.ruleId=='academic.maximum-basis' for f in findings)
    assert classify('Unrecognized content without academic evidence','marksheet_10')[0]=='UNKNOWN'


@pytest.mark.parametrize('permuted',[False,True])
def test_spatial_columns_and_explicit_maximum(permuted):
    table=academic_table(page_fixture(maximum=True,permuted=permuted));findings=validate_table(table)
    assert table['rows'][1]['cells'][2:5]==['072','018','090']
    assert table['calculation']['obtained']==242
    assert table['calculation']['maximum']==300
    assert table['calculation']['percentage']=='80.67'
    assert not findings
    assert table['rows'][0]['academicCellSources'][2][0]['bbox']


def test_missing_cells_never_shift_and_calculation_is_withheld():
    table=academic_table(page_fixture(missing=True));findings=validate_table(table)
    assert table['rows'][1]['cells'][2]==''
    assert table['rows'][1]['cells'][3]=='018'
    assert table['calculation']['obtained'] is None
    assert any(f.ruleId=='academic.components' for f in findings)


def test_short_names_under_centered_wide_subject_heading():
    page=page_fixture(maximum=True)
    page.lines[10].fragments[1].bbox=[[300,330],[380,330],[380,348],[300,348]]
    page.lines[11].fragments[1].bbox=[[90,370],[120,370],[120,388],[90,388]]
    table=academic_table(page);validate_table(table)
    assert len(table['rows'])==3 and table['alignmentRejected']==0
    assert table['rows'][0]['cells'][1]=='ENGLISH'
    assert table['calculation']['obtained']==242


def test_unaligned_candidate_prevents_partial_aggregate():
    table=academic_table(page_fixture(maximum=True));table['alignmentRejected']=1
    findings=validate_table(table)
    assert table['calculation']['obtained'] is None
    assert any(f.ruleId=='academic.row-alignment' for f in findings)


def test_subject_words_are_not_reinterpreted_as_headers():
    page=page_fixture(maximum=True)
    page.lines[11].fragments[1].text='THEORY OF MUSIC'
    page.lines[11].text=page.lines[11].text.replace('ENGLISH','THEORY OF MUSIC')
    table=academic_table(page);validate_table(table)
    assert table['rows'][0]['cells'][1]=='THEORY OF MUSIC'
    assert table['rows'][0]['cells'][2]=='061'
    assert table['calculation']['obtained']==242


def test_math_words_duplicates_and_footer_safety():
    table=academic_table(page_fixture(maximum=True))
    assert len(table['rows'])==3
    table['rows'][0]['cells'][4]='079'
    findings=validate_table(table)
    assert {'academic.components','academic.words'} <= {f.ruleId for f in findings}
    table['rows'][0]=copy.deepcopy(table['rows'][1]);findings=validate_table(table)
    assert any(f.ruleId=='academic.unique-code' for f in findings)
    assert table['calculation']['percentage'] is None
    assert words_number('SEVENTY-FOUR')==74
    assert words_number('UNSUPPORTED') is None
