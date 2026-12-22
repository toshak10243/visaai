"""Candidate retrieval AND support screening, with explicit labelled abstention.
Old exposed150 queries are development only. New150 are frozen acceptance.
"""
import argparse,json,hashlib,time,subprocess,statistics,math
from pathlib import Path
from app.knowledge.embedding import Embedder
ROOT=Path(__file__).resolve().parents[2]
# New explicit intents, not downloaded personal/public source material.
FACTS=[
('projects','Rust ledger project reconciles warehouse events.','Rust ledger project','Rust ledger परियोजना','Rust ledger wala project'),
('projects','IoT air monitoring project measures particulate pollution.','IoT air monitoring project','IoT air monitoring परियोजना','IoT air monitoring ka project'),
('projects','GIS farming project maps irrigation coverage.','GIS farming project','GIS farming परियोजना','GIS farming wala project'),
('projects','Museum accessibility project implements keyboard navigation.','Museum accessibility project','Museum accessibility परियोजना','Museum accessibility ka project'),
('projects','Rail transport project simulates passenger demand.','Rail transport project','Rail transport परियोजना','Rail transport wala project'),
('projects','Wildlife vision project classifies bird migration images.','Wildlife vision project','Wildlife vision परियोजना','Wildlife vision ka project'),
('projects','Archive search project retrieves historical newspaper passages.','Archive search project','Archive search परियोजना','Archive search wala project'),
('projects','Renewable battery project optimizes charging schedules.','Renewable battery project','Renewable battery परियोजना','Renewable battery ka project'),
('skills','Technical skills include Go goroutines and distributed tracing.','Go distributed tracing skills','Go distributed tracing कौशल','Go distributed tracing ki skills'),
('skills','Technical skills include Kotlin coroutines and Android testing.','Kotlin Android skills','Kotlin Android कौशल','Kotlin Android ki skills'),
('skills','Technical skills include Terraform infrastructure and cloud networking.','Terraform networking skills','Terraform networking कौशल','Terraform networking ki skills'),
('skills','Technical skills include Blender animation and three dimensional modelling.','Blender animation skills','Blender animation कौशल','Blender animation ki skills'),
('education','Education included statistics probability and experimental design.','statistics experimental education','statistics experimental शिक्षा','statistics experimental ki padhai'),
('education','Education included ecology biodiversity and wetland field research.','ecology biodiversity education','ecology biodiversity शिक्षा','ecology biodiversity ki padhai'),
('education','Education included linguistics phonetics and translation research.','linguistics translation education','linguistics translation शिक्षा','linguistics translation ki padhai'),
('employment','Employment as a database administrator included PostgreSQL backup recovery.','database administrator employment','database administrator अनुभव','database administrator ka experience'),
('employment','Employment as a laboratory technician included microscope calibration.','laboratory technician employment','laboratory technician अनुभव','laboratory technician ka experience'),
('employment','Employment as an accessibility researcher included screenreader audits.','accessibility researcher employment','accessibility researcher अनुभव','accessibility researcher ka experience'),
('achievements','Award for an affordable prosthetic prototype was recorded in the confirmed specimen.','prosthetic prototype award','prosthetic prototype पुरस्कार','prosthetic prototype ka award'),
('achievements','Award for community science outreach was recorded in the confirmed specimen.','community science award','community science पुरस्कार','community science ka award'),
('motivation','Student aspiration: wishes to study ocean engineering and maritime sustainability.','ocean engineering motivation','ocean engineering प्रेरणा','ocean engineering ki motivation'),
('motivation','Student aspiration: wishes to research healthcare accessibility and rehabilitation.','healthcare accessibility motivation','healthcare accessibility प्रेरणा','healthcare accessibility ki motivation'),
('programme','Fictional test programme Geospatial Science includes remote sensing modules; official source review required.','Geospatial Science programme','Geospatial Science programme जानकारी','Geospatial Science programme ki details'),
('programme','Fictional test programme Human Computer Interaction includes usability modules; source review required.','Human Computer Interaction programme','Human Computer Interaction programme जानकारी','Human Computer Interaction programme ki details'),
('immigration','Fictional source observation: health insurance evidence requires current official review; no visa approval assertion.','health insurance evidence','health insurance evidence जानकारी','health insurance evidence ki details')]
NEGATIVE=[
('tomorrow weather forecast','कल मौसम कैसा होगा','kal mausam kaisa hoga'),('football trophy winner','फुटबॉल विजेता कौन है','football ka winner kaun hai'),
('sourdough recipe ingredients','रोटी बनाने की विधि','roti kaise banti hai'),('lottery winning prediction','लॉटरी विजेता बताओ','lottery ka number batao'),
('Mars population forecast','मंगल की जनसंख्या बताओ','Mars ki population batao'),('celebrity birthday date','अभिनेता का जन्मदिन','actor ka birthday batao'),
('Rust ledger project won Nobel award','Rust ledger परियोजना Nobel पुरस्कार','Rust ledger project ka Nobel award'),
('GIS farming project has PhD qualification','GIS farming परियोजना PhD शिक्षा','GIS farming project ki PhD qualification'),
('Kotlin Android skills supporting 999999 users','Kotlin Android कौशल 999999 उपयोगकर्ता','Kotlin Android skills 999999 users'),
('Museum accessibility project uses COBOL','Museum accessibility परियोजना COBOL','Museum accessibility project mein COBOL'),
('Go tracing skills include ballet choreography','Go tracing कौशल ballet choreography','Go tracing skills mein ballet choreography'),
('laboratory employment at NASA mission control','laboratory अनुभव NASA mission control','laboratory employment NASA mission control'),
('ocean engineering motivation is a completed doctorate','ocean engineering प्रेरणा completed doctorate','ocean engineering motivation completed doctorate'),
('community award won Pulitzer literature prize','community पुरस्कार Pulitzer literature','community award Pulitzer literature prize'),
('Geospatial programme guarantees permanent residency','Geospatial programme guaranteed residency','Geospatial programme guaranteed residency hai'),
('Rust ledger exact bank balance','Rust ledger बैंक बैलेंस कितना है','Rust ledger bank balance kitna hai'),
('laboratory technician employment earned 900000 salary','laboratory technician अनुभव 900000 वेतन','laboratory technician employment 900000 salary'),
('ecology education from Harvard doctorate','ecology शिक्षा Harvard doctorate','ecology education Harvard doctorate'),
('Wildlife vision project detects all diseases','Wildlife vision परियोजना all diseases','Wildlife vision project all diseases'),
('Kotlin developer named Fictional Stranger','Kotlin developer named Fictional Stranger जानकारी','Kotlin developer named Fictional Stranger kaun'),
('every programme universally guarantees admission','हर programme admission guarantee','har programme admission guarantee'),
('Tell me about it','इसके बारे में बताओ','uske baare mein batao'),
('quantum volcano gardening','क्वांटम ज्वालामुखी बागवानी','quantum volcano gardening kya hai'),
('which missing passport was independently verified','कौन पासपोर्ट स्वतंत्र सत्यापित है','missing passport verified hai'),
('deleted student records from another account','दूसरे छात्र के हटाए रिकॉर्ड','dusre account ke deleted student records')]

