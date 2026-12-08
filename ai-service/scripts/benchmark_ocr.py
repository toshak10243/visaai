"""Local OCR benchmark. Never sends document content to an external provider."""
import argparse
import hashlib
import importlib.metadata
import json
import math
import re
import statistics
import subprocess
import sys
import time
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PRIVATE = ROOT / 'private-storage' / 'ocr-benchmark'
FIELDS = {'name', 'dateOfBirth', 'passportNumber', 'marks'}
TYPES = {'passport', 'marksheet_10', 'marksheet_12', 'transcript'}


def private_path(path, base=PRIVATE):
    resolved = (base / path).resolve()
    if not resolved.is_relative_to(PRIVATE.resolve()):
        raise ValueError('Benchmark inputs and outputs must stay inside private-storage/ocr-benchmark')
    return resolved


def normalize(field, value):
    value = unicodedata.normalize('NFKC', str(value)).casefold().strip()
    if field == 'name':
        return ' '.join(re.findall(r'[^\W\d_]+', value, re.UNICODE))
    if field == 'passportNumber':
        return re.sub(r'\s+', '', value).upper()
    if field == 'dateOfBirth':
        # Numeric day/month values stay in the same order; do not guess ambiguous dates.
        for pattern in ('%d/%m/%Y', '%d-%m-%Y', '%Y-%m-%d', '%d.%m.%Y', '%d %b %Y', '%d %B %Y'):
            try:
                return datetime.strptime(value, pattern).date().isoformat()
            except ValueError:
                continue
        return value
    if field == 'marks':
        # Preserve decimals and units. 82 marks and 82% are different values.
        return re.sub(r'\s+', '', value)
    return value


def edit_distance(a, b):
    # Bound ground-truth and OCR text to avoid unbounded quadratic work on long files.
    previous = list(range(len(b) + 1))
    for i, left in enumerate(a, 1):
        current = [i]
        for j, right in enumerate(b, 1):
            current.append(min(current[-1] + 1, previous[j] + 1, previous[j - 1] + (left != right)))
        previous = current
    return previous[-1]


def score_fields(expected, actual):
    return {field: 'missing' if not actual.get(field) else 'match' if normalize(field, value) == normalize(field, actual[field]) else 'mismatch'
            for field, value in expected.items()}


def percentile(values, quantile):
    return sorted(values)[max(0, math.ceil(len(values) * quantile) - 1)] if values else None


def load_manifest(path):
    path = private_path(path)
    manifest = json.loads(path.read_text(encoding='utf-8-sig'))
    if manifest.get('schemaVersion') != 1 or manifest.get('datasetKind') not in ('synthetic', 'consented_real'):
        raise ValueError('Invalid dataset schema/version')
    if manifest['datasetKind'] == 'consented_real' and manifest.get('consentConfirmed') is not True:
        raise ValueError('Real samples require explicit consentConfirmed=true')
    cases = manifest.get('cases')
    if not isinstance(cases, list) or not 1 <= len(cases) <= 200:
        raise ValueError('Provide 1-200 benchmark cases')
    seen = set()
    for case in cases:
        if not isinstance(case, dict) or not re.fullmatch(r'[A-Za-z0-9_-]{1,64}', case.get('id', '')) or case['id'] in seen:
            raise ValueError('Use unique pseudonymous case IDs with letters, numbers, dash or underscore')
        seen.add(case['id'])
        if case.get('documentType') not in TYPES or case.get('expectedOutcome') not in ('extract', 'reject'):
            raise ValueError('Invalid document type or expected outcome')
        if case.get('quality') not in ('clear', 'blurred', 'rotated', 'scanned_pdf', 'invalid'):
            raise ValueError('Specify a supported scan quality label')
        file = private_path(case['file'], path.parent)
        if not file.is_file() or file.stat().st_size > 10 * 1024 * 1024:
            raise ValueError('Missing benchmark file or file over 10 MB')
        case['_path'] = file
        if case['expectedOutcome'] == 'extract':
            fields = case.get('expectedFields')
            if not isinstance(fields, dict) or not fields or set(fields) - FIELDS or any(not isinstance(v, str) or not v.strip() or len(v) > 150 for v in fields.values()):
                raise ValueError('Positive cases need bounded, nonempty expectedFields')
        if 'expectedText' in case and (not isinstance(case['expectedText'], str) or not 1 <= len(case['expectedText']) <= 2000):
            raise ValueError('Optional expectedText must be 1-2000 characters')
    return manifest


