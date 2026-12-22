"""Balanced new frozen synthetic designs. Format is not confounded with layout.

20 authored designs x six encodings, NOT 120 independent layouts. No old
document content/annotations imported. Rendering helpers only are reused.
"""
import io,json,hashlib,argparse,time,statistics,math
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageEnhance
from docx import Document
import pypdfium2 as pdfium
from benchmark_phase661_documents import native_pdf,distance
import psutil
ROOT=Path(__file__).resolve().parents[2];STORE=ROOT/'.local-tools/phase662-heldout'
RECORDS=[
('academic','SENIOR SECONDARY EXAMINATION MARKSHEET',[('Student Name','Specimen River'),('Institution','Fictional Ridge Academy'),('Passing Year','2024'),('Obtained Marks','249'),('Maximum Marks','300'),('Percentage','83.00%')],{'fullName':'Specimen River','institution':'Fictional Ridge Academy','passingYear':'2024','obtainedMarks':'249','maximumMarks':'300','percentage':'83.00'},[['Subject','Maximum','Obtained'],['Algorithms','100','87'],['Networks','100','79'],['Writing','100','83']]),
('degree','DEGREE CERTIFICATE',[('Student Name','Specimen River'),('University','Fictional Ridge University'),('Qualification','Bachelor of Applied Science'),('Award Date','2025-08-12')],{'fullName':'Specimen River','university':'Fictional Ridge University','qualification':'Bachelor of Applied Science','awardDate':'2025-08-12'},[]),
('resume','CURRICULUM VITAE',[('Full Name','Specimen River'),('Email','river@example.test'),('Phone','+14165550987'),('Location','Test District'),('Summary','Develops accessible climate tools using Python.'),('Skills','Python, React, PostgreSQL')],{'fullName':'Specimen River','email':'river@example.test','phone':'+14165550987','location':'Test District'},[]),
('employment','EMPLOYMENT CERTIFICATE',[('Employee Name','Specimen River'),('Organization','Fictional Ridge Labs'),('Designation','Platform Engineer'),('Start Date','2022-05-01'),('End Date','2025-07-31')],{'fullName':'Specimen River','organization':'Fictional Ridge Labs','jobTitle':'Platform Engineer','startDate':'2022-05-01','endDate':'2025-07-31'},[]),
('english','IELTS TEST REPORT',[('Candidate Name','Specimen River'),('Test Date','2025-08-12'),('Overall Band','7.5'),('Listening','8.0'),('Reading','7.5'),('Writing','7.0'),('Speaking','7.0')],{'fullName':'Specimen River','testDate':'2025-08-12','overall':'7.5','listening':'8.0','reading':'7.5','writing':'7.0','speaking':'7.0'},[]),
('passport','PASSPORT SPECIMEN NOT VALID FOR TRAVEL',[('Full Name','Specimen River'),('Passport Number','Z8765432'),('Nationality','UTO'),('Date of Birth','2001-04-17'),('Issue Date','2022-08-09'),('Expiry Date','2032-08-08')],{'fullName':'Specimen River','passportNumber':'Z8765432','nationality':'UTO','dateOfBirth':'2001-04-17','issueDate':'2022-08-09','expiryDate':'2032-08-08'},[]),
('bank','BANK STATEMENT',[('Account Holder','Specimen River'),('Bank Name','Fictional Ridge Bank'),('Currency','GBP'),('Opening Balance','1375.25'),('Closing Balance','1585.75'),('Statement Start','2025-02-01'),('Statement End','2025-02-28')],{'fullName':'Specimen River','bankName':'Fictional Ridge Bank','currency':'GBP','openingBalance':'1375.25','closingBalance':'1585.75','statementStart':'2025-02-01','statementEnd':'2025-02-28'},[['Date','Description','Debit','Credit','Balance'],['2025-02-08','Grant','0.00','300.00','1675.25'],['2025-02-16','Books','89.50','0.00','1585.75']]),
('loan','EDUCATION LOAN SANCTION LETTER',[('Applicant Name','Specimen River'),('Lender','Fictional Ridge Bank'),('Loan Amount','825000.00'),('Currency','INR'),('Sanction Date','2025-04-19')],{'fullName':'Specimen River','loanAmount':'825000.00','currency':'INR','sanctionDate':'2025-04-19'},[]),
('scholarship','SCHOLARSHIP AWARD LETTER',[('Student Name','Specimen River'),('Scholarship Provider','Fictional Ridge Trust'),('Scholarship Amount','4750.00'),('Currency','EUR')],{'fullName':'Specimen River','scholarshipAmount':'4750.00','currency':'EUR'},[]),
('offer','UNIVERSITY OFFER LETTER',[('Student Name','Specimen River'),('University','Fictional Ridge University'),('Course','Master of Climate Computing'),('Intake','October 2027'),('Tuition Fee','21500.00'),('Currency','CAD')],{'fullName':'Specimen River','university':'Fictional Ridge University','course':'Master of Climate Computing','intake':'October 2027','tuitionFee':'21500.00','currency':'CAD'},[])]
FORMATS=['jpeg','png','scanned-pdf','hybrid-pdf','pdf','docx']

