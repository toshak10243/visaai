from app.document_intelligence.contracts import Page, Source
from app.document_intelligence.spatial_tables import reconstruct
from app.document_intelligence.tables import enrich_tables


def fixture(missing=False, crossing=False):
    def source(cells,y):
        return Source(page=1,text=' '.join(cells),method='synthetic',bbox=[[0,y],[600,y],[600,y+10],[0,y+10]],
            fragments=[{'text':text,'bbox':[[column*180,y],[column*180+100,y],[column*180+100,y+10],[column*180,y+10]],'method':'synthetic'} for column,text in enumerate(cells) if text])
    lines=[source(['Item','Quantity','Price'],10),source(['Paper','2','12.50'],30),source(['Pen','' if missing else '3','4.00'],50),source(['Signature','Approved','SPECIMEN'],80)]
    if crossing:
        lines[2].fragments[0].bbox=[[0,50],[250,50],[250,60],[0,60]]
    return Page(number=1,method='synthetic',text='\n'.join(x.text for x in lines),lines=lines,durationMs=0)


def test_generic_inventory_table_uses_geometry_not_document_template():
    page=fixture()
    tables=enrich_tables(reconstruct([page],[]),[page])
    assert tables[0]['headers']==['Item','Quantity','Price']
    assert [row['cells'] for row in tables[0]['rows']]==[['Paper','2','12.50'],['Pen','3','4.00']]
    assert tables[0]['rows'][0]['cellEvidence'][1]['coordinatePrecision']=='OCR_FRAGMENT'


def test_missing_cell_does_not_shift_value_to_wrong_column():
    tables=reconstruct([fixture(missing=True)],[])
    assert tables[0]['rows'][1]['cells']==['Pen','','4.00']


def test_merged_ambiguous_fragment_not_duplicated_or_guessed():
    tables=reconstruct([fixture(crossing=True)],[])
    assert tables[0]['rows'][1]['cells']==['','3','4.00']
    assert tables[0]['ambiguousFragments'][0]['reason']=='CROSSES_INFERRED_COLUMN_BOUNDARY'


def test_native_specialized_tables_are_never_replaced():
    existing=[{'page':1,'headers':['Printed header'],'rows':[]}]
    assert reconstruct([fixture()],existing)==existing


def test_single_aligned_row_is_insufficient_for_generic_table():
    page=fixture();page.lines=page.lines[:2]
    assert reconstruct([page],[])==[]


def test_row_bound_is_explicit_not_silently_complete():
    import copy
    page=fixture();header,row=page.lines[:2];page.lines=[header]
    for index in range(101):
        current=copy.deepcopy(row)
        for point in current.bbox:point[1]+=index*20
        for fragment in current.fragments:
            for point in fragment.bbox:point[1]+=index*20
        page.lines.append(current)
    table=reconstruct([page],[])[0]
    assert len(table['rows'])==100 and table['rowLimitReached']
    assert any('Row limit' in limitation for limitation in table['limitations'])
