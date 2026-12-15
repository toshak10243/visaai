"""Bounded, aggregate local process-tree observation; no documents, commands or secrets exported."""
import argparse
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'ai-service/.packages'))
import psutil


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--seconds', type=int, default=30)
    args = parser.parse_args()
    if not 5 <= args.seconds <= 120:
        raise ValueError('Observation must be 5–120 seconds')
    previous = {}
    samples = []
    started = time.monotonic()
    while time.monotonic() - started < args.seconds:
        roots = {c.pid for c in psutil.net_connections(kind='tcp')
                 if c.status == 'LISTEN' and c.pid and c.laddr.port in (4000, 8000, 8001, 8002)}
        processes = {}
        for pid in roots:
            try:
                root = psutil.Process(pid)
                for process in [root, *root.children(recursive=True)]:
                    processes[process.pid] = process
            except psutil.NoSuchProcess:
                pass
        rss = cpu = 0
        now = time.monotonic()
        for pid, process in processes.items():
            try:
                # Includes separately running Paddle/Hindi servers and active extraction children.
                rss += process.memory_info().rss
                times = process.cpu_times()
                total = times.user + times.system
                identity = (pid, process.create_time())
                if identity in previous:
                    old_total, old_time = previous[identity]
                    cpu += max(0, total - old_total) / max(.001, now - old_time) * 100
                previous[identity] = (total, now)
            except (psutil.NoSuchProcess, psutil.AccessDenied):
                continue
        memory = psutil.virtual_memory()
        samples.append({'rssBytes': rss, 'cpuPercentOfOneCore': round(cpu, 2),
                        'observedProcesses': len(processes), 'hostAvailableBytes': memory.available})
        time.sleep(.5)
    report = {'seconds': round(time.monotonic()-started, 2), 'samples': len(samples),
              'peakAggregateRssBytes': max(s['rssBytes'] for s in samples),
              'peakCpuPercentOfOneCore': max(s['cpuPercentOfOneCore'] for s in samples),
              'minimumHostAvailableBytes': min(s['hostAvailableBytes'] for s in samples),
              'maximumObservedProcesses': max(s['observedProcesses'] for s in samples),
              'limitations': ['Local observation, not capacity or 10,000-user acceptance.',
                             'Summed RSS can double-count shared pages; not private committed RAM.',
                             'Short-lived processes between samples may be missed.',
                             'No OS memory or CPU sandbox is established by observation.']}
    output = ROOT / 'docs/testing/results/phase43-local-resources.json'
    output.write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(json.dumps(report))


if __name__ == '__main__':
    main()
