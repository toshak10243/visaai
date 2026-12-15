"""Dedicated annotated missing/conflicting/table cases, separate from held-out corpus."""
import json,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tests'))
from intelligence_fixtures import pdf_fixture
from app.document_intelligence.pipeline import analyze_local

specimens=[
 ('academic','MARKSHEET\nStudent Name: Synthetic Specimen\nMaximum Marks: 500',{'obtainedMarks':None,'passingYear':None}),
 ('passport','PASSPORT\nFull Name: Synthetic Specimen\nPassport Number: SPECIMEN123',{'dateOfBirth':None,'expiryDate':None}),
 ('financial','BANK STATEMENT\nAccount Holder: Synthetic Specimen\nCurrency: EUR',{'openingBalance':None,'closingBalance':None}),
 ('ielts','IELTS\nCandidate Name: Synthetic Specimen\nListening: 8.0',{'overall':None,'testDate':None}),
]
records=[]
for index in range(20):
    kind,text,truth=specimens[index%4]
    text=text.replace('Synthetic Specimen','Synthetic Specimen '+str(index))
    result=analyze_local(pdf_fixture('SPECIMEN '+text),'other')
    fields={field['key']:field for field in result['fields']}
    records.append({'case':index,'expectedMissing':len(truth),'correctMissing':sum(key in fields and fields[key]['normalized'] is value and fields[key]['origin']=='missing' for key,value in truth.items()),'automaticAcceptanceCount':sum(not field['reviewRequired'] for field in result['fields'])})
table_records=[]
for separator in [' | ','\t','   ']:
    rows=[['Mathematics','100','87'],['Physics','100','81']]
    text='SPECIMEN MARKSHEET\nStudent Name: Synthetic Specimen\n'+separator.join(['Subject','Maximum','Obtained'])+'\n'+'\n'.join(separator.join(row) for row in rows)
    result=analyze_local(pdf_fixture(text),'marksheet_12')
    extracted=[row for table in result['tables'] for row in table['rows']]
    table_records.append({'separator':repr(separator),'annotatedCells':6,'matchedCells':sum(index<len(extracted) and column<len(extracted[index]['cells']) and extracted[index]['cells'][column]==value for index,row in enumerate(rows) for column,value in enumerate(row)), 'cellEvidenceAvailable':all('cellEvidence' in row for row in extracted)})
conflict=analyze_local(pdf_fixture('SPECIMEN PASSPORT\nFull Name: First Specimen\nFull Name: Second Specimen\nPassport Number: SPECIMEN123'),'passport')
report={'missingCases':records,'tables':table_records,'conflictDetected':any(finding['ruleId']=='field.conflict' and finding['field']=='fullName' for finding in conflict['findings']), 'limitations':['Generated development safety cases; no representative real-document accuracy claim.','All values require review; zero automatic acceptance does not prove zero OCR mistakes.','No recognition-confidence denominator on direct PDF text; high-confidence false-extraction rate is not estimated.','Table fixtures have explicit column boundaries; merged/borderless visual reconstruction remains limited.']}
(Path(__file__).resolve().parents[2]/'docs/testing/results/phase42-safety-metrics.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps({'missing':sum(row['correctMissing'] for row in records),'expectedMissing':sum(row['expectedMissing'] for row in records),'tableCells':sum(row['matchedCells'] for row in table_records),'expectedTableCells':18,'conflictDetected':report['conflictDetected']}))
