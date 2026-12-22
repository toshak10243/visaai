BEGIN;
CREATE TABLE IF NOT EXISTS knowledge_consents (
 document_id uuid PRIMARY KEY REFERENCES documents(id), owner_id uuid NOT NULL REFERENCES users(id),
 generation uuid NOT NULL, allowed boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS knowledge_jobs (
 id uuid PRIMARY KEY, document_id uuid NOT NULL REFERENCES documents(id), owner_id uuid NOT NULL REFERENCES users(id),
 version_id uuid NOT NULL, result_id uuid NOT NULL, review_revision integer NOT NULL,
 generation uuid NOT NULL, model text NOT NULL,
 state text NOT NULL CHECK(state IN ('queued','processing','ready','failed','cancelled')),
 attempts integer NOT NULL DEFAULT 0, lease_until timestamptz, claim uuid,
 available_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(),
 error_code text, UNIQUE(document_id,result_id,review_revision,generation,model)
);
CREATE INDEX IF NOT EXISTS knowledge_jobs_pending ON knowledge_jobs(state,available_at);
CREATE TABLE IF NOT EXISTS knowledge_indexes (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES users(id), document_id uuid NOT NULL REFERENCES documents(id),
 version_id uuid NOT NULL, result_id uuid NOT NULL, review_revision integer NOT NULL,
 generation uuid NOT NULL, model text NOT NULL, payload bytea NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(document_id)
);
CREATE INDEX IF NOT EXISTS knowledge_indexes_owner ON knowledge_indexes(owner_id,document_id);
COMMIT;