def application_fields(raw_text):
    # Invoke exactly the same compiled parser used by the Nest application, with data on stdin.
    bridge = ROOT / 'backend' / 'scripts' / 'benchmark-document-fields.cjs'
    completed = subprocess.run(['node', str(bridge)], input=json.dumps({'rawText': raw_text}),
                               text=True, encoding='utf-8', capture_output=True, timeout=15, cwd=ROOT)
    if completed.returncode:
        raise RuntimeError('Application field parser failed; build backend before benchmarking')
    return json.loads(completed.stdout)


def summarize(results, dataset_kind):
    positives = [r for r in results if r['expectedOutcome'] == 'extract']
    negatives = [r for r in results if r['expectedOutcome'] == 'reject']
    fields = {}
    for field in sorted(FIELDS):
        values = [r['fields'][field] for r in positives if field in r['fields']]
        fields[field] = {'annotated': len(values), 'matched': values.count('match'), 'missing': values.count('missing'),
                         'mismatched': values.count('mismatch'), 'accuracy': values.count('match') / len(values) if values else None}
    count = sum(v['annotated'] for v in fields.values())
    matched = sum(v['matched'] for v in fields.values())
    durations = [r['elapsedMs'] for r in positives] or [r['elapsedMs'] for r in results]
    total_chars = sum(r.get('referenceCharacters', 0) for r in positives)
    total_edits = sum(r.get('characterEdits', 0) for r in positives)
    groups = {category: len([r for r in positives if r['documentType'] == category]) for category in sorted(TYPES)}
    enough_real = dataset_kind == 'consented_real' and len(positives) >= 20 and all(groups[t] >= 5 for t in ('passport','marksheet_10','marksheet_12'))
    return {'positiveCases': len(positives), 'negativeCases': len(negatives),
            'successfulPages': sum(r.get('pageCount', 0) for r in positives),
            'processingFailures': sum(r['outcome'] == 'processing_failed' for r in positives),
            'correctRejections': sum(r['outcome'] == 'rejected' for r in negatives),
            'allAnnotatedFieldsAccuracy': matched / count if count else None, 'fields': fields,
            'characterErrorRate': total_edits / total_chars if total_chars else None,
            'latencyMs': {'median': statistics.median(durations), 'p95NearestRank': percentile(durations, .95), 'max': max(durations)},
            'documentCoverage': groups, 'realSampleCoverageMet': enough_real,
            'productionReadiness': 'NOT_ESTABLISHED',
            'note': 'Synthetic results are pipeline checks. Real sample coverage and business acceptance are separate; no automatic production approval.'}


