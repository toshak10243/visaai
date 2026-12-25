"""New authored layout stress corpus; not human-independent certification."""
import argparse,hashlib,io,json,time
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageEnhance
from docx import Document
import pypdfium2 as pdfium

ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'docs/testing/results'
STORE=ROOT/'.local-tools/phase665-corpus';MANIFEST=OUT/'phase665-document-manifest.json'


def pdf_bytes(positions,width=900,height=1200):
    stream='\n'.join(f'BT /F1 {size} Tf 1 0 0 1 {x} {height-y} Tm ({text.replace(chr(92),chr(92)*2).replace("(",chr(92)+"(").replace(")",chr(92)+")")}) Tj ET'
                     for x,y,text,size in positions).encode('ascii')
    objects=[b'<< /Type /Catalog /Pages 2 0 R >>',b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        f'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {width} {height}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>'.encode(),
        b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',f'<< /Length {len(stream)} >>\nstream\n'.encode()+stream+b'\nendstream']
    result=bytearray(b'%PDF-1.4\n');offsets=[0]
    for i,obj in enumerate(objects,1):offsets.append(len(result));result.extend(f'{i} 0 obj\n'.encode()+obj+b'\nendobj\n')
    offset=len(result);result.extend(f'xref\n0 {len(objects)+1}\n0000000000 65535 f \n'.encode())
    for value in offsets[1:]:result.extend(f'{value:010d} 00000 n \n'.encode())
    result.extend(f'trailer << /Size {len(objects)+1} /Root 1 0 R >>\nstartxref\n{offset}\n%%EOF'.encode())
    return bytes(result)


def freeze():
    if MANIFEST.exists():raise SystemExit('Already frozen; preserve existing manifest and bytes')
    STORE.mkdir(parents=True,exist_ok=True)
    specs=[
      ('pdf','academic','ACADEMIC TRANSCRIPT',[('Student Name','Specimen Alder'),('Institution','Fictional Coast Academy'),('Passing Year','2022')],{'fullName':'Specimen Alder','institution':'Fictional Coast Academy','passingYear':'2022'},[['Subject','Maximum','Obtained'],['Astronomy','80','64'],['Ethics','80','']]),
      ('docx','resume','CURRICULUM VITAE',[('Full Name','Specimen Rowan'),('Email','rowan@example.test'),('Location','Fictional City')],{'fullName':'Specimen Rowan','email':'rowan@example.test'},[]),
      ('jpeg','financial','BANK STATEMENT',[('Account Holder','Specimen Hazel'),('Bank Name','Fictional Alpine Bank'),('Currency','EUR')],{'fullName':'Specimen Hazel','bankName':'Fictional Alpine Bank','currency':'EUR'},[['Date','Description','Debit','Credit'],['2025-03-02','Books','35.20',''],['2025-03-09','Grant','','200.00']]),
      ('png','english','IELTS TEST REPORT',[('Candidate Name','Specimen Maple'),('Overall Band','7.5'),('Writing','7.0')],{'fullName':'Specimen Maple','overall':'7.5','writing':'7.0'},[]),
      ('scanned-pdf','academic','SECONDARY SCHOOL MARKSHEET',[('Student Name','Specimen Cypress'),('Board','Fictional District Board'),('Passing Year','2021')],{'fullName':'Specimen Cypress','board':'Fictional District Board','passingYear':'2021'},[['Subject','Theory','Practical','Total'],['Biology','41','17','58'],['Geography','46','18','64']]),
      ('hybrid-pdf','passport','PASSPORT SPECIMEN',[('Full Name','Specimen Willow'),('Passport Number','X4321987'),('Nationality','UTO')],{'fullName':'Specimen Willow','passportNumber':'X4321987','nationality':'UTO'},[]),
      ('pdf','financial','EDUCATION LOAN SANCTION LETTER',[('Applicant Name','Specimen Aspen'),('Lender','Fictional Valley Bank'),('Currency','GBP')],{'fullName':'Specimen Aspen','provider':'Fictional Valley Bank','currency':'GBP'},[['Item','Amount','Currency'],['Tuition','14500','GBP'],['Living','6200','GBP']]),
      ('docx','academic','ACADEMIC TRANSCRIPT',[('Student Name','Specimen Linden'),('Institution','Fictional Marsh College'),('Passing Year','2020')],{'fullName':'Specimen Linden','institution':'Fictional Marsh College','passingYear':'2020'},[['Subject','Credits','Grade'],['Ecology','4','B'],['Analysis','3','A']]),
      ('jpeg','degree','DEGREE CERTIFICATE',[('Full Name','Specimen Sequoia'),('University','Fictional Ridge University'),('Qualification','Bachelor of Arts')],{'fullName':'Specimen Sequoia','university':'Fictional Ridge University','qualification':'Bachelor of Arts'},[]),
      ('png','employment','EMPLOYMENT CERTIFICATE',[('Employee Name','Specimen Elm'),('Organization','Fictional Harbor Studio'),('Designation','Research Assistant')],{'fullName':'Specimen Elm','organization':'Fictional Harbor Studio','jobTitle':'Research Assistant'},[]),
      ('scanned-pdf','financial','UNIVERSITY FEE RECEIPT',[('Full Name','Specimen Fir'),('Currency','CAD'),('Fee Paid','2350')],{'fullName':'Specimen Fir','currency':'CAD','feePaid':'2350'},[['Item','Quantity','Price'],['Workshop','2','175'],['Tuition','1','2000']]),
      ('hybrid-pdf','academic','UNIVERSITY TRANSCRIPT',[('Student Name','Specimen Acacia'),('Institution','Fictional Fen College'),('Passing Year','2023')],{'fullName':'Specimen Acacia','institution':'Fictional Fen College','passingYear':'2023'},[['Code','Subject','Maximum','Obtained'],['B11','Applied Logic','100','83'],['C29','History','100','76']]),
    ]
    records=[]
    for i,(fmt,family,title,pairs,fields,table) in enumerate(specs):
        positions=[(40+i*2,45,title,21),(40,85,'SPECIMEN - NOT VALID',14)]
        # Each authored layout has different heading/field/table flow; no
        # repeated encodings of a shared semantic record across splits.
        for j,(label,value) in enumerate(pairs):
            if i in (0,6):positions.extend([(45,150+j*55,label+':',15),(305,150+j*55,value,15)])
            elif i in (3,9):positions.append((100+j*8,210+j*85,label+': '+value,20))
            else:positions.append((40+i*3,135+j*(48+i),label+': '+value,18))
        start_y=490+i*9;col_count=len(table[0]) if table else 1
        for ri,row in enumerate(table):
            for ci,value in enumerate(row):
                positions.append((40+ci*(810/col_count),start_y+ri*(47+i),value,16))
        positions.append((40,1100,'Note: unconfirmed synthetic evidence only.',13))
        suffix='.pdf' if 'pdf' in fmt else '.jpg' if fmt=='jpeg' else '.'+fmt
        name=f'layout-{i:02d}{suffix}';mixed=[]
        if fmt=='docx':
            doc=Document();doc.add_heading(title,0)
            for label,value in pairs:doc.add_paragraph(label+': '+value)
            mixed=['नमूना शैक्षणिक जानकारी और कार्य अनुभव','END-OF-LONG-PARAGRAPH']
            doc.add_paragraph(mixed[0]);doc.add_paragraph('Evidence paragraph '*170+mixed[1])
            doc.sections[0].header.add_paragraph('Distinct native header')
            doc.sections[0].footer.add_paragraph('Distinct native footer')
            if table:
                for _ in range(2):
                    t=doc.add_table(rows=len(table),cols=len(table[0]))
                    for ri,row in enumerate(table):
                        for ci,value in enumerate(row):t.cell(ri,ci).text=value
            else:doc.add_paragraph('Technical Skills');doc.add_paragraph('Rust, Python, SQL')
            out=io.BytesIO();doc.save(out);blob=out.getvalue()
        elif fmt=='pdf':blob=pdf_bytes(positions)
        else:
            image=Image.new('RGB',(900,1200),'white');draw=ImageDraw.Draw(image)
            for x,y,text,size in positions:
                draw.text((x,y),text,font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',size+5),fill='black')
            if i in (2,4,11):
                for ri in range(len(table)+1):draw.line((30,start_y-6+ri*(47+i),865,start_y-6+ri*(47+i)),fill='#777777',width=1)
            if i==8:
                changed=image.rotate(1.8,resample=Image.Resampling.BICUBIC,fillcolor='white');image.close();image=changed
                changed=ImageEnhance.Contrast(image).enhance(.7);image.close();image=changed
            out=io.BytesIO()
            if fmt=='hybrid-pdf':
                scan=io.BytesIO();image.save(scan,format='PDF',resolution=120)
                a=pdfium.PdfDocument(pdf_bytes([(40,100,'SPECIMEN COVER',22)]));b=pdfium.PdfDocument(scan.getvalue())
                a.import_pages(b);a.save(out);a.close();b.close()
            else:image.save(out,format={'jpeg':'JPEG','png':'PNG','scanned-pdf':'PDF'}[fmt],**({'quality':65+i} if fmt=='jpeg' else {'resolution':120} if fmt=='scanned-pdf' else {}))
            image.close();blob=out.getvalue()
        (STORE/name).write_bytes(blob)
        records.append(dict(id=f'layout-{i:02d}',split='development' if i<4 else 'validation' if i<6 else 'final-heldout',format=fmt,family=family,file=name,
            sha256=hashlib.sha256(blob).hexdigest(),fields=fields,table=table,expectedNativeSpans=mixed,expectedTableCopies=2 if fmt=='docx' and table else 1 if table else 0))
    MANIFEST.write_text(json.dumps(dict(syntheticOnly=True,frozenBeforeEvaluation=True,limitations='12 agent-authored layout stress cases, not independently adjudicated real documents. Each semantic record occurs once. Final heldout is six cases; no universal accuracy claim.',records=records),ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print('Frozen 12 authored records',hashlib.sha256(MANIFEST.read_bytes()).hexdigest())


def evaluate():
    from app.document_intelligence.pipeline import analyze
    from app.core.config import settings
    settings.OCR_SECONDARY_ENABLED=False
    target=OUT/'phase665-new-documents-first-pass.json'
    if target.exists():raise SystemExit('Preserve first pass')
    data=json.loads(MANIFEST.read_text(encoding='utf8'));rows=[]
    for case in data['records']:
        blob=(STORE/case['file']).read_bytes();assert hashlib.sha256(blob).hexdigest()==case['sha256']
        start=time.perf_counter()
        try:
            result=analyze(blob,'UNKNOWN');fields={f['key']:f['normalized'] for f in result['fields']}
            truth=[' '.join(c.split()) for row in case['table'] for c in row]
            tables=[t['headers']+[c for row in t['rows'] for c in row['cells']] for t in result['tables']]
            rows.append(dict(id=case['id'],split=case['split'],format=case['format'],expectedFamily=case['family'],classification=result['detectedType'],
                fieldDetails={k:dict(expected=v,actual=fields.get(k),matched=fields.get(k)==v) for k,v in case['fields'].items()},
                annotatedCells=len(truth),matchedCells=max([sum(i<len(t) and v==' '.join(str(t[i]).split()) for i,v in enumerate(truth)) for t in tables] or [0]),
                actualTables=tables,expectedTable=case['table'],expectedTableCopies=case['expectedTableCopies'],
                nativeSpans=[dict(expected=s,matched=s in result['rawText']) for s in case['expectedNativeSpans']],
                regionRecoveries=[p['quality'].get('regionRecovery',{}) for p in result['pages']],externalRequests=result['aiFallback']['externalRequests']))
        except Exception as error:rows.append(dict(id=case['id'],split=case['split'],format=case['format'],failed=True,errorClass=type(error).__name__))
        rows[-1]['durationMs']=(time.perf_counter()-start)*1000
        print(case['id'],flush=True)
    target.write_text(json.dumps(dict(syntheticOnly=True,independentHumanAdjudication=False,manifestSha256=hashlib.sha256(MANIFEST.read_bytes()).hexdigest(),limitations=data['limitations'],records=rows),ensure_ascii=False,indent=2)+'\n',encoding='utf8')

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('action',choices=['freeze','evaluate']);a=p.parse_args()
    freeze() if a.action=='freeze' else evaluate()
