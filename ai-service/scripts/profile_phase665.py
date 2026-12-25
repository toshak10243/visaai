"""Sequential synthetic component profile; no host capacity/speedup claim."""
import json,threading,time,sys
from pathlib import Path
import psutil
from app.document_intelligence.pipeline import analyze_local
from app.document_intelligence import region_recovery

ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'docs/testing/results'
manifest=json.loads((OUT/'phase663-heldout-manifest.json').read_text(encoding='utf8'))
proc=psutil.Process();peaks=[];stop=threading.Event()
def sample():
    while not stop.wait(.05):peaks.append(proc.memory_info().rss)
thread=threading.Thread(target=sample,daemon=True);thread.start()
records=[];original=region_recovery.recover
try:
    cases={c['id']:c for c in manifest['cases']}
    for identifier,enabled in [('financial-7-jpeg',True),('financial-7-jpeg',True),('financial-7-jpeg',False),
                               ('financial-7-jpeg',False),('financial-7-jpeg',True),('financial-7-pdf',True),('financial-7-docx',True)]:
        c=cases[identifier];blob=(ROOT/'.local-tools/phase663-heldout'/c['file']).read_bytes()
        region_recovery.recover=original if enabled else lambda *a,**k:dict(attemptedRegions=0,observations=[],automaticReplacement=False,durationMs=0,ablationOnly=True)
        start=time.perf_counter();cpu=time.process_time();result=analyze_local(blob,'UNKNOWN')
        records.append(dict(id=identifier,recoveryEnabled=enabled,ms=(time.perf_counter()-start)*1000,cpuSeconds=time.process_time()-cpu,
            recoveryMs=sum(p['quality'].get('regionRecovery',{}).get('durationMs',0) for p in result['pages']),
            recoveryRegions=sum(p['quality'].get('regionRecovery',{}).get('attemptedRegions',0) for p in result['pages']),
            fields={f['key']:f['normalized'] for f in result['fields']},externalRequests=0))
finally:
    region_recovery.recover=original;stop.set();thread.join()
target=OUT/('phase665-component-performance-final.json' if '--final' in sys.argv else 'phase665-component-performance.json')
if target.exists():raise SystemExit('Preserve earlier measurement; explicitly select a new artifact')
target.write_text(json.dumps(dict(syntheticOnly=True,sequentialComponentCalls=True,liveApiOrQueue=False,
    scope='Cold first JPEG, warm A/B/B/A component ablation; synthetic process only, no server/scanner settings changed. Ordinary host activity not independently excluded. No cross-version baseline or capacity claim.',
    samplePeriodMs=50,peakProcessRssBytes=max(peaks) if peaks else None,records=records),indent=2)+'\n',encoding='utf8')
print(json.dumps(dict(calls=len(records),peakMiB=round(max(peaks)/1048576,2))))
