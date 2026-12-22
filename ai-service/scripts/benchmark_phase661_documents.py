"""Frozen new synthetic corpus. Never loads owner files or calls providers.

Generate once, commit the manifest digest before interpreting held-out results.
The 8 layout recipes are shared across categories: 120 files != 120 layouts.
"""
import argparse, collections, hashlib, io, json, math, re, statistics, threading, time
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from docx import Document
from docx.oxml import OxmlElement
from docx.enum.section import WD_SECTION_START
import pypdfium2 as pdfium
import psutil

ROOT = Path(__file__).resolve().parents[2]
STORE = ROOT / '.local-tools/phase661-corpus'
FAMILIES = ['class10', 'class12', 'university-marks', 'transcript', 'degree',
            'resume', 'employment', 'internship', 'english', 'passport', 'bank',
            'loan', 'scholarship', 'offer', 'unknown']
FORMATS = ['docx', 'pdf', 'png', 'jpeg', 'scanned-pdf', 'hybrid-pdf', 'pdf', 'docx']
LAYOUTS = ['sectioned-flow', 'label-value-grid', 'bordered-records', 'two-columns',
           'certificate-centred', 'multipage-repeated-header', 'stacked-labels', 'merged-nested-notes']


def content(family, n):
    # All facts are visibly fictional. No copied prior benchmark annotation.
    name = f'Specimen Learner {n}'
    prefix = ['SPECIMEN - NOT VALID', f'Record reference: TEST-{n:04d}']
    common = [f'Student Name: {name}', 'Institution: Fictional Learning Centre']
    truth = {'fullName': name}
    rows = []
    if family in ['class10', 'class12', 'university-marks', 'transcript']:
        title = {'class10':'SECONDARY SCHOOL MARKS STATEMENT CLASS X', 'class12':'SENIOR SECONDARY MARKSHEET CLASS XII',
                 'university-marks':'UNIVERSITY SEMESTER MARKSHEET', 'transcript':'ACADEMIC TRANSCRIPT'}[family]
        body = common + ['Passing Year: 2025', 'Qualification: Bachelor of Computing',
                         'Obtained Marks: 237', 'Maximum Marks: 300', 'Percentage: 79.00%']
        truth.update(obtainedMarks='237', maximumMarks='300', percentage='79.00')
        rows = [['Subject','Maximum','Obtained'], ['Computing','100','83'], ['Statistics','100','76'], ['Writing','100','78']]
    elif family == 'degree':
        title='DEGREE CERTIFICATE'; body=common+['University: Fictional Institute of Science', 'Qualification: Bachelor of Computing', 'Award Date: 2025-07-18']
        truth['qualification']='Bachelor of Computing'
    elif family == 'resume':
        title='CURRICULUM VITAE';body=[f'Full Name: {name}', f'Email: specimen{n}@example.test', 'Location: Test City, India',
          'Software Engineer', 'Summary', 'Builds reliable inventory services and carefully documents migration decisions.',
          'Skills', 'Python, TypeScript, PostgreSQL, React', 'Education', 'Fictional Institute - Bachelor of Computing',
          'Employment', 'Fictional Labs | Software Engineer | Jan 2022 - Dec 2024',
          'Developed a warehouse scheduler supporting 125 synthetic deliveries.',
          'Projects', 'Atlas Ledger: Implemented event reconciliation for 250 synthetic records.',
          'Research Portal: Built accessible search and exported complete annotated evidence.']
        truth['email']=f'specimen{n}@example.test'
    elif family in ['employment','internship']:
        title='EMPLOYMENT CERTIFICATE' if family=='employment' else 'INTERNSHIP CERTIFICATE'
        body=[f'Employee Name: {name}', 'Organization: Fictional Labs', 'Designation: Data Engineer', 'Start Date: 2023-02-01', 'End Date: 2025-02-01', 'Built data quality checks and wrote operational documentation.']
        truth['organization']='Fictional Labs'
    elif family=='english':
        title='IELTS TEST REPORT SPECIMEN'; body=[f'Candidate Name: {name}', 'Test Date: 2025-09-17', 'Overall Band: 7.0', 'Listening: 7.5', 'Reading: 7.0', 'Writing: 6.5', 'Speaking: 7.0'];truth.update(overall='7.0', writing='6.5')
    elif family=='passport':
        title='PASSPORT SPECIMEN NOT A TRAVEL DOCUMENT';body=[f'Full Name: {name}', 'Passport Number: T7654321', 'Nationality: UTO', 'Date of Birth: 2000-02-14', 'Issue Date: 2020-05-10', 'Expiry Date: 2030-05-09'];truth['passportNumber']='T7654321'
    elif family=='bank':
        title='BANK STATEMENT SPECIMEN';body=[f'Account Holder: {name}', 'Bank Name: Fictional Test Bank', 'Currency: INR', 'Statement Start: 2025-01-01', 'Statement End: 2025-01-31', 'Opening Balance: 2400.00', 'Closing Balance: 2715.50'];truth.update(openingBalance='2400.00',closingBalance='2715.50',currency='INR')
        rows=[['Date','Description','Debit','Credit','Balance'],['2025-01-05','Grant','0.00','400.00','2800.00'],['2025-01-07','Supplies','84.50','0.00','2715.50']]
    elif family=='loan':
        title='EDUCATION LOAN SANCTION LETTER';body=[f'Applicant Name: {name}', 'Lender: Fictional Test Bank','Loan Amount: 725000.00','Currency: INR','Sanction Date: 2025-06-03'];truth.update(loanAmount='725000.00',currency='INR')
    elif family=='scholarship':
        title='SCHOLARSHIP AWARD LETTER';body=[f'Student Name: {name}', 'Scholarship Provider: Fictional Research Trust','Scholarship Amount: 3250.00','Currency: EUR'];truth.update(scholarshipAmount='3250.00',currency='EUR')
    elif family=='offer':
        title='UNIVERSITY OFFER LETTER';body=common+['University: Fictional Institute of Science','Course: Master of Applied Computing','Intake: September 2027','Tuition Fee: 18250.00','Currency: GBP'];truth.update(course='Master of Applied Computing',tuitionFee='18250.00',currency='GBP')
    else:
        title='FIELD OBSERVATION NOTE';body=['A specimen garden contains copper sculptures and a circular blue gate.', 'Measurements describe geometry, not academic qualifications or financial evidence.'];truth={}
    return prefix+[title]+body, rows, truth


