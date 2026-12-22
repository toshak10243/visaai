from app.document_intelligence.contracts import Page,Source
from app.document_intelligence.pipeline import group_ocr_rows
from app.document_intelligence.parsers import structured,classify

def test_two_label_pairs_preserve_separate_values_and_original_row():
    fragments=[dict(text='ObtainedMarks: 183',bbox=[[10,20],[170,20],[170,40],[10,40]],method='rapidocr'),dict(text='MaximumMarks: 250',bbox=[[300,20],[470,20],[470,40],[300,40]],method='rapidocr')]
    row=Source(page=1,text='ObtainedMarks: 183 | MaximumMarks: 250',method='rapidocr',fragments=fragments)
    page=Page(number=1,text='MARKSHEET\n'+row.text,lines=[row],method='rapidocr',durationMs=0)
    _,_,fields,_,_=structured([page],'UNKNOWN')
    values={f.key:f for f in fields}
    assert values['obtainedMarks'].normalized=='183'
    assert values['maximumMarks'].normalized=='250'
    assert values['obtainedMarks'].source.bbox==fragments[0]['bbox']
    assert page.lines[0].text.endswith('MaximumMarks: 250')

def test_skew_row_grouping_uses_projected_baseline_without_changing_coordinates():
    fragments=[]
    for row,words in enumerate([['Subject','Maximum','Obtained'],['Networks','100','91'],['Analysis','100','88']]):
        for col,text in enumerate(words):
            x=col*350;y=100+row*55-.035*x
            fragments.append(dict(text=text,bbox=[[x,y],[x+120,y-4.2],[x+120,y+25.8],[x,y+30]],confidence=.99,method='rapidocr'))
    original=[dict(f) for f in fragments];rows=group_ocr_rows(fragments)
    assert len(rows)==3
    assert rows[0]['text']=='Subject | Maximum | Obtained'
    assert fragments==original

def test_joined_category_labels_and_unknown_hint():
    assert classify('BANKSTATEMENT\nOpeningBalance: 800','UNKNOWN')[0]=='financial'
    assert classify('Random garden notes','passport')[0]=='UNKNOWN'
