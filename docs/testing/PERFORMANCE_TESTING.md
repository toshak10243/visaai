# Profile performance verification

No concurrent-user capacity has been verified. `backend/scripts/performance/profile.k6.js` is a reproducible staging harness, not a test result. Requires k6 and synthetic authenticated accounts with accepted development policies; token file must stay outside Git and use only `@load.abroados.invalid` users.

Set BASE_URL (local default), TOKEN_FILE (JSON array of distinct access tokens), MAX_VUS and optionally MIXED_WRITES=true. Defaults to 10 VUs; one distinct synthetic identity per VU. Token lifetime must cover the run. Non-loopback hosts require ALLOW_STAGING=true. Never target production or provider endpoints.

Progression after measuring infrastructure: 100, 500, 1000, 5000, 10000 VUs. These are concurrent virtual users, not requests/second. Ramp 30 seconds, steady 60 seconds, ramp down 15 seconds; each iteration reads its profile, optionally re-saves the existing destination section, and sleeps 3?8 seconds. Writes are conditional on the synthetic account marker. Record JSON summary, p50/p95/p99, RPS, unexpected error rate, CPU, resident memory, PostgreSQL active connections/locks and slow queries. Read p95 300ms, write p95 500ms and errors <0.1% are proposed staging targets only. Do not increase load after errors or connection pressure.

The local machine has not been certified for these stages. Run controlled staging workloads and document hardware, DB pool limits, payload distribution and bottlenecks before capacity claims.

## Observed local smoke measurement

Two synthetic concurrent identities, 6 iterations each, 24 read/write requests with 150ms think time: read p50 13.71ms / p95=p99 74.89ms; write p50 16.77ms / p95=p99 22.29ms; 20.11 requests/second over 1.19 seconds, zero unexpected errors. Aggregate artifact: `results/phase2-local-benchmark.json`. Small sample and short duration; server CPU, memory and DB pool utilization were not collected. This establishes only that this bounded local smoke run completed. A preliminary repeat was correctly throttled at login; no limit was disabled. Run `PROFILE_BENCHMARK=true` with the local synthetic HTTP smoke script to reproduce; wait for normal auth throttle windows between runs.
