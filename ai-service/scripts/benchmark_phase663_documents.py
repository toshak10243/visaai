"""New synthetic evaluation: thirty semantic designs, six encodings.

Structural recipes are disclosed, not counted as independent real documents.
Never tune on the held-out output. Original frozen bytes/truth are immutable.
"""
import argparse, hashlib, io, json, math, time, re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from docx import Document
import pypdfium2 as pdfium
from benchmark_phase661_documents import native_pdf, distance

ROOT = Path(__file__).resolve().parents[2]
STORE = ROOT/'.local-tools/phase663-heldout'
OUT = ROOT/'docs/testing/results'
FORMATS = ['png','jpeg','scanned-pdf','hybrid-pdf','pdf','docx']


def designs():
    # New values, paragraph contents and schemas; no previous truth imported.
    rows = []
    for i in range(10):
        person = f'Specimen Cedar {i}'
        pairs = [('Student Name',person),('Institution',f'Fictional Beacon College {i}'),('Passing Year','2023')]
        table = [
            [['Subject','Maximum','Obtained'],['Ecology','80','61'],['Logic','80','68']],
            [['Subject','Obtained','Maximum'],['History','73','100'],['Geometry','82','100']],
            [['Code','Subject','Maximum','Obtained'],['A14','Ethics','60','48'],['A29','Design','60','51']],
            [['Subject','Theory','Practical','Total'],['Physics','51','23','74'],['Chemistry','54','22','76']],
            [['Subject','Credits','Grade'],['Literature','4','A'],['Sociology','3','B']],
            [['Subject','Maximum','Obtained'],['Data\nStructures','100','86'],['Earth\nSciences','100','77']],
            [['Subject','Maximum','Obtained'],['Civics','100',''],['Statistics','100','81']],
            [['Subject','Maximum','Obtained','Grade'],['Philosophy','100','79','B'],['Astronomy','100','88','A']],
            [['Semester','Subject','Credits','Grade'],['I','Economics','3','A'],['II','Ecology','4','B']],
            [['Subject','Maximum','Obtained'],['Hindi','100','84'],['English','100','87']],
        ][i]
        rows.append(dict(id=f'academic-{i}',family='academic',title='ACADEMIC TRANSCRIPT',pairs=pairs,
                         fields={'fullName':person,'institution':pairs[1][1],'passingYear':'2023'},table=table))
    for i in range(10):
        person=f'Specimen Rowan {i}'
        pairs=[('Account Holder',person),('Bank Name',f'Fictional Harbor Bank {i}'),('Currency','EUR')]
        tables=[
            [['Date','Description','Debit','Credit','Balance'],['2025-03-04','Transfer','0.00','240.00','1640.00'],['2025-03-19','Travel','67.25','0.00','1572.75']],
            [['Date','Credit','Debit','Balance'],['2025-03-04','240.00','0.00','1640.00'],['2025-03-19','0.00','67.25','1572.75']],
            [['Description','Amount','Currency'],['Rent','650.50','EUR'],['Books','42.75','EUR']],
            [['Item','Quantity','Price'],['Paper','4','13.50'],['Pencil','8','2.25']],
            [['Date','Description','Amount'],['2025-03-04','Study\ngrant','240.00'],['2025-03-19','Rail\nticket','67.25']],
            [['Description','Debit','Credit'],['Grant','','240.00'],['Travel','67.25','']],
            [['Fee','Amount','Currency'],['Tuition','16400.00','EUR'],['Insurance','420.00','EUR']],
            [['Date','Reference','Balance'],['2025-03-04','RF201','1640.00'],['2025-03-19','RF309','1572.75']],
            [['Description','Currency','Amount'],['Accommodation','EUR','650.50'],['Deposit','EUR','210.00']],
            [['Item','Price','Quantity'],['Notebook','13.50','4'],['Marker','2.25','8']],
        ]
        rows.append(dict(id=f'financial-{i}',family='financial',title='BANK STATEMENT',pairs=pairs,
                         fields={'fullName':person,'bankName':pairs[1][1],'currency':'EUR'},table=tables[i]))
    specs=[
        ('degree','academic','DEGREE CERTIFICATE',[('Student Name','Specimen Fern'),('University','Fictional Harbor University'),('Qualification','Bachelor of Marine Science')],{'fullName':'Specimen Fern','university':'Fictional Harbor University'}),
        ('resume','resume','CURRICULUM VITAE',[('Full Name','Specimen Elm'),('Email','elm@example.test'),('Location','Fictional Borough'),('Summary','Builds accessible laboratory tools and maintains reproducible test suites.'),('Skills','Go, Kotlin, Terraform')],{'fullName':'Specimen Elm','email':'elm@example.test','location':'Fictional Borough'}),
        ('employment','employment','EMPLOYMENT CERTIFICATE',[('Employee Name','Specimen Ash'),('Organization','Fictional Harbor Labs'),('Designation','Research Engineer'),('Start Date','2021-09-01'),('End Date','2025-01-31')],{'fullName':'Specimen Ash','organization':'Fictional Harbor Labs','jobTitle':'Research Engineer'}),
        ('english','english','PTE ACADEMIC SCORE REPORT',[('Candidate Name','Specimen Maple'),('Overall Score','76'),('Test Date','2025-06-18')],{'fullName':'Specimen Maple','overall':'76'}),
        ('passport','passport','PASSPORT SPECIMEN NOT VALID',[('Full Name','Specimen Pine'),('Passport Number','R7654321'),('Nationality','UTO'),('Date of Birth','2000-11-23')],{'fullName':'Specimen Pine','passportNumber':'R7654321','nationality':'UTO','dateOfBirth':'2000-11-23'}),
        ('loan','funding','EDUCATION LOAN SANCTION LETTER',[('Applicant Name','Specimen Birch'),('Loan Amount','935000.00'),('Currency','INR')],{'fullName':'Specimen Birch','loanAmount':'935000.00','currency':'INR'}),
        ('scholarship','funding','SCHOLARSHIP AWARD LETTER',[('Student Name','Specimen Willow'),('Scholarship Amount','3250.00'),('Currency','GBP')],{'fullName':'Specimen Willow','scholarshipAmount':'3250.00','currency':'GBP'}),
        ('offer','university','UNIVERSITY OFFER LETTER',[('Student Name','Specimen Hazel'),('University','Fictional Harbor University'),('Course','Master of Coastal Engineering'),('Tuition Fee','18400.00'),('Currency','CAD')],{'fullName':'Specimen Hazel','university':'Fictional Harbor University','tuitionFee':'18400.00'}),
        ('unknown','UNKNOWN','LABORATORY EQUIPMENT MEMO',[('Reference','EQ-209'),('Storage','Cabinet C')],{}),
        ('mixed','UNKNOWN','SPECIMEN MEETING NOTES',[('Topic','Community garden planning'),('Next Step','Request an accessible venue')],{}),
    ]
    rows += [dict(id=a,family=b,title=c,pairs=d,fields=e,table=[]) for a,b,c,d,e in specs]
    return rows


