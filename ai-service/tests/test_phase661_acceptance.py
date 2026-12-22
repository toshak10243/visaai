"""New development regressions, intentionally separate from frozen held-out corpus."""
import io
import pytest
from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.opc.part import Part
from docx.opc.packuri import PackURI
from app.document_intelligence.docx_structure import extract
from app.document_intelligence.pipeline import analyze_local


def test_native_word_notes_internal_hyperlink_and_unicode_do_not_require_ocr(monkeypatch):
    doc=Document();doc.add_heading('Specimen evidence',1)
    doc.add_paragraph('नमूना शिक्षा और कार्य अनुभव')
    link=OxmlElement('w:hyperlink');link.set(qn('w:anchor'),'local-note')
    run=OxmlElement('w:r');text=OxmlElement('w:t');text.text='Visible internal link';run.append(text);link.append(run)
    doc.add_paragraph()._p.append(link)
    for kind in ['footnotes','endnotes']:
        xml=f'<w:{kind} xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:{kind[:-1]} w:id="1"><w:p><w:r><w:t>Specimen {kind} evidence</w:t></w:r></w:p></w:{kind[:-1]}></w:{kind}>'.encode()
        part=Part(PackURI(f'/word/{kind}.xml'),f'application/vnd.openxmlformats-officedocument.wordprocessingml.{kind}+xml',xml,doc.part.package)
        doc.part.relate_to(part,f'http://schemas.openxmlformats.org/officeDocument/2006/relationships/{kind}')
    out=io.BytesIO();doc.save(out)
    def forbidden(*args,**kwargs):raise AssertionError('Native text must not invoke image OCR')
    monkeypatch.setattr('app.document_intelligence.pipeline.recognize',forbidden)
    result=analyze_local(out.getvalue(),'UNKNOWN')
    for span in ['नमूना शिक्षा और कार्य अनुभव','Visible internal link','Specimen footnotes evidence','Specimen endnotes evidence']:
        assert span in result['rawText']
    assert result['aiFallback']['externalRequests']==0


def test_docx_complete_long_text_and_bounds():
    doc=Document();doc.add_paragraph('Start '+('full evidence '*300)+' FINAL TAIL')
    chunks,_,blocks,_=extract(doc)
    assert chunks[0].endswith('FINAL TAIL') and blocks[0]['text']==chunks[0]
    doc.add_paragraph('X'*50000)
    with pytest.raises(ValueError,match='content bound'):extract(doc)


def test_merged_nested_docx_cells_keep_relationships():
    doc=Document();table=doc.add_table(rows=2,cols=2)
    table.cell(0,0).merge(table.cell(0,1)).text='Shared heading'
    table.cell(1,0).text='Parent row';child=table.cell(1,1).add_table(rows=2,cols=2)
    child.cell(0,0).text='Topic';child.cell(0,1).text='Score';child.cell(1,0).text='Analysis';child.cell(1,1).text='87'
    chunks,tables,_,_=extract(doc)
    assert len(tables)==2
    assert '87' in '\n'.join(chunks)
    assert tables[0]['docxPath'] != tables[1]['docxPath']


def test_native_word_tables_are_not_reparsed_as_duplicate_logical_text():
    doc=Document();doc.add_heading('SENIOR SECONDARY MARKSHEET',1)
    doc.add_paragraph('Student Name: Specimen Learner')
    for _ in range(2):
        t=doc.add_table(rows=3,cols=3)
        for i,row in enumerate([['Subject','Maximum','Obtained'],['Analysis','100','81'],['Networks','100','77']]):
            for j,value in enumerate(row):t.cell(i,j).text=value
    out=io.BytesIO();doc.save(out);result=analyze_local(out.getvalue(),'UNKNOWN')
    # Two actual printed tables remain two; not four parsed copies or one
    # globally deduplicated table. XML paths and evidence remain distinct.
    assert len(result['tables'])==2
    assert len({t['docxPath'] for t in result['tables']})==2