def make_docx(lines, rows, layout):
    d=Document(); d.add_heading(lines[0],0)
    if layout==7:
        d.sections[0].header.add_paragraph('Specimen header annotation')
        d.sections[0].footer.add_paragraph('Specimen footer annotation')
    for i,line in enumerate(lines[1:]):
        if layout==1 and ': ' in line:
            t=d.add_table(rows=1,cols=2);a,b=line.split(': ',1);t.cell(0,0).text=a;t.cell(0,1).text=b
        else:d.add_paragraph(line, style='List Bullet' if layout==7 and i%3==0 else None)
    if rows:
        t=d.add_table(rows=len(rows),cols=len(rows[0]));t.style='Table Grid'
        for i,row in enumerate(rows):
            for j,cell in enumerate(row):t.cell(i,j).text=cell
    if layout==7:
        t=d.add_table(rows=2,cols=2);t.cell(0,0).merge(t.cell(0,1)).text='Merged evidence heading'
        t.cell(1,0).text='Nested specimen';nested=t.cell(1,1).add_table(rows=1,cols=2);nested.cell(0,0).text='Topic';nested.cell(0,1).text='Validation'
        run=d.add_paragraph().add_run();box=OxmlElement('w:txbxContent');p=OxmlElement('w:p');r=OxmlElement('w:r');s=OxmlElement('w:t');s.text='Floating specimen text';r.append(s);p.append(r);box.append(p);run._r.append(box)
        d.add_section(WD_SECTION_START.NEW_PAGE);d.add_heading('Additional evidence',1)
        d.add_paragraph('नमूना शिक्षा और कार्य अनुभव')
    out=io.BytesIO();d.save(out);return out.getvalue()


