"""Aggregate recorded measurements; preserve historical artifacts and denominators."""
import json, math, statistics
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RESULTS = ROOT / 'docs/testing/results'
TYPES = {**dict.fromkeys(['academic', 'class10', 'class12', 'university-marks', 'transcript', 'degree'], 'academic'),
         'resume': 'resume', 'employment': 'employment', 'internship': 'employment',
         'english': 'english', 'passport': 'passport', 'bank': 'financial',
         'loan': 'funding', 'scholarship': 'funding', 'offer': 'university', 'unknown': 'UNKNOWN'}


def aggregate(rows):
    n = lambda key: sum(r.get(key, 0) for r in rows)
    durations = sorted(r['durationMs'] for r in rows)
    hits, total, wrong = n('fieldMatches'), n('annotatedFields'), n('wrongFields')
    precision = hits / max(1, hits + wrong)
    recall = hits / max(1, total)
    return dict(documents=len(rows), fieldMatches=hits, annotatedFields=total,
                wrongFields=wrong, missingFields=n('missingFields'),
                annotatedPrecision=precision, annotatedRecall=recall,
                annotatedF1=2*precision*recall/max(1e-10, precision+recall),
                classificationMatches=sum(r.get('detectedType') == TYPES[r['family']] for r in rows),
                alignedTableCellsMatched=n('alignedTableCellsMatched'), annotatedCells=n('annotatedCells'),
                numericFields=n('numericFields'), numericFieldsMatched=n('numericFieldsMatched'),
                meanCER=statistics.mean(r.get('characterErrorRate', 1) for r in rows),
                meanWER=statistics.mean(r.get('wordErrorRate', 1) for r in rows),
                p50Ms=statistics.median(durations), p95Ms=durations[math.ceil(.95*len(durations))-1],
                maxMs=max(durations), cpuSeconds=n('cpuSeconds'),
                processRssBytes=max(r.get('sampledPeakRssBytes', r.get('rssAtCompletionBytes', 0)) for r in rows),
                externalRequests=n('externalRequests'), failed=sum(r['status']=='FAILED' for r in rows))


out = {}
for label, filename in [('historical', 'phase661-documents-final.json'),
                        ('development', 'phase662-documents-final.json'),
                        ('heldout', 'phase662-heldout.json')]:
    data = json.loads((RESULTS / filename).read_text(encoding='utf-8'))
    rows = data['records']
    if len(rows) != 120:
        raise ValueError('Incomplete run: ' + label)
    out[label] = dict(overall=aggregate(rows),
                      byFormat={k: aggregate([r for r in rows if r['format']==k]) for k in sorted({r['format'] for r in rows})},
                      byFamily={k: aggregate([r for r in rows if r['family']==k]) for k in sorted({r['family'] for r in rows})})
(RESULTS/'phase662-summary.json').write_text(json.dumps(out, indent=2)+'\n')
print(json.dumps({k:v['overall'] for k,v in out.items()}, indent=2))
