from copy import deepcopy

from app.document_intelligence.contracts import Page, Source
from app.document_intelligence.field_association import field_lines
from app.document_intelligence.parsers import LABELS, classify, structured
from app.document_intelligence.table_geometry import align_row


def fragment(text,x,y=10):
    return dict(text=text,bbox=[[x,y],[x+len(text)*6,y],[x+len(text)*6,y+20],[x,y+20]],method='rapidocr')


def line(words,y):
    frags=[fragment(text,x,y) for text,x in words]
    return Source(page=1,text=' | '.join(f['text'] for f in frags),bbox=[[0,y],[900,y],[900,y+20],[0,y+20]],method='rapidocr-row-grouping',fragments=frags)


def test_only_generated_field_separator_is_removed_and_signs_identifiers_unicode_survive():
    for value in ['-42.75','₹ -42.75','AB-123','x − y','कल्पित विद्यार्थी',':30']:
        original=line([('Full Name:',0),(value,200)],10)
        before=deepcopy(original)
        page=Page(number=1,text=original.text,lines=[original],method='rapidocr',durationMs=0)
        views=list(field_lines(page,LABELS))
        assert views[0].text=='Full Name: '+value
        assert original==before and page.text==before.text
        assert views[0].fragments==before.fragments


def test_adjacent_labels_never_become_each_others_values():
    original=line([('Full Name:',0),('Date of Birth:',300)],10)
    page=Page(number=1,text=original.text,lines=[original],method='rapidocr',durationMs=0)
    assert all(v.text in ('Full Name:','Date of Birth:') for v in field_lines(page,LABELS))


def test_missing_middle_and_trailing_cells_keep_column_positions():
    header=line([('Subject',0),('Maximum',300),('Obtained',600)],10)
    for words,expected in [([('History',0),('80',600)],['History','','80']),([('History',0),('100',300)],['History','100',''])]:
        assert align_row(header,line(words,50),3)[0]==expected


def test_wrapped_subject_is_joined_with_original_continuation_evidence():
    lines=[Source(page=1,text='ACADEMIC TRANSCRIPT',method='rapidocr'),
           line([('Subject',0),('Maximum',300),('Obtained',600)],10),
           line([('Applied',0),('100',300),('87',600)],50),
           line([('Physics',0)],72),
           line([('Ethics',0),('100',300),('91',600)],100)]
    page=Page(number=1,text='\n'.join(l.text for l in lines),lines=lines,method='rapidocr',durationMs=0)
    _,_,_,tables,_=structured([page],'UNKNOWN')
    assert tables[0]['rows'][0]['cells']==['Applied Physics','100','87']
    assert tables[0]['rows'][0]['continuationSources'][0]['text']=='Physics'
    assert lines[2].text=='Applied | 100 | 87'


def test_native_generic_amount_table_and_explicit_empty_cell():
    lines=[Source(page=1,text=s,method='pdf-text') for s in [
        'BANK STATEMENT','Description | Amount | Currency','Rent | -50.00 | EUR','Books |  | EUR']]
    page=Page(number=1,text='\n'.join(l.text for l in lines),lines=lines,method='pdf-text',durationMs=0)
    _,_,_,tables,_=structured([page],'UNKNOWN')
    assert tables[0]['headers']==['Description','Amount','Currency']
    assert tables[0]['rows'][1]['cells']==['Books','','EUR']


def test_native_balance_reference_table_without_debit_credit_columns():
    lines=[Source(page=1,text=s,method='pdf-text') for s in [
        'BANK STATEMENT','Date | Reference | Balance','2025-02-03 | TX17 | 912.30']]
    page=Page(number=1,text='\n'.join(l.text for l in lines),lines=lines,method='pdf-text',durationMs=0)
    _,_,_,tables,_=structured([page],'UNKNOWN')
    assert tables[0]['rows'][0]['cells']==['2025-02-03','TX17','912.30']


def test_compact_transcript_still_needs_corroboration():
    assert classify('ACADEMICTRANSCRIPT\nStudent Name: Specimen Test\nInstitution: Fictional School','UNKNOWN')[0]=='academic'
    assert classify('Random ACADEMICTRANSCRIPT advertisement','academic')[0]=='UNKNOWN'


def test_single_ocr_continuation_without_fragments_keeps_original_box():
    header=line([('Subject',0),('Maximum',300),('Obtained',600)],10)
    continuation=Source(page=1,text='Mechanics',bbox=[[0,72],[70,72],[70,92],[0,92]],method='rapidocr')
    cells,evidence=align_row(header,continuation,3)
    assert cells==['Mechanics','','']
    assert evidence['0'][0]['bbox']==continuation.bbox


def test_spanning_cell_is_not_assigned_as_one_supported_column():
    header=line([('Subject',0),('Maximum',300),('Obtained',600)],10)
    merged=Source(page=1,text='Combined ambiguous value',bbox=[[0,50],[650,50],[650,70],[0,70]],method='rapidocr')
    assert align_row(header,merged,3) is None


def test_footer_and_distant_lines_cannot_extend_previous_cell():
    from app.document_intelligence.table_geometry import append_continuation
    original=line([('Applied',0),('100',300),('87',600)],50)
    for text,y in [('Note specimen',72),('Unrelated paragraph',250)]:
        rows=[dict(cells=['Applied','100','87'],source=original.model_dump())]
        continuation=line([(text,0)],y)
        cells,evidence=align_row(line([('Subject',0),('Maximum',300),('Obtained',600)],10),continuation,3)
        assert not append_continuation(rows,cells,evidence,continuation)
        assert rows[0]['cells']==['Applied','100','87']
