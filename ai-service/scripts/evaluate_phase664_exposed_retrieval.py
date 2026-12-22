"""Re-evaluate exposed queries without indexing or changing old evidence."""
import json,subprocess,time
from pathlib import Path
import httpx
from dotenv import dotenv_values

ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'docs/testing/results'
data=json.loads((OUT/'phase663-retrieval-manifest.json').read_text(encoding='utf8'))
key=dotenv_values(ROOT/'.env').get('OCR_SERVICE_KEY','')
start=time.perf_counter()
def vectors(texts,query):
    output=[]
    for i in range(0,len(texts),8):
        r=httpx.post('http://127.0.0.1:8003/embed',headers={'X-Service-Key':key},json=dict(texts=texts[i:i+8],query=query),trust_env=False,timeout=60);r.raise_for_status();output.extend(r.json()['vectors'])
    return output
for s,v in zip(data['sources'],vectors([s['text'] for s in data['sources']],False)):s['vector']=v
for q,v in zip(data['queries'],vectors([q['text'] for q in data['queries']],True)):q['vector']=v
js="""const fs=require('fs'),{retrieveChunks,semanticSupport}=require('./backend/dist/modules/documents/knowledge.engine'),{assessSupport}=require('./backend/dist/modules/documents/knowledge.support');const d=JSON.parse(fs.readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(d.queries.map(q=>{const c=retrieveChunks(d.sources,q.text,'hybrid',q.vector),s=assessSupport(q.text,c,semanticSupport(d.sources,q.vector));return {candidates:c.map(x=>x.id),accepted:s.accepted.map(x=>x.id),conflicting:s.conflicting.map(x=>x.id),outcome:s.outcome}})));"""
rows=json.loads(subprocess.check_output(['node','-e',js],input=json.dumps(data).encode(),cwd=ROOT))
for row,q in zip(rows,data['queries']):row.update(query=q['text'],gold=q['gold'],language=q['language'])
def metrics(records):
    p=[r for r in records if r['gold']];n=[r for r in records if not r['gold']]
    return dict(positive=len(p),positiveAccepted=sum(any(x in r['gold'] for x in r['accepted']) for r in p),negative=len(n),negativeRejected=sum(not r['accepted'] for r in n),falseAcceptance=sum(bool(r['accepted']) for r in n))
result=dict(syntheticOnly=True,exposedDevelopment=True,indexCreated=False,generation=False,metrics=metrics(rows),byLanguage={l:metrics([r for r in rows if r['language']==l]) for l in ['English','Hindi','Hinglish']},durationMs=(time.perf_counter()-start)*1000,rows=rows)
(OUT/'phase664-exposed-retrieval.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps(result['metrics']))
