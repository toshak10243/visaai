"""Transient local E5 + keyword/support evaluation; never a persistent index."""
import hashlib,json,subprocess,time
from pathlib import Path
import httpx
from dotenv import dotenv_values

ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'docs/testing/results'
path=OUT/'phase665-query-manifest.json'
data=json.loads(path.read_text(encoding='utf8'))
key=dotenv_values(ROOT/'.env').get('OCR_SERVICE_KEY','')
embedding_ms=[]
def embed(texts,query):
    vectors=[]
    for i in range(0,len(texts),8):
        start=time.perf_counter()
        response=httpx.post('http://127.0.0.1:8003/embed',headers={'X-Service-Key':key},
            json=dict(texts=texts[i:i+8],query=query),timeout=90,trust_env=False)
        response.raise_for_status();vectors.extend(response.json()['vectors'])
        embedding_ms.append(dict(query=query,batch=len(texts[i:i+8]),ms=(time.perf_counter()-start)*1000))
    return vectors

started=time.perf_counter()
for source,vector in zip(data['sources'],embed([s['text'] for s in data['sources']],False)):source['vector']=vector
for query,vector in zip(data['queries'],embed([q['text'] for q in data['queries']],True)):query['vector']=vector
js="""const fs=require('fs'),{retrieveChunks,semanticSupport}=require('./backend/dist/modules/documents/knowledge.engine'),{assessSupport,describeEvidenceQuery}=require('./backend/dist/modules/documents/knowledge.support');const d=JSON.parse(fs.readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(d.queries.map(q=>{const begin=performance.now();const trace=describeEvidenceQuery(q.text),normalizedMs=performance.now()-begin;const c=retrieveChunks(d.sources,q.text,'hybrid',q.vector);const t=performance.now(),s=assessSupport(q.text,c,semanticSupport(d.sources,q.vector));return {id:q.id,query:q.text,language:q.language,split:q.split,gold:q.gold,trace,candidates:c.map(x=>x.id),accepted:s.accepted.map(x=>x.id),conflicting:s.conflicting.map(x=>x.id),outcome:s.outcome,normalizedMs,supportMs:performance.now()-t}})));"""
rows=json.loads(subprocess.check_output(['node','-e',js],input=json.dumps(data).encode(),cwd=ROOT))
def metrics(rs):
    p=[r for r in rs if r['gold']];n=[r for r in rs if not r['gold']]
    return dict(positive=len(p),positiveAccepted=sum(any(i in r['gold'] for i in r['accepted']) for r in p),
        wrongPositiveAcceptances=sum(any(i not in r['gold'] for i in r['accepted']) for r in p),
        positiveAbstentions=sum(not r['accepted'] for r in p),
        candidateRecallAt1=sum(bool(r['candidates']) and r['candidates'][0] in r['gold'] for r in p),
        negative=len(n),negativeRejected=sum(not r['accepted'] for r in n),falseAcceptance=sum(bool(r['accepted']) for r in n))
result=dict(syntheticOnly=True,indexCreated=False,generation=False,externalRequests=0,
    manifestSha256=hashlib.sha256(path.read_bytes()).hexdigest(),limitations=data['limitations'],
    firstPass=True,metrics=metrics(rows),byLanguage={l:metrics([r for r in rows if r['language']==l]) for l in ['English','Hindi','Hinglish']},
    bySplit={s:metrics([r for r in rows if r['split']==s]) for s in ['development','validation','final-heldout']},
    byLanguageHeldout={l:metrics([r for r in rows if r['language']==l and r['split']=='final-heldout']) for l in ['English','Hindi','Hinglish']},
    embeddingBatchTimings=embedding_ms,durationMs=(time.perf_counter()-started)*1000,rows=rows)
target=OUT/'phase665-new-retrieval-first-pass.json'
if target.exists():raise SystemExit('Preserve first-pass output; use a new explicitly named regression artifact')
target.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps(dict(metrics=result['metrics'],byLanguage=result['byLanguage'],heldout=result['bySplit']['final-heldout'])))
