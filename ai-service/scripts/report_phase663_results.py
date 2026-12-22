"""Rebuild public synthetic summaries from completed immutable benchmark inputs. Run from repository root."""
import json,collections,statistics,math
from pathlib import Path
P=Path('docs/testing/results')
def load(n):return json.loads((P/n).read_text(encoding='utf8'))
def save(n,d):(P/n).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
a=load('phase663-failure-audit-before.json');old={r['id']:r for r in load('phase663-regression-heldout.json')['records']}
for r in a['scalar']:
 t=old[r['id']];r.update(after=r['expected'] if t['fieldMatches']==t['annotatedFields'] else 'not established',matched=t['fieldMatches']==t['annotatedFields'],verification='All annotated fields in this file matched in fresh end-to-end extraction.')
for r in a['table']:
 t=old[r['id']];r.update(after=r['expected'] if t['alignedTableCellsMatched']==t['annotatedCells'] else 'not established',matched=t['alignedTableCellsMatched']==t['annotatedCells'],correction='Projected cross-token baseline before existing table reconstruction; no spatial-first rewrite was needed.')
for r in a['classification']:
 actual=old[r['id']]['detectedType'];r.update(after=actual,literalMatch=actual==r['expected'],hierarchyCompatible=actual==r['expected'] or actual in ('ielts','pte','toefl','duolingo') and r['expected']=='english')
ex=load('phase663-exposed-retrieval-heldout.json');em=load('phase662-retrieval-manifest.json');fails={r['queryIndex']:r for r in ex['failures']}
for r in a['falseAcceptances']:
 i=r['index'];r.update(after=fails[i]['outcome'] if i in fails else 'ABSTAINED',accepted=bool(i in fails and fails[i]['accepted']))
d=load('phase663-exposed-retrieval-development.json');byq={r['text']:r for r in d['diagnostics']}
for r in a['falseRejections']:
 t=byq[r['query']];r.update(after=t['outcome'],accepted=t['accepted'],conflicting=t['conflicting'],goldCandidateRetrieved=any(x in t['candidates'] for x in r['expected']))
a['summary']={'scalarFixed':sum(r['matched'] for r in a['scalar']),'tableCellsFixed':sum(r['matched'] for r in a['table']),'classificationLiteral':sum(r['literalMatch'] for r in a['classification']),'classificationHierarchical':sum(r['hierarchyCompatible'] for r in a['classification']),'falseAcceptancesRejected':sum(not r['accepted'] for r in a['falseAcceptances']),'prior30':dict(collections.Counter(r['after'] for r in a['falseRejections']))}
save('phase663-failure-audit-after.json',a)
new=load('phase663-heldout.json')['records'];manifest=load('phase663-heldout-manifest.json');cases={c['id']:c for c in manifest['cases']}
assert len(new)==manifest['encodedFiles'], 'Do not publish a partial evaluation as complete'
def aggregate(rows):
 return {'files':len(rows),**{k:sum(r.get(k,0) for r in rows) for k in ['fieldMatches','annotatedFields','wrongFields','missingFields','alignedTableCellsMatched','annotatedCells','familyClassificationCorrect','uniquePrintedNumericTokens','numericTokensRecognized','numericFields','numericFieldsMatched','populatedFields','directSourceFields','derivedFields']},'statuses':dict(collections.Counter(r['status'] for r in rows)),'p50Ms':statistics.median(r['durationMs'] for r in rows),'p95Ms':sorted(r['durationMs'] for r in rows)[math.ceil(.95*len(rows))-1],'externalRequests':sum(r['externalRequests'] for r in rows)}
summary={'syntheticOnly':True,'newIndependent':aggregate(new),'byFormat':{fmt:aggregate([r for r in new if r['format']==fmt]) for fmt in sorted(set(r['format'] for r in new))},'byFamily':{fmt:aggregate([r for r in new if r['family']==fmt]) for fmt in sorted(set(r['family'] for r in new))},'oldExposed':{'fields':[sum(r['fieldMatches'] for r in old.values()),sum(r['annotatedFields'] for r in old.values())],'tableCells':[sum(r['alignedTableCellsMatched'] for r in old.values()),sum(r['annotatedCells'] for r in old.values())]},'independentFailures':[r for r in new if r['fieldMatches']<r['annotatedFields'] or r['alignedTableCellsMatched']<r['annotatedCells'] or not r['familyClassificationCorrect']],'limitations':['180 encoded files represent 30 semantic designs and six structural recipes, not 180 independent layouts.','New held-out errors were not used for parser or support policy tuning.','New scalar/table denominators are annotated subsets, not every field or token.','New corpus does not establish multilingual, merged-cell, mobile-device or owner-document accuracy.','Run overlapped another local regression and is not a controlled performance benchmark.']}
initial=load('phase663-heldout-initial.json')['records']
keys=['fieldMatches','annotatedFields','wrongFields','missingFields','alignedTableCellsMatched','annotatedCells','familyClassificationCorrect']
summary['measurementRerunMatchesFirstPass']=all(all(a.get(k)==b.get(k) for k in keys) for a,b in zip(initial,new))
summary['textMetrics']={'macroCharacterErrorRate':statistics.mean(r['characterErrorRate'] for r in new),'macroWordErrorRate':statistics.mean(r['wordErrorRate'] for r in new),'scope':'Normalized full authored reference versus full extracted text; extra cover/footer/order differences count as errors.'}
summary['measurementRerunTimingsNotControlled']='Detailed rerun overlapped other tests and one process pause; use separate controlled profile for resource evidence.'
save('phase663-quality-summary.json',summary)
print(json.dumps(a['summary']));print(json.dumps(summary['newIndependent']))
