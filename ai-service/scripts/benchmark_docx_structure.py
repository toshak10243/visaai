"""New synthetic native-structure regression corpus, not independent accuracy."""
import argparse,io,json,sys,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
p=argparse.ArgumentParser();p.add_argument('--baseline-root',type=Path);args=p.parse_args()
if args.baseline_root:sys.path.insert(0,str(args.baseline_root.resolve()))
from app.document_intelligence.pipeline import analyze_local
from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

records=[]
for kind in ['header-table','footer-table','textbox','long-paragraph']:
    doc=Document();doc.add_heading('Specimen research',1);doc.add_paragraph('Unfamiliar learning record')
    expected=[];cells=[]
    if kind.endswith('table'):
        part=doc.sections[0].header if kind.startswith('header') else doc.sections[0].footer
        table=part.add_table(rows=2,cols=2,width=10000)
        cells=['Unit','Topic','Specimen Lab','Graph Research']
        for i,text in enumerate(cells):table.cell(i//2,i%2).text=text
        expected=cells
    elif kind=='textbox':
        run=doc.add_paragraph().add_run();box=OxmlElement('w:txbxContent');paragraph=OxmlElement('w:p');word=OxmlElement('w:r');text=OxmlElement('w:t');text.text='Specimen floating research annotation'
        word.append(text);paragraph.append(word);box.append(paragraph);run._r.append(box);expected=[text.text]
    else:
        text='Specimen complete paragraph '+('research '*300)+'TAIL-EVIDENCE-MARKER';doc.add_paragraph(text);expected=['TAIL-EVIDENCE-MARKER']
    out=io.BytesIO();doc.save(out);start=time.perf_counter();result=analyze_local(out.getvalue(),'UNKNOWN')
    text=result['rawText'];sources='\n'.join(s['text'] for page in result['pages'] for s in page['lines'])
    actual_cells=[str(c) for table in result['tables'] for c in table.get('headers',[])]+[str(c) for table in result['tables'] for row in table.get('rows',[]) for c in row.get('cells',[])]
    records.append(dict(case=kind,expectedSpans=len(expected),textSpansMatched=sum(v in text for v in expected),
        sourceSpansMatched=sum(v in sources for v in expected),annotatedCells=len(cells),tableCellsMatched=sum(v in actual_cells for v in cells),
        durationMs=round((time.perf_counter()-start)*1000,2),status=result['status']))
name='baseline' if args.baseline_root else 'final'
target=ROOT/f'docs/testing/results/phase66-docx-{name}.json'
target.write_text(json.dumps(dict(syntheticOnly=True,dataset='Four new known development structure cases; no independent claim',records=records),indent=2)+'\n')
print(json.dumps({'variant':name,'records':records}))
