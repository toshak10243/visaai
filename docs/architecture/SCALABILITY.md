# Scalability preparation and limits

10,000 concurrent active users is an engineering target, not verified capacity. Current implementation keeps onboarding, revision locks and saved state in PostgreSQL; no process-local draft authority. Redis is configured/reachable but is not used for these profile writes or auth persistence. No new Redis queue or cache is needed for Phase 2.

Future deployment: reverse proxy with TLS/request limits, stateless API replicas, PostgreSQL pooled connections, shared private object storage for photos/documents, independent existing PostgreSQL-backed workers, central monitoring, backups and restore drills. Local filesystem avatars require shared storage or consistent routing before API replicas. Count total connections as replicas - pool maximum + workers + maintenance headroom; choose a measured DB budget and PgBouncer where justified. Existing pool configuration and global process-local throttles require a deployment review before horizontal scale.

The portfolio snapshot uses fixed bounded queries. Debounced UI saves run one request at a time and stop on errors/conflicts. Legacy dashboard document enumeration is still unbounded; improve it with aggregate queries before claiming high-scale dashboard readiness. Independent section reads/pagination, health/readiness endpoints, correlation IDs and staging resource monitoring remain acceptance work. Graceful shutdown hooks are enabled.

No production, SMTP, Google or payment load tests are authorized by the load harness. No 10,000-user claim has been made.
