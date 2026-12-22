"""Aggregate recorded synthetic measurements, never fabricate missing runs."""
import collections, json, math, statistics
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
RESULTS=ROOT/'docs/testing/results'
EXPECTED_TYPES={**dict.fromkeys(['class10','class12','university-marks','transcript','degree'],'academic'),
 'resume':'resume','employment':'employment','internship':'employment','english':'english','passport':'passport',
 'bank':'financial','loan':'funding','scholarship':'funding','offer':'university','unknown':'UNKNOWN'}


def aggregate(rows):
    n=lambda key:sum(r.get(key,0) for r in rows)
    durations=sorted(r['durationMs'] for r in rows)
    hits,total,wrong=n('fieldMatches'),n('annotatedFields'),n('wrongFields')
    precision=hits/(hits+wrong) if hits+wrong else None
    recall=hits/total if total else None
    return dict(documents=len(rows),failed=sum(r['status']=='FAILED' for r in rows),partial=sum(r['status']=='PARTIAL' for r in rows),
      classificationMatches=sum(r.get('detectedType')==EXPECTED_TYPES[r['family']] for r in rows),
      unknownClassified=sum(r.get('detectedType')=='UNKNOWN' for r in rows),
      fieldMatches=hits,annotatedFields=total,wrongFields=wrong,missingFields=n('missingFields'),annotatedFieldPrecision=precision,annotatedFieldRecall=recall,
      annotatedFieldF1=2*precision*recall/(precision+recall) if precision is not None and recall is not None and precision+recall else 0,
      meanCER=statistics.mean([r.get('characterErrorRate',1) for r in rows]),meanWER=statistics.mean([r.get('wordErrorRate',1) for r in rows]),
      completeSpans=n('completeSpans'),annotatedSpans=n('annotatedSpans'),tableCellsMatched=n('tableCellsMatched'),annotatedCells=n('annotatedCells'),
      alignedTableCellsMatched=n('alignedTableCellsMatched'),identicalTableCandidates=n('identicalTableCandidates'),
      numericTokensMatched=n('numericTokensMatched'),annotatedNumericTokens=n('annotatedNumericTokens'),
      p50Ms=statistics.median(durations),p95Ms=durations[math.ceil(.95*len(durations))-1],maxMs=max(durations),
      sampledPeakRssBytes=max(r['sampledPeakRssBytes'] for r in rows),cpuSeconds=n('cpuSeconds'),externalRequests=n('externalRequests'))


out={}
for label in ['baseline','final']:
    path=RESULTS/f'phase661-documents-{label}.json'
    if not path.exists():continue
    data=json.loads(path.read_text());rows=data['records']
    out[label]=dict(completedDocuments=len(rows),manifestSha256=data['manifestSha256'],overall=aggregate(rows),
       byFormat={k:aggregate([r for r in rows if r['format']==k]) for k in sorted({r['format'] for r in rows})},
       byFamily={k:aggregate([r for r in rows if r['family']==k]) for k in sorted({r['family'] for r in rows})},
       bySplit={k:aggregate([r for r in rows if r['split']==k]) for k in sorted({r['split'] for r in rows})})
(RESULTS/'phase661-summary.json').write_text(json.dumps(out,indent=2)+'\n')
print(json.dumps({k:v['overall'] for k,v in out.items()},indent=2))