def freeze():
 STORE.mkdir(parents=True,exist_ok=True);target=STORE/'manifest.json'
 if target.exists():return json.loads(target.read_text(encoding='utf-8'))
 cases=[]
 for index,(family,title,pairs,truth,rows) in enumerate(RECORDS):
  for design in [0,1]:
   # The two designs test different relationships: two-column inline fields
   # versus vertically stacked labels/values. Both vary family table structure.
   lines=['SPECIMEN - FICTIONAL EVALUATION ONLY',title]
   lines += [f'{a}: {b}' for a,b in pairs] if not design else [part for a,b in pairs for part in [a+':',b]]
   image=Image.new('RGB',(1800,2200),'white');draw=ImageDraw.Draw(image);font=ImageFont.truetype('C:/Windows/Fonts/'+('arial.ttf' if not design else 'times.ttf'),30)
   draw.text((60,35),lines[0],font=font,fill='black');draw.text((60,100),title,font=font,fill='black')
   if not design:
    for i,(a,b) in enumerate(pairs):draw.text((60+(i%2)*880,190+(i//2)*72),f'{a}: {b}',font=font,fill='black')
    y=270+math.ceil(len(pairs)/2)*72
   else:
    for i,line in enumerate(lines[2:]):draw.text((100,190+i*49),line,font=font,fill='black')
    y=260+(len(lines)-2)*49
   for ri,row in enumerate(rows):
    for ci,cell in enumerate(row):
     x=60+ci*(1650//len(row));yy=y+ri*65
     if not design:draw.rectangle((x-5,yy-5,x+1650//len(row)-5,yy+55),outline='black',width=2)
     draw.text((x,yy),cell,font=font,fill='black')
   if index%3==0:image=image.rotate(-1.8 if not design else .8,expand=True,fillcolor='white')
   if index%3==1:image=ImageEnhance.Contrast(image).enhance(.85)
   for fmt in FORMATS:
    out=io.BytesIO();expected=lines+[' | '.join(r) for r in rows]
    if fmt=='docx':
     d=Document();d.add_heading(lines[0],0);d.add_heading(title,1)
     for line in lines[2:]:d.add_paragraph(line)
     if rows:
      t=d.add_table(rows=len(rows),cols=len(rows[0]))
      for ri,row in enumerate(rows):
       for ci,cell in enumerate(row):t.cell(ri,ci).text=cell
     d.save(out)
    elif fmt=='pdf':out.write(native_pdf(lines,rows,0))
    elif fmt=='hybrid-pdf':
     prefix=['SPECIMEN SUPPLEMENT','Source record follows on the scanned page.'];a=pdfium.PdfDocument(native_pdf(prefix,[],0));im=io.BytesIO();image.save(im,format='PDF',resolution=160);b=pdfium.PdfDocument(im.getvalue());a.import_pages(b);a.save(out);a.close();b.close();expected=prefix+expected
    else:image.save(out,format={'scanned-pdf':'PDF','jpeg':'JPEG','png':'PNG'}[fmt],**({'resolution':160} if fmt=='scanned-pdf' else {}))
    blob=out.getvalue();suffix='pdf' if 'pdf' in fmt else 'jpg' if fmt=='jpeg' else fmt;name=f'specimen-{family}-{design}.{suffix}'
    # Scanned/hybrid/native PDFs need distinct paths despite the same extension.
    name=f'{family}-{design}-{fmt}.{suffix}';(STORE/name).write_bytes(blob)
    cases.append(dict(id=f'{family}-{design}-{fmt}',family=family,design=f'{family}-'+('paired-columns' if not design else 'stacked-labels'),format=fmt,file=name,sha256=hashlib.sha256(blob).hexdigest(),fields=truth,cells=rows,text='\n'.join(expected),split='held-out'))
 manifest=dict(syntheticOnly=True,frozenBeforeEvaluation=True,documentDesigns=20,layoutRelationshipFamilies=2,balancedEncodings=True,cases=cases)
 target.write_text(json.dumps(manifest,indent=2)+'\n');(ROOT/'docs/testing/results/phase662-heldout-manifest.json').write_bytes(target.read_bytes());return manifest

def evaluate(phase="phase662"):
 from app.document_intelligence.pipeline import analyze
 from app.core.config import settings
 settings.OCR_SECONDARY_ENABLED=False
 corpus=freeze();records=[];proc=psutil.Process()
 for c in corpus['cases']:
  data=(STORE/c['file']).read_bytes();assert hashlib.sha256(data).hexdigest()==c['sha256'];start=time.perf_counter();cpu=time.process_time()
  row={k:c[k] for k in ['id','family','format','design','sha256']}
  try:
   r=analyze(data,'UNKNOWN');fields={f['key']:f.get('normalized') for f in r['fields']};raw=' '.join(r['rawText'].split());expected=' '.join(c['text'].split());wanted=[v for rr in c['cells'] for v in rr]
   matrices=[t['headers']+[v for rr in t['rows'] for v in rr['cells']] for t in r['tables']];correct=sum(fields.get(k)==v for k,v in c['fields'].items());wrong=sum(fields.get(k) not in [None,'',v] for k,v in c['fields'].items())
   row.update(status=r['status'],detectedType=r['detectedType'],fieldMatches=correct,annotatedFields=len(c['fields']),wrongFields=wrong,missingFields=len(c['fields'])-correct-wrong,
    characterErrorRate=distance(expected,raw)/max(1,len(expected)),wordErrorRate=distance(expected.split(),raw.split())/max(1,len(expected.split())),annotatedCells=len(wanted),alignedTableCellsMatched=max([sum(i<len(m) and v==m[i] for i,v in enumerate(wanted)) for m in matrices] or [0]),
    numericFields=sum(v.replace('.','').isdigit() for v in c['fields'].values()),numericFieldsMatched=sum(v.replace('.','').isdigit() and fields.get(k)==v for k,v in c['fields'].items()),externalRequests=r['aiFallback']['externalRequests'],timings=r['timings'])
  except Exception as exc:row.update(status='FAILED',errorClass=type(exc).__name__)
  row.update(durationMs=(time.perf_counter()-start)*1000,cpuSeconds=time.process_time()-cpu,rssAtCompletionBytes=proc.memory_info().rss);records.append(row)
  (ROOT/f'docs/testing/results/{phase}-heldout.json').write_text(json.dumps(dict(syntheticOnly=True,manifestSha256=hashlib.sha256((STORE/'manifest.json').read_bytes()).hexdigest(),records=records),indent=2)+'\n');print(c['id'],row['status'],flush=True)

if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('action',choices=['freeze','evaluate']);p.add_argument('--phase663',action='store_true');a=p.parse_args()
 if a.action=='freeze':print(json.dumps(dict(documents=len(freeze()['cases']),designs=20,layoutRelationshipFamilies=2)))
 else:evaluate("phase663-regression" if a.phase663 else "phase662")
