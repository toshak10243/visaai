"""Reconcile every baseline failure with new observations, no truth changes."""
import collections,json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'docs/testing/results'
before=json.loads((OUT/'phase664-failure-audit-before.json').read_text(encoding='utf8'))
documents=json.loads((OUT/'phase664-exposed-documents.json').read_text())['records']
retrieval=json.loads((OUT/'phase664-exposed-retrieval.json').read_text(encoding='utf8'))['rows']
lookup={r['id']:r for r in documents}
print('audit keys',list(before))
result=dict(syntheticOnly=True,baseline='fb27410',limitations='Exposed development regression, not independent real accuracy. Numeric/classification failures overlap scalar failures.',documents=dict(files=len(documents),fieldsMatched=sum(r.get('fieldMatches',0) for r in documents),annotatedFields=sum(r.get('annotatedFields',0) for r in documents),wrongFields=sum(r.get('wrongFields',0) for r in documents),missingFields=sum(r.get('missingFields',0) for r in documents),tableCellsMatched=sum(r.get('alignedTableCellsMatched',0) for r in documents),annotatedCells=sum(r.get('annotatedCells',0) for r in documents),numericFieldsMatched=sum(r.get('numericFieldsMatched',0) for r in documents),numericFields=sum(r.get('numericFields',0) for r in documents),classificationsMatched=sum(r.get('familyClassificationCorrect',False) for r in documents)),byFormat={})
for fmt in sorted({r['format'] for r in documents}):
    rows=[r for r in documents if r['format']==fmt]
    result['byFormat'][fmt]=dict(files=len(rows),fieldsMatched=sum(r.get('fieldMatches',0) for r in rows),fields=sum(r.get('annotatedFields',0) for r in rows),cellsMatched=sum(r.get('alignedTableCellsMatched',0) for r in rows),cells=sum(r.get('annotatedCells',0) for r in rows))
# Preserve all initial records before adding outcome fields. Schema differences
# are explicit errors, never silently discarded failed cases.
def walk(value):
    if isinstance(value,dict):
        yield value
        for v in value.values():yield from walk(v)
    elif isinstance(value,list):
        for v in value:yield from walk(v)
result['failureOutcomes']={}
for category in ['scalar','numericAssociation','classification','tableCells']:
    outcomes=[]
    for old in before[category]:
        row=lookup[old['id']]
        if category in ['scalar','numericAssociation']:
            actual=row['fieldDetails'][old['field']]['actual']
        elif category=='classification':actual=row['detectedType']
        else:
            expected=[v.replace('\n',' ') for r in row['annotatedTable'] for v in r]
            candidates=row['actualTableCandidates']
            best=max(candidates,key=lambda t:sum(i<len(t) and v==t[i] for i,v in enumerate(expected))) if candidates else []
            index=old['row']*len(row['annotatedTable'][0])+old['column']
            actual=best[index] if index<len(best) else None
        outcomes.append(dict(**old,afterActual=actual,resolved=actual==old['expected']))
    result['failureOutcomes'][category]=outcomes
result['remainingFields']=[dict(id=r['id'],key=k,**v) for r in documents for k,v in r.get('fieldDetails',{}).items() if not v['matched']]
result['priorValidQueryOutcomes']=[]
for old in before.get('queries',before.get('retrieval',[])):
    if not isinstance(old,dict) or 'query' not in old:continue
    row=next(r for r in retrieval if r['query']==old['query'])
    result['priorValidQueryOutcomes'].append(dict(**old,afterAccepted=row['accepted'],afterOutcome=row['outcome'],resolved=any(i in row['gold'] for i in row['accepted'])))
(OUT/'phase664-regression-summary.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
assert len(result['priorValidQueryOutcomes'])==20
assert [len(result['failureOutcomes'][k]) for k in ['scalar','tableCells','numericAssociation','classification']]==[106,113,22,2]
print(json.dumps(result['documents']))
