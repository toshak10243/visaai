BEGIN;
CREATE TABLE IF NOT EXISTS document_requests (
 id uuid PRIMARY KEY,owner_id uuid NOT NULL REFERENCES users(id),document_type varchar(100) NOT NULL,
 payload bytea NOT NULL,required_condition text NOT NULL CHECK(required_condition IN('clean','confirmed')),
 origin text NOT NULL CHECK(origin IN('student','staff','rule')),status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','fulfilled','cancelled')),
 document_id uuid REFERENCES documents(id),upload_id uuid NOT NULL,token_hash char(64),expires_at timestamptz,consumed_at timestamptz,
 next_reminder_at timestamptz NOT NULL DEFAULT now(),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE document_requests ADD COLUMN IF NOT EXISTS evidence_expired boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS document_request_scope ON document_requests(owner_id,document_type) WHERE status<>'cancelled';
CREATE INDEX IF NOT EXISTS document_request_due ON document_requests(next_reminder_at) WHERE status='pending';
CREATE UNIQUE INDEX IF NOT EXISTS document_request_token ON document_requests(token_hash) WHERE token_hash IS NOT NULL;
ALTER TABLE auth_mail_jobs ADD COLUMN IF NOT EXISTS document_request_id uuid REFERENCES document_requests(id);
ALTER TABLE auth_mail_jobs ADD COLUMN IF NOT EXISTS document_request_token_hash char(64);
CREATE TABLE IF NOT EXISTS expert_callback_requests (
 id uuid PRIMARY KEY,owner_id uuid NOT NULL REFERENCES users(id),payload bytea NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','contacted','resolved')),
 revision integer NOT NULL DEFAULT 1,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS callback_owner_created ON expert_callback_requests(owner_id,created_at DESC);
CREATE INDEX IF NOT EXISTS callback_pending ON expert_callback_requests(status,created_at);
CREATE TABLE IF NOT EXISTS stakeholder_workflow_events (
 id uuid PRIMARY KEY,owner_id uuid NOT NULL REFERENCES users(id),actor_id uuid REFERENCES users(id),resource_id uuid NOT NULL,
 action varchar(100) NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS workflow_event_owner ON stakeholder_workflow_events(owner_id,created_at DESC);
CREATE TABLE IF NOT EXISTS document_workflow_context (
 owner_id uuid PRIMARY KEY REFERENCES users(id),programme_id uuid REFERENCES discovery_programmes(id),updated_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
