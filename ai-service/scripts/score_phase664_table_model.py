"""Score actual structure predictions with cached synthetic OCR token boxes.

Exposed component evaluation only; oracle crops are explicitly identified. No
model training, truth substitution, student files or runtime pipeline changes.
"""
import json
from pathlib import Path
from PIL import Image

ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'docs/testing/results'
predictions=json.loads((OUT/'phase664-model-table.json').read_text())
manifest=json.loads((OUT/'phase663-heldout-manifest.json').read_text(encoding='utf8'))
cache={x['id']:x['result'] for x in json.loads((ROOT/'.local-tools/phase664-diagnosis.json').read_text(encoding='utf8'))}
rows=[]
for record in predictions['records']:
    identifier=record['id']
    if identifier not in cache:continue
    case=next(x for x in manifest['cases'] if x['id']==identifier)
    result=cache[identifier];page=result['pages'][0]
    with Image.open(ROOT/'.local-tools/phase663-heldout'/case['file']) as image:width,height=image.size
    sx,sy=width/page['width'],height/page['height']
    offset=(40,780) if record['mode']=='oracle-table-region' else (0,0)
    columns=sorted([x['bbox'] for x in record['detections'] if x['label']=='table column'],key=lambda b:b[0])
    bands=sorted([x['bbox'] for x in record['detections'] if x['label']=='table row'],key=lambda b:b[1])
    cells=[['']*len(columns) for _ in bands]
    for line in page['lines']:
        for token in line.get('fragments') or [line]:
            box=token.get('bbox')
            if not box:continue
            cx=sum(p[0] for p in box)/len(box)*sx-offset[0]
            cy=sum(p[1] for p in box)/len(box)*sy-offset[1]
            ri=next((i for i,b in enumerate(bands) if b[1]<=cy<=b[3]),None)
            ci=next((i for i,b in enumerate(columns) if b[0]<=cx<=b[2]),None)
            if ri is not None and ci is not None:cells[ri][ci]=(cells[ri][ci]+' '+token['text']).strip()
    actual=[' '.join(v.split()) for row in cells for v in row]
    truth=[' '.join(v.split()) for row in case['cells'] for v in row]
    rows.append(dict(id=identifier,mode=record['mode'],cells=cells,annotatedCells=len(truth),orderedCellsMatched=sum(i<len(actual) and v==actual[i] for i,v in enumerate(truth))))
(OUT/'phase664-model-table-cells.json').write_text(json.dumps(dict(syntheticOnly=True,exposed=True,cachedOcr=True,oracleCropNotEndToEnd=True,records=rows),indent=2)+'\n')
print([(x['id'],x['mode'],x['orderedCellsMatched'],x['annotatedCells']) for x in rows])
