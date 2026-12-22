"""Frozen synthetic structural stress cases, one encoding per semantic record.

Development/validation/final-heldout are separate record IDs, not encodings of
the same student. No owner content, external inference or automatic truth edits.
"""
import argparse, hashlib, io, json, time
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from docx import Document
from benchmark_phase661_documents import native_pdf

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'docs/testing/results'
STORE=ROOT/'.local-tools/phase664-corpus'
MANIFEST=OUT/'phase664-document-manifest.json'


def freeze():
    if MANIFEST.exists():return json.loads(MANIFEST.read_text(encoding='utf8'))
    STORE.mkdir(parents=True,exist_ok=True)
    cases=[]
    formats=['pdf','docx','png','jpeg','scanned-pdf','hybrid-pdf']
    for i in range(24):
        split='development' if i<6 else 'validation' if i<12 else 'final-heldout'
        academic=i%2==0
        title='ACADEMIC TRANSCRIPT' if academic else 'BANK STATEMENT'
        person=f'Specimen Juniper {101+i}'
        pairs=[('Student Name' if academic else 'Account Holder',person),('Institution' if academic else 'Bank Name',f'Fictional Estuary {101+i}'),('Passing Year' if academic else 'Currency','2024' if academic else 'EUR')]
        fields=dict(fullName=person)
        fields.update(dict(institution=pairs[1][1],passingYear='2024') if academic else dict(bankName=pairs[1][1],currency='EUR'))
        # Deliberately varied column order, empty cells, wrapped and repeated
        # headers. Footer text is never annotated as a transaction/subject.
        recipes=[
            [['Subject','Maximum','Obtained'],['Applied\nEthics','90','71'],['Cultural Studies','90','']],
            [['Description','Credit','Debit'],['Research\ngrant','375.00',''],['Travel','','82.50']],
            [['Code','Subject','Obtained','Maximum'],['S17','History','69','90'],['S22','Statistics','','90']],
            [['Description','Amount','Currency'],['Equipment','812.75','EUR'],['Books','39.25','EUR']],
            [['Subject','Credits','Grade'],['Design','4','A'],['Research Methods','3','B']],
            [['Item','Quantity','Price'],['Folders','7','2.50'],['Pencils','12','1.25']],
        ]
        table=recipes[i%6]
        lines=['SPECIMEN - NOT VALID',title]+[f'{k}: {v}' for k,v in pairs]
        fmt=formats[(i+i//6)%6]
        output=io.BytesIO()
        if fmt=='docx':
            doc=Document();doc.add_heading(title,0)
            for line in lines[2:]:doc.add_paragraph(line)
            t=doc.add_table(rows=len(table),cols=len(table[0]))
            for ri,row in enumerate(table):
                for ci,value in enumerate(row):t.cell(ri,ci).text=value
            doc.add_paragraph('Note: specimen only. No issuer verification.')
            doc.save(output)
        elif fmt=='pdf':output.write(native_pdf(lines,[[v.replace('\n',' ') for v in row] for row in table],0))
        else:
            image=Image.new('RGB',(1800,1500),'white');draw=ImageDraw.Draw(image)
            font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',31)
            for n,line in enumerate(lines):draw.text((55,45+n*82),line,font=font,fill='black')
            for ri,row in enumerate(table):
                for ci,value in enumerate(row):
                    x=55+ci*1680//len(row);y=650+ri*125
                    if i%3==0:draw.rectangle((x-4,y-4,x+1680//len(row)-4,y+120),outline='black',width=2)
                    draw.multiline_text((x,y),value,font=font,fill='black',spacing=4)
            draw.text((55,1250),'Note: specimen only. No issuer verification.',font=font,fill='black')
            if fmt=='hybrid-pdf':
                import pypdfium2 as pdfium
                scan=io.BytesIO();image.save(scan,format='PDF',resolution=150)
                a=pdfium.PdfDocument(native_pdf(['SPECIMEN COVER'],[],0));b=pdfium.PdfDocument(scan.getvalue());a.import_pages(b);a.save(output);a.close();b.close()
            else:image.save(output,format={'png':'PNG','jpeg':'JPEG','scanned-pdf':'PDF'}[fmt],**({'quality':78} if fmt=='jpeg' else {'resolution':150} if fmt=='scanned-pdf' else {}))
            image.close()
        blob=output.getvalue();identifier=f'{split}-{i:02d}'
        filename=identifier+('.pdf' if 'pdf' in fmt else '.jpg' if fmt=='jpeg' else '.'+fmt)
        (STORE/filename).write_bytes(blob)
        cases.append(dict(id=identifier,split=split,format=fmt,recipe=i%6,file=filename,sha256=hashlib.sha256(blob).hexdigest(),fields=fields,table=table,family='academic' if academic else 'financial'))
    data=dict(syntheticOnly=True,frozenBeforeEvaluation=True,limitations='24 distinct records, six shared structural recipes; not 24 independent layouts or real-world accuracy. English content; multilingual inference measured separately.',cases=cases)
    MANIFEST.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    return data


def evaluate(split):
    from app.document_intelligence.pipeline import analyze
    from app.core.config import settings
    settings.OCR_SECONDARY_ENABLED=False
    rows=[]
    for case in freeze()['cases']:
        if case['split']!=split:continue
        blob=(STORE/case['file']).read_bytes();assert hashlib.sha256(blob).hexdigest()==case['sha256']
        begin=time.perf_counter()
        try:
            result=analyze(blob,'UNKNOWN')
            fields={f['key']:f['normalized'] for f in result['fields']}
            truth=[' '.join(v.split()) for row in case['table'] for v in row]
            candidates=[t['headers']+[v for row in t['rows'] for v in row['cells']] for t in result['tables']]
            rows.append(dict(id=case['id'],split=split,format=case['format'],fieldDetails={k:dict(expected=v,actual=fields.get(k),matched=fields.get(k)==v) for k,v in case['fields'].items()},annotatedCells=len(truth),matchedCells=max([sum(i<len(t) and v==' '.join(t[i].split()) for i,v in enumerate(truth)) for t in candidates] or [0]),expectedTable=case['table'],actualTables=candidates,classification=result['detectedType'],family=case['family'],timings=result['timings'],externalRequests=result['aiFallback']['externalRequests'],scoring='ordered cells; whitespace-only normalization, raw cells retained'))
        except Exception as error:rows.append(dict(id=case['id'],failed=True,errorClass=type(error).__name__))
        rows[-1]['durationMs']=(time.perf_counter()-begin)*1000
        (OUT/f'phase664-documents-{split}.json').write_text(json.dumps(dict(syntheticOnly=True,split=split,records=rows),indent=2)+'\n',encoding='utf8')
        print(case['id'],flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('action',choices=['freeze','development','validation','final-heldout']);a=p.parse_args()
    if a.action=='freeze':print(len(freeze()['cases']))
    else:evaluate(a.action)
