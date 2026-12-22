"""Exhaustive synthetic Phase663 failure audit, before any Phase664 tuning."""
import collections
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'docs/testing/results'


def main():
    load=lambda name: json.loads((OUT/name).read_text(encoding='utf8'))
    records=load('phase663-heldout.json')['records']
    cases={c['id']:c for c in load('phase663-heldout-manifest.json')['cases']}
    fields=[]; numeric=[]; cells=[]; classes=[]
    for r in records:
        for key,value in r['fieldDetails'].items():
            if value['matched']: continue
            actual=value['actual']; expected=value['expected']
            cause=('COMPACT_HEADING_DISPATCH' if actual is None else
                   'GENERATED_DELIMITER_IN_VALUE' if re.sub(r'^\s*\|\s*','',actual)==expected else
                   'DELIMITER_AND_OCR_INTERWORD_SPACING')
            item=dict(id=r['id'],field=key,**value,rootCause=cause,missing=actual is None,
                      stage='classification' if actual is None else 'field-association/normalization')
            fields.append(item)
            if re.fullmatch(r'\d+(?:[.,]\d+)*',expected):numeric.append(dict(**item,overlapsScalarFailure=True))
        truth=[v.replace('\n',' ') for row in cases[r['id']]['cells'] for v in row]
        best=max(r['actualTableCandidates'] or [[]],key=lambda t:sum(i<len(t) and v==t[i] for i,v in enumerate(truth)))
        columns=len(cases[r['id']]['cells'][0]) if truth else 0
        for i,value in enumerate(truth):
            actual=best[i] if i<len(best) else None
            if value==actual:continue
            cause=('EMPTY_CELL_DROPPED_AND_ROW_SHIFTED' if r['id'].startswith('academic-6-') else
                   'MULTILINE_CELL_CONTINUATION_DROPPED' if r['format']!='pdf' else 'NATIVE_HEADER_CONTEXT_OR_CELL_BOUNDARY')
            cells.append(dict(id=r['id'],row=i//columns,column=i%columns,expected=value,actual=actual,
                              rootCause=cause,stage='table-reconstruction',alignment='ordered including headers and empty cells'))
        if not r['familyClassificationCorrect']:
            classes.append(dict(id=r['id'],expected=r['family'],actual=r['detectedType'],rootCause='COMPACT_HEADING_DISPATCH',overlapsMissingFields=True))
    queries=load('phase663-retrieval-manifest.json')['queries']; rag=load('phase663-retrieval-heldout.json')['rows']
    rejected=[dict(index=i,query=q['text'],language=q['language'],gold=q['gold'],**r,
                   rootCause='MORPHOLOGY_TRANSLITERATION_OR_UNTRANSLATED_QUERY_CONSTRAINT',stage='query-understanding/support')
              for i,(q,r) in enumerate(zip(queries,rag)) if q['gold'] and not r['accepted']]
    assert len(fields)==106 and sum(not f['missing'] for f in fields)==100
    assert len(cells)==113 and len(numeric)==22 and len(classes)==2 and len(rejected)==20
    report=dict(baseline='fb27410096c8259f191f019fe349963a7b6f93ad',syntheticOnly=True,
                note='Numeric/classification categories overlap scalar errors; counts are not independent defects.',
                scalar=fields,numericAssociation=numeric,tableCells=cells,classification=classes,retrieval=rejected,
                groups=dict(scalar=dict(collections.Counter(f['rootCause'] for f in fields)),tables=dict(collections.Counter(f['rootCause'] for f in cells))),
                representativeDiagnosis='Local re-extraction of five synthetic files confirmed compact ACADEMICTRANSCRIPT, generated pipe prefix, missing/continued cells and native table header/fragments issues. Raw source retained privately; no real samples.')
    (OUT/'phase664-failure-audit-before.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(json.dumps(report['groups']))


if __name__=='__main__':main()