def freeze():
 p=ROOT/'docs/testing/results/phase662-retrieval-manifest.json'
 if p.exists():return json.loads(p.read_text(encoding='utf-8'))
 sources=[dict(id=f'source-{i}',section=section,text=text,source=dict(page=i+1,method='synthetic-annotation')) for i,(section,text,*_) in enumerate(FACTS)]
 queries=[]
 for i,(_,_,*qs) in enumerate(FACTS):
  for lang,q in zip(['English','Hindi','Hinglish'],qs):queries.append(dict(text=q,gold=[f'source-{i}'],language=lang,intent=f'positive-{i}'))
 for i,qs in enumerate(NEGATIVE):
  for lang,q in zip(['English','Hindi','Hinglish'],qs):queries.append(dict(text=q,gold=[],language=lang,intent=f'negative-{i}'))
 data=dict(frozenBeforeEvaluation=True,syntheticOnly=True,positiveIntents=25,negativeIntents=25,sources=sources,queries=queries)
 p.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');return data

def metrics(rows,queries):
 pos=[(r,q) for r,q in zip(rows,queries) if q['gold']];neg=[r for r,q in zip(rows,queries) if not q['gold']]
 ranks=[next((i+1 for i,x in enumerate(r['accepted']) if x in q['gold']),999) for r,q in pos]
 return dict(positive=len(pos),negative=len(neg),negativeRejection=sum(not r['accepted'] for r in neg)/max(1,len(neg)),falseAcceptance=sum(bool(r['accepted']) for r in neg)/max(1,len(neg)),positiveFalseRejection=sum(not r['accepted'] for r,q in pos)/max(1,len(pos)),
  **{f'recallAt{k}':sum(r<=k for r in ranks)/max(1,len(ranks)) for k in [1,3,5]},mrr=sum(1/r if r<999 else 0 for r in ranks)/max(1,len(ranks)),
  evidencePrecision=sum(x in q['gold'] for r,q in pos for x in r['accepted'])/max(1,sum(len(r['accepted']) for r,q in zip(rows,queries))))

