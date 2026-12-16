"""Measure the local backend during the synthetic HTTP/DB check, never a capacity claim."""
import json
import os
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'ai-service/.packages'))
import psutil

def main():
    listeners = {c.pid for c in psutil.net_connections(kind='tcp') if c.status == 'LISTEN' and c.laddr.port == 4000 and c.pid}
    if len(listeners) != 1:
        raise RuntimeError('One local backend listener required')
    backend = psutil.Process(listeners.pop())
    if Path(backend.cwd()).resolve() != ROOT / 'backend' or 'dist/main' not in ' '.join(backend.cmdline()):
        raise RuntimeError('Repository backend required')
    before = sum(backend.cpu_times()[:2])
    started = time.perf_counter()
    child = subprocess.Popen(['node', '--env-file=.env', 'scripts/check-discovery.cjs'], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, creationflags=subprocess.CREATE_NO_WINDOW if sys.platform == 'win32' else 0)
    rss = []
    while child.poll() is None:
        rss.append(backend.memory_info().rss)
        time.sleep(.1)
    output, errors = child.communicate()
    if child.returncode:
        # The child deliberately emits only its sanitized assertion message, never tokens/body.
        print(errors.decode('utf-8', errors='replace')[-500:],file=sys.stderr)
        raise RuntimeError('Synthetic check failed; no resource result recorded')
    elapsed = time.perf_counter() - started
    cpu = sum(backend.cpu_times()[:2]) - before
    path = ROOT / ('docs/testing/results/' + os.environ.get('DISCOVERY_EVIDENCE_PHASE','phase51') + '-http.json')
    evidence = json.loads(path.read_text())
    evidence['resourceSample'] = {'backendPeakRssMiB': round(max(rss)/1024**2,2), 'backendCpuSeconds': round(cpu,4), 'elapsedSeconds': round(elapsed,3), 'samples': len(rss), 'logicalCpuCount': psutil.cpu_count(), 'note': 'Single synthetic HTTP/DB run; backend includes ordinary background polling. No throughput, maximum capacity, representative-cardinality or 10,000-user claim.'}
    path.write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps(evidence))

if __name__ == '__main__':
    try:
        main()
    except Exception:
        print('Local discovery resource verification failed; inspect sanitized test diagnostics.',file=sys.stderr)
        raise SystemExit(1)
