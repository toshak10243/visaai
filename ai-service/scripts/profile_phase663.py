"""Sequential exposed-synthetic OCR profile. Run after other benchmark work ends.

No API, environment mutation, owner documents or external generation.
"""
import json
import statistics
import threading
import time
import sys
from pathlib import Path

import psutil
from app.core.config import settings
from app.document_intelligence.pipeline import analyze

ROOT = Path(__file__).resolve().parents[2]


def main():
    settings.OCR_SECONDARY_ENABLED = False
    settings.OCR_AI_FALLBACK_ENABLED = False
    manifest = json.loads((ROOT/'docs/testing/results/phase662-heldout-manifest.json').read_text(encoding='utf8'))
    samples = ['bank-1-jpeg', 'bank-1-jpeg', 'bank-1-jpeg', 'academic-0-pdf', 'resume-0-docx']
    cases = {c['id']: c for c in manifest['cases']}
    process = psutil.Process()
    records = []
    for index, key in enumerate(samples):
        c = cases[key]
        data = (ROOT/'.local-tools/phase662-heldout'/c['file']).read_bytes()
        import hashlib
        assert hashlib.sha256(data).hexdigest() == c['sha256']
        stop = threading.Event()
        rss = []
        def monitor():
            while not stop.wait(.05):
                rss.append(process.memory_info().rss)
        thread = threading.Thread(target=monitor, daemon=True)
        thread.start()
        start = time.perf_counter()
        cpu = time.process_time()
        try:
            result = analyze(data, 'UNKNOWN')
        finally:
            elapsed = time.perf_counter()-start
            cpu_elapsed = time.process_time()-cpu
            stop.set()
            thread.join()
        records.append(dict(id=key, condition='cold-engine' if index == 0 else 'warm-process',
                            durationMs=elapsed*1000, cpuSeconds=cpu_elapsed,
                            sampledPeakRssBytes=max(rss+[process.memory_info().rss]), sampleIntervalMs=50,
                            stages=result['timings'],
                            pageStages=[p.get('quality',{}).get('timings',{}) for p in result['pages']],
                            externalRequests=result['aiFallback']['externalRequests']))
    report = dict(syntheticOnly=True, sequential=True, baselineComparison=False,
                  logicalCpuCount=psutil.cpu_count(), physicalMemoryBytes=psutil.virtual_memory().total,
                  processOnlyRss=True, records=records,
                  limitations=['Five exposed-file runs, three repetitions of one JPEG; not a capacity benchmark.',
                               'Idle application/background OS processes remain; no other project benchmark should run.',
                               'OCR extraction and parsing/validation are instrumented aggregates, not every substage.',
                               'No database persistence, queue wait, network, p95 capacity or ten-thousand-user claim.',
                               'No equivalent controlled old-code baseline; no measured speedup is claimed.'])
    destination='phase664-controlled-performance.json' if '--phase664' in sys.argv else 'phase663-controlled-performance.json'
    (ROOT/'docs/testing/results'/destination).write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
    print('Sequential synthetic profile completed; no external requests.')


if __name__ == '__main__':
    main()
