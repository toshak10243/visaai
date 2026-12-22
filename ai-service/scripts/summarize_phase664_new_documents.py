"""Whitespace-normalized scoring of frozen raw observations; no re-extraction."""
import json
from pathlib import Path

OUT=Path(__file__).resolve().parents[2]/'docs/testing/results'
result=dict(syntheticOnly=True,independentHumanAnnotation=False,semanticRecords=24,structuralRecipes=6,scoring='Ordered cells including headers/empty values; whitespace-only normalization; original observations retained.',splits={})
for split in ['development','validation','final-heldout']:
    rows=json.loads((OUT/f'phase664-documents-{split}.json').read_text())['records']
    data=dict(files=len(rows),fields=0,fieldsMatched=0,cells=0,cellsMatched=0,numericFields=0,numericFieldsMatched=0,numericCells=0,numericCellsMatched=0,classificationsMatched=0,sourcePresence='Not separately measured in new corpus; not authenticity.',printedNumericRecognition='Raw-text token recall not separately measured in new corpus.',records=[])
    import re
    for row in rows:
        truth=[' '.join(v.split()) for r in row['expectedTable'] for v in r]
        candidates=[[' '.join(v.split()) for v in t] for t in row['actualTables']]
        best=max(candidates,key=lambda t:sum(i<len(t) and v==t[i] for i,v in enumerate(truth))) if candidates else []
        hits=sum(i<len(best) and v==best[i] for i,v in enumerate(truth))
        numeric=[i for i,v in enumerate(truth) if re.fullmatch(r'-?\d+(?:[.,]\d+)*',v)]
        fields=row['fieldDetails'];nf=[v for v in fields.values() if re.fullmatch(r'\d+(?:[.,]\d+)*',v['expected'])]
        data['fields']+=len(fields);data['fieldsMatched']+=sum(v['matched'] for v in fields.values());data['cells']+=len(truth);data['cellsMatched']+=hits
        data['numericFields']+=len(nf);data['numericFieldsMatched']+=sum(v['matched'] for v in nf)
        data['numericCells']+=len(numeric);data['numericCellsMatched']+=sum(i<len(best) and best[i]==truth[i] for i in numeric)
        data['classificationsMatched']+=row['classification']==row['family']
        data['records'].append(dict(id=row['id'],format=row['format'],durationMs=row['durationMs'],expectedTable=row['expectedTable'],actualTables=row['actualTables'],fields=fields,matchedCells=hits,annotatedCells=len(truth)))
    result['splits'][split]=data
(OUT/'phase664-new-document-summary.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:{a:b for a,b in v.items() if a!='records'} for k,v in result['splits'].items()}))