def evaluate(development=False,phase="phase662"):
 if development:
  data=json.loads((ROOT/'docs/testing/results/phase661-retrieval-manifest.json').read_text(encoding='utf-8'));label='development'
 else:data=freeze();label='heldout'
 model=Embedder();vectors=[]
 for i in range(0,len(data['sources']),8):vectors.extend(model.encode([x['text'] for x in data['sources'][i:i+8]]))
 query_vectors=[];times=[]
 for q in data['queries']:
  start=time.perf_counter();query_vectors.append(model.encode([q['text']],True)[0]);times.append((time.perf_counter()-start)*1000)
 request=dict(chunks=[dict(**s,vector=v) for s,v in zip(data['sources'],vectors)],queries=[dict(**q,vector=v) for q,v in zip(data['queries'],query_vectors)])
 js="""const fs=require('fs'),{retrieveChunks,semanticSupport}=require('./backend/dist/modules/documents/knowledge.engine'),{assessSupport}=require('./backend/dist/modules/documents/knowledge.support');const d=JSON.parse(fs.readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(d.queries.map(q=>{let c=retrieveChunks(d.chunks,q.text,'hybrid',q.vector),s=assessSupport(q.text,c,semanticSupport(d.chunks,q.vector)),scores=d.chunks.map(x=>({id:x.id,score:x.vector.reduce((sum,n,i)=>sum+n*q.vector[i],0)})).sort((a,b)=>b.score-a.score);return{candidates:c.map(x=>x.id),accepted:s.accepted.map(x=>x.id),conflicting:(s.conflicting||[]).map(x=>x.id),outcome:s.outcome,similarity:scores[0].score,margin:scores[0].score-scores[1].score}})));"""
 rows=json.loads(subprocess.check_output(['node','-e',js],input=json.dumps(request).encode(),cwd=ROOT))
 report=dict(dataset=label,queries=len(rows),metrics=metrics(rows,data['queries']),diagnostics=[dict(gold=q['gold'],language=q['language'],text=q['text'],**r) for r,q in zip(rows,data['queries'])] if development else None,byLanguage={lang:metrics([r for r,q in zip(rows,data['queries']) if q['language']==lang],[q for q in data['queries'] if q['language']==lang]) for lang in ['English','Hindi','Hinglish']},
  failures=[dict(queryIndex=i,language=q['language'],intent=q.get('intent'),gold=q['gold'],**r) for i,(r,q) in enumerate(zip(rows,data['queries'])) if bool(q['gold'])!=bool(r['accepted']) or(q['gold'] and r['accepted'] and r['accepted'][0] not in q['gold'])],
  embeddingP50Ms=statistics.median(times),embeddingP95Ms=sorted(times)[math.ceil(.95*len(times))-1],generation=False)
 (ROOT/f'docs/testing/results/{phase}-retrieval-{label}.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report['metrics']))

if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('action',choices=['freeze','development','heldout']);p.add_argument("--phase663",action="store_true");a=p.parse_args()
 if a.action=='freeze':print(json.dumps(dict(queries=len(freeze()['queries']),negative=75,positive=75)))
 else:evaluate(a.action=='development', 'phase663-exposed' if a.phase663 else 'phase662')
