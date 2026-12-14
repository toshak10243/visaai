# Document performance test procedure

Document workloads are distinct from profile traffic. Existing profile harness remains; `backend/scripts/performance/documents.k6.js` provides metadata/checklist/version workloads using authorized synthetic identities only. Tokens remain outside Git (*.tokens.local.json). Use loopback or explicitly authorized staging; never production, real student documents, Google/SMTP or paid AI endpoints.

Prepare independently authenticated @load.abroados.invalid users and synthetic files. Default workload is metadata only. For download measurements provide IDs of security-released synthetic versions; if scanner unavailable, test denial rather than pretending successful throughput. Measure upload acceptance, quarantine wait, scan throughput, promotion and cleanup separately. Do not equate 10,000 application users with 10,000 simultaneous 25MB uploads.

Progression: safe local low load, then 100, 500, 1000, 5000 and 10000 VUs only on suitable authorized staging. Capture p50/p95/p99, RPS, transfer throughput, queue age/depth, worker latency, error/backpressure rates, API/worker CPU and memory, DB connections/locks/plans, disk/ciphertext growth and cleanup behaviour. Review global IP throttles, proxy trust and per-account limits as part of the workload; do not disable controls merely to report a passing result. Record hardware, replica count, pool sizes, payload distribution, think time and duration.

Local benchmark is intentionally two synthetic identities and a short bounded list workload. See results/phase3-local-benchmark.json if present. This does not verify scanner throughput, large concurrent uploads, download performance, shared storage, representative query plans or 10,000-user capacity. Those gates remain OPEN.
