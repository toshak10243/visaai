# Profile query/index notes

Each profile section has UNIQUE(userId,position), serving owner lookup and stable position ordering. Singleton sections additionally enforce one row per owner. UUID primary keys detect collisions across owners. Existing student_profiles userId uniqueness comes from its one-to-one relation.

Snapshots perform a fixed eight bounded section queries, plus identity/state lookups inside a repeatable-read transaction. This is not an N+1 per-record loop. Writes lock one student's profile row; different students do not share that lock. Current section replacement is bounded at 50 rows; individual record-level pagination and more economical partial writes remain optimization work. No claim that this is suitable for unlimited histories.

The synthetic PostgreSQL smoke script runs EXPLAIN on owner/position reads. Tiny fixture plans are not representative of production cardinality. Staging must seed realistic distributions and inspect buffers, row estimates, index scans and concurrent lock wait before adding indexes or making capacity claims.