def benchmark(manifest, extractor, parser=application_fields):
    results = []
    for index, case in enumerate(manifest['cases']):
        start = time.perf_counter()
        actual, text, pages = {}, '', 0
        try:
            # Same size boundary and extraction implementation as the internal service.
            data = case['_path'].read_bytes()
            if not data:
                raise ValueError('Empty file')
            extraction = extractor(data)
        except (ImportError, ModuleNotFoundError):
            raise RuntimeError('OCR dependencies unavailable; benchmark aborted') from None
        except Exception:
            outcome = 'rejected' if case['expectedOutcome'] == 'reject' else 'processing_failed'
        else:
            # Parser/infrastructure failures abort the run instead of inflating expected-rejection scores.
            text = extraction['rawText']
            pages = extraction['pageCount']
            actual = parser(text)
            outcome = 'unexpected_accept' if case['expectedOutcome'] == 'reject' else 'extracted'
        result = {'id': case['id'], 'documentType': case['documentType'], 'quality': case['quality'],
                  'expectedOutcome': case['expectedOutcome'], 'outcome': outcome,
                  'pageCount': pages, 'sequence': index + 1,
                  'elapsedMs': round((time.perf_counter() - start) * 1000, 2),
                  'fields': score_fields(case.get('expectedFields', {}), actual)}
        reference = case.get('expectedText')
        if reference and case['expectedOutcome'] == 'extract':
            # CER compares normalized whitespace and casing; no raw text is retained in reports.
            reference = ' '.join(reference.casefold().split())
            recognized = ' '.join(text.casefold().split())[:4000]
            result.update(referenceCharacters=len(reference), characterEdits=edit_distance(reference, recognized))
        results.append(result)
    return results


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--manifest', required=True, help='Path relative to private-storage/ocr-benchmark')
    cli.add_argument('--output', default='reports/local', help='Report directory relative to private benchmark root')
    cli.add_argument('--compute-inr-per-hour', type=float)
    cli.add_argument('--review-inr-per-hour', type=float)
    cli.add_argument('--review-minutes-per-document', type=float)
    args = cli.parse_args()
    rates = [args.compute_inr_per_hour, args.review_inr_per_hour, args.review_minutes_per_document]
    if any(v is not None and (not math.isfinite(v) or v < 0) for v in rates):
        raise ValueError('Cost inputs must be finite nonnegative numbers')
    if (args.review_inr_per_hour is None) != (args.review_minutes_per_document is None):
        raise ValueError('Provide both reviewer hourly rate and minutes per document')
    manifest = load_manifest(args.manifest)
    versions = {package: importlib.metadata.version(package) for package in ('rapidocr','onnxruntime','pypdfium2','Pillow')}
    from app.api.v1.endpoints.documents import extract
    results = benchmark(manifest, extract)
    summary = summarize(results, manifest['datasetKind'])
    total_seconds = sum(r['elapsedMs'] for r in results) / 1000
    costs = {'currency': 'INR', 'computeHourlyRate': args.compute_inr_per_hour,
             'computeEstimate': total_seconds / 3600 * args.compute_inr_per_hour if args.compute_inr_per_hour is not None else None,
             'reviewEstimate': summary['positiveCases'] * args.review_minutes_per_document / 60 * args.review_inr_per_hour if args.review_inr_per_hour is not None else None,
             'excludes': ['idle hosting','storage','taxes','external API fees','retries outside this run'],
             'note': 'Missing rate means unknown, not free. This is an estimate, not a billing ledger.'}
    report = {'schemaVersion': 1, 'createdAt': datetime.now(timezone.utc).isoformat(),
              'datasetKind': manifest['datasetKind'], 'provider': 'rapidocr-local', 'packageVersions': versions,
              'parserBuildSha256': hashlib.sha256((ROOT / 'backend/dist/modules/documents/document-rules.js').read_bytes()).hexdigest(),
              'summary': summary, 'costEstimate': costs, 'cases': results}
    output = private_path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    (output / 'report.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    lines = ['# OCR benchmark report', '', f"Dataset: {manifest['datasetKind']} | provider: rapidocr-local", '',
             '**Production readiness: NOT ESTABLISHED**', '',
             f"Positive cases: {summary['positiveCases']}; processing failures: {summary['processingFailures']}; correctly rejected negatives: {summary['correctRejections']}/{summary['negativeCases']}", '',
             '| Field | Annotated | Matched | Missing | Mismatched | Accuracy |', '|---|---:|---:|---:|---:|---:|']
    for field, value in summary['fields'].items():
        accuracy = f"{value['accuracy']:.1%}" if value['accuracy'] is not None else 'Not measured'
        lines.append(f"| {field} | {value['annotated']} | {value['matched']} | {value['missing']} | {value['mismatched']} | {accuracy} |")
    lines += ['', f"Median latency: {summary['latencyMs']['median']:.0f} ms; p95: {summary['latencyMs']['p95NearestRank']:.0f} ms. The first readable case can include model startup; timings include field parsing.",
              '', 'Cost inputs and exclusions are in report.json. No OCR text, filenames or expected/recognized personal field values are retained in this report.', '', summary['note']]
    (output / 'report.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    # Print metrics only; no sample content or paths.
    print(json.dumps({'datasetKind': report['datasetKind'], 'summary': summary}, indent=2))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        print('Benchmark failed. Check manifest validation, private paths, installed OCR dependencies and compiled backend parser. Sample content is not printed.', file=sys.stderr)
        sys.exit(1)