def freeze():
    STORE.mkdir(parents=True,exist_ok=True);path=STORE/'manifest.json'
    if path.exists():return json.loads(path.read_text(encoding='utf-8'))
    cases=[]
    for i,d in enumerate(designs()):
        style=i%6
        lines=['SPECIMEN - FICTIONAL QUALITY EVALUATION',d['title']]
        lines += [f'{k}: {v}' for k,v in d['pairs']]
        im=Image.new('RGB',(1900,2400),'white');draw=ImageDraw.Draw(im)
        font=ImageFont.truetype('C:/Windows/Fonts/'+('times.ttf' if style in [2,5] else 'arial.ttf'),30)
        draw.text((60,40),lines[0],font=font,fill='black');draw.text((60,100),lines[1],font=font,fill='black')
        for n,(k,v) in enumerate(d['pairs']):
            if style in [1,4]:
                x=70+n%2*900;y=190+n//2*100
            else:x=70;y=190+n*90
            if style in [2,5]:draw.text((x,y),k+':',font=font,fill='black');draw.text((x+420,y),v,font=font,fill='black')
            else:draw.text((x,y),f'{k}: {v}',font=font,fill='black')
        y=820
        for ri,row in enumerate(d['table']):
            for ci,cell in enumerate(row):
                x=70+ci*1700//len(row)
                if style in [0,3,4]:draw.rectangle((x-5,y-5,x+1700//len(row)-5,y+90),outline='black',width=2)
                draw.multiline_text((x,y),cell,font=font,fill='black',spacing=3)
            y+=100
        if style in [1,5]:im=im.rotate(1.25 if style==1 else -1.1,expand=True,fillcolor='white')
        for fmt in FORMATS:
            out=io.BytesIO()
            if fmt=='docx':
                doc=Document();doc.add_heading(lines[0],0);doc.add_heading(lines[1],1)
                for line in lines[2:]:doc.add_paragraph(line)
                if d['table']:
                    t=doc.add_table(rows=len(d['table']),cols=len(d['table'][0]))
                    for ri,row in enumerate(d['table']):
                        for ci,cell in enumerate(row):t.cell(ri,ci).text=cell
                doc.sections[0].footer.add_paragraph('SPECIMEN private synthetic footer')
                doc.save(out)
            elif fmt=='pdf':out.write(native_pdf(lines,[[c.replace('\n',' ') for c in row] for row in d['table']],0))
            elif fmt=='hybrid-pdf':
                a=pdfium.PdfDocument(native_pdf(['SPECIMEN COVER','Following page contains the supporting synthetic record.'],[],0));scan=io.BytesIO();im.save(scan,format='PDF',resolution=170);b=pdfium.PdfDocument(scan.getvalue());a.import_pages(b);a.save(out);a.close();b.close()
            else:im.save(out,format={'png':'PNG','jpeg':'JPEG','scanned-pdf':'PDF'}[fmt],**({'resolution':170} if fmt=='scanned-pdf' else {}))
            blob=out.getvalue();name=d['id']+'-'+fmt+('.pdf' if 'pdf' in fmt else '.jpg' if fmt=='jpeg' else '.'+fmt);(STORE/name).write_bytes(blob)
            cases.append(dict(id=d['id']+'-'+fmt,file=name,family=d['family'],format=fmt,design=d['id'],structuralRecipe=style,fields=d['fields'],cells=d['table'],expectedText='\n'.join(lines+[' | '.join(r) for r in d['table']]),sha256=hashlib.sha256(blob).hexdigest()))
    m=dict(syntheticOnly=True,frozenBeforeEvaluation=True,semanticDesigns=30,structuralRecipes=6,encodedFiles=180,cases=cases)
    path.write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');(OUT/'phase663-heldout-manifest.json').write_bytes(path.read_bytes());return m


def evaluate(output_name='phase663-heldout.json', native_refresh=False):
    import psutil
    from app.document_intelligence.pipeline import analyze
    from app.core.config import settings
    settings.OCR_SECONDARY_ENABLED=False
    proc=psutil.Process();rows=[]
    previous={r['id']:r for r in json.loads((OUT/output_name).read_text())['records']} if native_refresh else {}
    for c in freeze()['cases']:
        if native_refresh and c['format']!='pdf':
            rows.append(previous[c['id']]);continue
        blob=(STORE/c['file']).read_bytes();assert hashlib.sha256(blob).hexdigest()==c['sha256']
        started=time.perf_counter();cpu=time.process_time()
        try:
            r=analyze(blob,'UNKNOWN');fields={f['key']:f['normalized'] for f in r['fields']};truth=[v.replace('\n',' ') for row in c['cells'] for v in row]
            tables=[[v.replace('\n',' ') for v in t['headers']]+[v.replace('\n',' ') for row in t['rows'] for v in row['cells']] for t in r['tables']]
            hits=sum(fields.get(k)==v for k,v in c['fields'].items());wrong=sum(fields.get(k) not in [None,'',v] for k,v in c['fields'].items())
            detected='english' if r['detectedType'] in ['ielts','pte','toefl','duolingo'] else r['detectedType']
            row=dict(id=c['id'],format=c['format'],family=c['family'],design=c['design'],fieldMatches=hits,annotatedFields=len(c['fields']),wrongFields=wrong,missingFields=len(c['fields'])-hits-wrong,detectedType=r['detectedType'],familyClassificationCorrect=detected==c['family'],
                     alignedTableCellsMatched=max([sum(i<len(t) and value==t[i] for i,value in enumerate(truth)) for t in tables] or [0]),annotatedCells=len(truth),timings=r['timings'],externalRequests=r['aiFallback']['externalRequests'],status=r['status'])
            expected_text=' '.join(c['expectedText'].split()).casefold()
            actual_text=' '.join(r['rawText'].split()).casefold()
            numeric=list(set(re.findall(r'(?<!\w)\d+(?:[.,]\d+)*(?!\w)',c['expectedText'])))
            actual_numeric=set(re.findall(r'(?<!\w)\d+(?:[.,]\d+)*(?!\w)',r['rawText']))
            numeric_fields={k:v for k,v in c['fields'].items() if re.fullmatch(r'\d+(?:[.,]\d+)*',v)}
            populated=[f for f in r['fields'] if f['normalized'] is not None]
            row.update(characterErrorRate=distance(expected_text,actual_text)/max(1,len(expected_text)),
                       wordErrorRate=distance(expected_text.split(),actual_text.split())/max(1,len(expected_text.split())),
                       uniquePrintedNumericTokens=len(numeric),numericTokensRecognized=sum(v in actual_numeric for v in numeric),
                       numericFields=len(numeric_fields),numericFieldsMatched=sum(fields.get(k)==v for k,v in numeric_fields.items()),
                       fieldDetails={k:dict(expected=v,actual=fields.get(k),matched=fields.get(k)==v) for k,v in c['fields'].items()},
                       annotatedTable=c['cells'],actualTableCandidates=tables,
                       populatedFields=len(populated),directSourceFields=sum(bool(f.get('source')) for f in populated),
                       derivedFields=sum(f.get('origin')=='calculated' for f in populated),
                       pageTimings=[p.get('quality',{}).get('timings',{}) for p in r['pages']])
        except Exception as error:row=dict(id=c['id'],format=c['format'],family=c['family'],status='FAILED',errorClass=type(error).__name__)
        row.update(durationMs=(time.perf_counter()-started)*1000,cpuSeconds=time.process_time()-cpu,completionRssBytes=proc.memory_info().rss);rows.append(row)
        (OUT/output_name).write_text(json.dumps(dict(syntheticOnly=True,dataset='exposed-development' if output_name.startswith('phase664') else 'heldout-at-original-freeze',records=rows),indent=2)+'\n');print(c['id'],row['status'],flush=True)
    if native_refresh:
        (OUT/output_name).write_text(json.dumps(dict(syntheticOnly=True,dataset='exposed-development',nativeRefresh=True,refreshScope='Thirty searchable PDF cases re-extracted after final delimiter-order correction; other first-pass observations retained.',records=rows),indent=2)+'\n')


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('action',choices=['freeze','evaluate']);p.add_argument('--phase664',action='store_true');p.add_argument('--native-refresh',action='store_true');a=p.parse_args()
    if a.action=='freeze':print(json.dumps({k:v for k,v in freeze().items() if k!='cases'}))
    else:
        if a.native_refresh and not a.phase664:raise SystemExit('Never overwrite historical baseline using refresh')
        evaluate('phase664-exposed-documents.json' if a.phase664 else 'phase663-heldout.json',a.native_refresh)