def raster(lines, rows, layout):
    im=Image.new('RGB',(1400, max(1100,(len(lines)+len(rows)+3)*48)),'white');draw=ImageDraw.Draw(im)
    font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',28 if layout!=3 else 24)
    for i,line in enumerate(lines):
        if layout==3 and i>2:
            col=(i-3)%2;row=(i-3)//2;xy=(50+col*680,190+row*60)
        else:xy=(50,50+i*48)
        draw.text(xy,line,font=font,fill='black')
    top=100+len(lines)*48
    for i,row in enumerate(rows):
        for j,cell in enumerate(row):
            x=50+j*(1250//len(row));y=top+i*52
            draw.rectangle((x-5,y-4,x+1250//len(row)-6,y+45),outline='#444444')
            draw.text((x,y),cell,font=font,fill='black')
    if layout==2:im=im.rotate(1.5,expand=True,fillcolor='white')
    if layout==4:im=im.filter(ImageFilter.GaussianBlur(.45))
    return im


def native_pdf(lines, rows, layout):
    doc=pdfium.PdfDocument.new()
    text=lines+[' | '.join(row) for row in rows]
    # Each PDF text object has real coordinates; native reading order is measured.
    groups=[text] if layout!=6 else [text[:len(text)//2],text[len(text)//2:]]
    for group in groups:
        stream='BT /F1 13 Tf 35 950 Td\n'+'\n'.join(('0 -28 Td\n' if i else '')+'('+line.replace('\\','\\\\').replace('(','\\(').replace(')','\\)')+') Tj' for i,line in enumerate(group))+'\nET'
        objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
          '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 700 1000] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
          '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',f'<< /Length {len(stream.encode("ascii"))} >>\nstream\n{stream}\nendstream']
        output='%PDF-1.4\n';offsets=[]
        for i,obj in enumerate(objects,1):offsets.append(len(output.encode('ascii')));output+=f'{i} 0 obj\n{obj}\nendobj\n'
        xref=len(output.encode('ascii'));output+='xref\n0 6\n0000000000 65535 f \n'+''.join(f'{v:010d} 00000 n \n' for v in offsets)+f'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n'
        source=pdfium.PdfDocument(output.encode('ascii'));doc.import_pages(source);source.close()
    out=io.BytesIO();doc.save(out);doc.close();return out.getvalue()


def generate():
    STORE.mkdir(parents=True,exist_ok=True);manifest=STORE/'manifest.json'
    if manifest.exists():return json.loads(manifest.read_text(encoding='utf-8'))
    cases=[]
    for fi,family in enumerate(FAMILIES):
        for layout,fmt in enumerate(FORMATS):
            n=1000+fi*8+layout;lines,rows,truth=content(family,n)
            extras=[]
            if fmt=='docx':
                data=make_docx(lines,rows,layout)
                if layout==7:extras=['Specimen header annotation','Specimen footer annotation','Merged evidence heading','Nested specimen','Topic','Validation','Floating specimen text','Additional evidence','नमूना शिक्षा और कार्य अनुभव']
            elif fmt=='pdf':data=native_pdf(lines,rows,layout)
            else:
                image=raster(lines,rows,layout);out=io.BytesIO()
                if fmt=='hybrid-pdf':
                    base=pdfium.PdfDocument(native_pdf(lines[:3],[],0));other=io.BytesIO();image.save(other,format='PDF',resolution=140);scan=pdfium.PdfDocument(other.getvalue());base.import_pages(scan);base.save(out);base.close();scan.close()
                else:image.save(out,format='PDF' if fmt=='scanned-pdf' else 'JPEG' if fmt=='jpeg' else 'PNG')
                data=out.getvalue()
            suffix='pdf' if 'pdf' in fmt else 'jpg' if fmt=='jpeg' else fmt
            path=STORE/f'specimen-{n}.{suffix}';path.write_bytes(data)
            expected=lines+[cell for row in rows for cell in row]+extras
            cases.append(dict(id=f'specimen-{n}',family=family,format=fmt,layout=LAYOUTS[layout],
                split='development' if layout==0 else 'validation' if layout==1 else 'held-out',
                file=path.name,sha256=hashlib.sha256(data).hexdigest(),text='\n'.join(expected),
                spans=expected,fields=truth,cells=rows,source='new authored synthetic; no previous fixtures imported'))
    manifest.write_text(json.dumps(dict(frozenBeforeEvaluation=True,layoutRecipes=len(LAYOUTS),cases=cases),ensure_ascii=False,indent=2),encoding='utf-8')
    return json.loads(manifest.read_text(encoding='utf-8'))


def distance(a,b):
    row=list(range(len(b)+1))
    for i,x in enumerate(a):
        nxt=[i+1]
        for j,y in enumerate(b):nxt.append(min(nxt[-1]+1,row[j+1]+1,row[j]+(x!=y)))
        row=nxt
    return row[-1]


def evaluate(label, phase='phase661'):
    from app.document_intelligence.pipeline import analyze
    from app.core.config import settings
    settings.OCR_SECONDARY_ENABLED=False
    corpus=generate();records=[];proc=psutil.Process()
    target=ROOT/f'docs/testing/results/{phase}-documents-{label}.json'
    for case in corpus['cases']:
        data=(STORE/case['file']).read_bytes();assert hashlib.sha256(data).hexdigest()==case['sha256']
        samples=[];stop=threading.Event()
        def sample():
            while not stop.wait(.05):samples.append(proc.memory_info().rss)
        thread=threading.Thread(target=sample,daemon=True);thread.start();start=time.perf_counter();cpu=time.process_time()
        row={k:case[k] for k in ('id','family','format','layout','split','sha256')}
        try:
            result=analyze(data,'UNKNOWN');raw=' '.join(result['rawText'].split());expected=' '.join(case['text'].split())
            values={f['key']:str(f.get('normalized') or '') for f in result['fields']};truth=case['fields']
            match=sum(values.get(k)==v for k,v in truth.items());wrong=sum(bool(values.get(k)) and values[k]!=v for k,v in truth.items())
            cells=[str(v) for t in result['tables'] for v in t.get('headers',[])]+[str(v) for t in result['tables'] for r in t.get('rows',[]) for v in r.get('cells',[])]
            wanted=[v for r in case['cells'] for v in r];numeric=[v for v in wanted if re.fullmatch(r'[\d.,]+',v)]
            table_matrices=[[str(v) for v in t.get('headers',[])]+[str(v) for r in t.get('rows',[]) for v in r.get('cells',[])] for t in result['tables']]
            row.update(status=result['status'],detectedType=result['detectedType'],fieldMatches=match,annotatedFields=len(truth),wrongFields=wrong,missingFields=len(truth)-match-wrong,
                characterErrorRate=distance(expected,raw)/max(1,len(expected)),wordErrorRate=distance(expected.split(),raw.split())/max(1,len(expected.split())),
                completeSpans=sum(' '.join(s.split()) in raw for s in case['spans']),annotatedSpans=len(case['spans']),
                # Position-preserving row-cell comparisons, never bag-only "accuracy".
                tableCellsMatched=sum(i<len(cells) and v==cells[i] for i,v in enumerate(wanted)),annotatedCells=len(wanted),
                # Corrected table-scoped measure: unrelated tables must not
                # insert headers into the middle of the expected table's rows.
                alignedTableCellsMatched=max([sum(i<len(matrix) and v==matrix[i] for i,v in enumerate(wanted)) for matrix in table_matrices] or [0]),
                identicalTableCandidates=len(table_matrices)-len({tuple(v) for v in table_matrices}),
                numericTokensMatched=sum(v in raw for v in numeric),annotatedNumericTokens=len(numeric),
                duplicateLines=sum(n-1 for s,n in collections.Counter(result['rawText'].splitlines()).items() if s.strip() and n>1),
                externalRequests=result['aiFallback']['externalRequests'],timings=result['timings'],
                nativePages=sum(p['method'] in ['pdf-text','docx-text'] for p in result['pages']),pages=len(result['pages']))
        except Exception as exc:row.update(status='FAILED',errorClass=type(exc).__name__)
        finally:stop.set();thread.join()
        row.update(durationMs=round((time.perf_counter()-start)*1000,2),cpuSeconds=round(time.process_time()-cpu,3),sampledPeakRssBytes=max(samples or [proc.memory_info().rss]));records.append(row)
        target.write_text(json.dumps(dict(manifestSha256=hashlib.sha256((STORE/'manifest.json').read_bytes()).hexdigest(),syntheticOnly=True,
            baselineHead='85de2cf' if phase=='phase662' else '48a12f4',secondaryEnabled=False,records=records),indent=2)+'\n')
        print(case['id'],case['format'],row['status'],round(row['durationMs']),flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('action',choices=['freeze','baseline','final']);p.add_argument('--phase',default='phase661',choices=['phase661','phase662']);a=p.parse_args()
    if a.action=='freeze':
        c=generate();print(json.dumps(dict(documents=len(c['cases']),layouts=c['layoutRecipes'],splits=dict(collections.Counter(x['split'] for x in c['cases'])),manifestSha256=hashlib.sha256((STORE/'manifest.json').read_bytes()).hexdigest())))
    else:evaluate(a.action,a.phase)
