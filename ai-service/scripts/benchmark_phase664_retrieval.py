"""Claim-derived multilingual retrieval, synthetic transient vectors only.

Calls the existing authenticated loopback embedding service; never creates an
index or enables the separately restricted synthetic indexing workflow.
"""
import json,subprocess,time,sys
from pathlib import Path
import httpx
from dotenv import dotenv_values

ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'docs/testing/results'
claims=json.loads((OUT/'phase664-entailment-manifest.json').read_text(encoding='utf8'))['cases']
sources=[dict(id=c['id'],section='synthetic-claim',text=c['premise'],source=dict(page=i+1,method='authored-synthetic')) for i,c in enumerate(claims)]
queries=[dict(id=c['id'],text=c['hypothesis'],language=c['language'],split=c['split'],gold=[s['id'] for s,d in zip(sources,claims) if d['family']==c['family']] if c['expected']=='entailment' else []) for c in claims]
manifest=OUT/'phase664-retrieval-manifest.json'
data=dict(syntheticOnly=True,derivedFromFrozenClaimFamilies=True,independentNaturalQuestions=False,sources=sources,queries=queries)
if manifest.exists():assert json.loads(manifest.read_text(encoding='utf8'))==data
else:manifest.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
key=dotenv_values(ROOT/'.env').get('OCR_SERVICE_KEY','')
def embed(texts,query):
    vectors=[]
    for i in range(0,len(texts),8):
        response=httpx.post('http://127.0.0.1:8003/embed',headers={'X-Service-Key':key},json=dict(texts=texts[i:i+8],query=query),timeout=60,trust_env=False)
        response.raise_for_status();vectors.extend(response.json()['vectors'])
    return vectors
start=time.perf_counter()
for s,v in zip(sources,embed([s['text'] for s in sources],False)):s['vector']=v
for q,v in zip(queries,embed([q['text'] for q in queries],True)):q['vector']=v
support="const {assessSupport}=require('./backend/dist/modules/documents/knowledge.support');"
if '--baseline-support' in sys.argv:
    # Trusted repository baseline only. No network model, index or database.
    support="const ts=require('./backend/node_modules/typescript'),vm=require('vm'),cp=require('child_process');const code=cp.execFileSync('git',['show','fb27410:backend/src/modules/documents/knowledge.support.ts'],{encoding:'utf8'});const context={exports:{}};vm.runInNewContext(ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,context);const assessSupport=context.exports.assessSupport;"
js="const fs=require('fs'),{retrieveChunks,semanticSupport}=require('./backend/dist/modules/documents/knowledge.engine');"+support+"""const d=JSON.parse(fs.readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(d.queries.map(q=>{const c=retrieveChunks(d.chunks,q.text,'hybrid',q.vector),s=assessSupport(q.text,c,semanticSupport(d.chunks,q.vector));return {id:q.id,candidates:c.map(x=>x.id),accepted:s.accepted.map(x=>x.id),conflicting:s.conflicting.map(x=>x.id),outcome:s.outcome}})));"""
rows=json.loads(subprocess.check_output(['node','-e',js],input=json.dumps(dict(chunks=sources,queries=queries)).encode(),cwd=ROOT))
for row,q in zip(rows,queries):row.update(language=q['language'],split=q['split'],gold=q['gold'])
def metrics(records):
    pos=[r for r in records if r['gold']];neg=[r for r in records if not r['gold']]
    return dict(positive=len(pos),positiveAccepted=sum(any(i in r['gold'] for i in r['accepted']) for r in pos),candidateRecallAt1=sum(bool(r['candidates']) and r['candidates'][0] in r['gold'] for r in pos)/len(pos) if pos else None,negative=len(neg),negativeRejected=sum(not r['accepted'] for r in neg),falseAcceptance=sum(bool(r['accepted']) for r in neg))
result=dict(syntheticOnly=True,generation=False,indexCreated=False,claimDerivedNotIndependentQuestions=True,metrics=metrics(rows),byLanguage={l:metrics([r for r in rows if r['language']==l]) for l in ['English','Hindi','Hinglish']},bySplit={s:metrics([r for r in rows if r['split']==s]) for s in ['development','validation','final-heldout']},durationMs=(time.perf_counter()-start)*1000,rows=rows)
name='phase664-claim-support-baseline.json' if '--baseline-support' in sys.argv else 'phase664-retrieval-results.json'
result['supportSource']='fb27410' if '--baseline-support' in sys.argv else 'current-built-source'
(OUT/name).write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result['metrics']))
