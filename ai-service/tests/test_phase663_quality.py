from copy import deepcopy

from app.document_intelligence.pipeline import group_ocr_rows
from app.document_intelligence.parsers import classify, structured
from app.document_intelligence.contracts import Page, Source
from app.document_intelligence.multi_engine import candidate_provenance


def test_slanted_rows_with_axis_aligned_boxes_keep_cell_coordinates():
    tokens = []
    for row, words in enumerate([
        ['Date', 'Description', 'Debit', 'Credit', 'Balance'],
        ['2026-01-03', 'Fee', '20', '0', '480'],
        ['2026-01-04', 'Refund', '0', '10', '490'],
    ]):
        for col, text in enumerate(words):
            x = 40 + col * 250
            y = 100 + row * 55 - .017 * x
            tokens.append(dict(text=text, bbox=[[x,y],[x+100,y],[x+100,y+24],[x,y+24]], confidence=.99, method='rapidocr'))
    original = deepcopy(tokens)
    rows = group_ocr_rows(tokens)
    assert len(rows) == 3
    assert rows[1]['text'] == '2026-01-03 | Fee | 20 | 0 | 480'
    assert tokens == original


def test_compact_degree_requires_corroboration_not_upload_hint():
    assert classify('DEGREECERTIFICATE\nUniversity: Fictional Cedar University\nQualification: BSc\nAwardDate: 2024-05-01','UNKNOWN')[0] == 'academic'
    assert classify('Random degreecertificate advertising','academic')[0] == 'UNKNOWN'


def test_derived_percentage_binds_inputs_without_fabricated_printed_source():
    source = dict(page=1, text='183 / 250', method='rapidocr', bbox=[[1,1],[5,1],[5,5],[1,5]])
    result = {'fields': [dict(key='obtainedMarks',normalized='183',source=source),dict(key='maximumMarks',normalized='250',source=source)]}
    item = dict(key='calculatedPercentage',normalized='73.20',origin='calculated',source=None)
    p = candidate_provenance(item,result)
    assert p['kind'] == 'DERIVED' and p['complete']
    assert 'source' not in p
    assert len(p['inputs']) == 2
    result['fields'][1]['source'] = None
    assert candidate_provenance(item,result)['complete'] is False
    assert candidate_provenance(dict(key='x',normalized='7',source=None),result)['kind'] == 'UNBOUND'


def test_issuer_spacing_keeps_original_and_does_not_split_a_single_brand_boundary():
    for issuer, expected in [('FictionalCedarUniversity','Fictional Cedar University'),('McMaster University','McMaster University')]:
        text='DEGREE CERTIFICATE\nUniversity: '+issuer+'\nQualification: BSc\nAward Date: 2024-05-01'
        page=Page(number=1,text=text,lines=[Source(page=1,text=line,method='pdf-text') for line in text.splitlines()],method='pdf-text',durationMs=0)
        _,_,fields,_,_=structured([page],'UNKNOWN')
        field=next(f for f in fields if f.key=='university')
        assert field.normalized == expected
        assert field.original == issuer
        assert issuer in field.source.text
