CREATE TABLE IF NOT EXISTS discovery_sources (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), url text UNIQUE NOT NULL,
 approved boolean NOT NULL DEFAULT false, approval_note varchar(1000), approved_by uuid REFERENCES users(id),
 interval_hours integer NOT NULL DEFAULT 168 CHECK(interval_hours BETWEEN 24 AND 720),
 last_checked timestamptz, next_due timestamptz NOT NULL DEFAULT now(), last_digest char(64),
 last_sections jsonb, last_status varchar(30), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS discovery_source_programmes (
 source_id uuid NOT NULL REFERENCES discovery_sources(id), programme_id uuid NOT NULL REFERENCES discovery_programmes(id),
 PRIMARY KEY(source_id,programme_id)
);
CREATE TABLE IF NOT EXISTS discovery_source_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),source_id uuid NOT NULL REFERENCES discovery_sources(id),
 state varchar(20) NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','running','succeeded','blocked','failed')),
 attempts integer NOT NULL DEFAULT 0,claim_token uuid,lease_until timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),finished_at timestamptz,error_code varchar(60)
);
CREATE UNIQUE INDEX IF NOT EXISTS discovery_source_active ON discovery_source_jobs(source_id) WHERE state IN ('queued','running');
CREATE INDEX IF NOT EXISTS discovery_source_queue ON discovery_source_jobs(state,created_at);
CREATE TABLE IF NOT EXISTS discovery_source_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),source_id uuid NOT NULL REFERENCES discovery_sources(id),
 job_id uuid REFERENCES discovery_source_jobs(id),kind varchar(40) NOT NULL,
 evidence jsonb NOT NULL,status varchar(20) NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','acknowledged')),
 created_at timestamptz NOT NULL DEFAULT now(),reviewed_by uuid REFERENCES users(id),reviewed_at timestamptz,review_note varchar(1000)
);
CREATE INDEX IF NOT EXISTS discovery_source_pending ON discovery_source_reviews(status,created_at DESC);
CREATE TABLE IF NOT EXISTS discovery_maintenance_configuration (
 id integer PRIMARY KEY CHECK(id=1),enabled boolean NOT NULL DEFAULT false,last_dispatch_at timestamptz
);
INSERT INTO discovery_maintenance_configuration(id)VALUES(1) ON CONFLICT DO NOTHING;
