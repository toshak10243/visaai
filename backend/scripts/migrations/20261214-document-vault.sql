-- Additive document vault; existing documents and encrypted files remain untouched.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS "currentVersionId" uuid;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS "pendingVersionId" uuid;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS "fileRevision" integer NOT NULL DEFAULT 0 CHECK ("fileRevision">=0);
CREATE TABLE IF NOT EXISTS document_file_versions (
 id uuid PRIMARY KEY, document_id uuid NOT NULL REFERENCES documents(id), owner_id uuid NOT NULL REFERENCES users(id),
 version_number integer NOT NULL CHECK(version_number>0), upload_id uuid NOT NULL,
 storage_key varchar(255) NOT NULL UNIQUE, storage_provider varchar(20) NOT NULL DEFAULT 'local',
 original_name varchar(255) NOT NULL, mime varchar(100) NOT NULL, bytes bigint NOT NULL CHECK(bytes>0),
 sha256 varchar(64) CHECK(sha256 ~ '^[a-f0-9]{64}$'), key_id varchar(32) NOT NULL,
 state varchar(20) NOT NULL DEFAULT 'QUARANTINED' CHECK(state IN('QUARANTINED','SCANNING','READY','REJECTED','SCAN_FAILED','DELETED')),
 review_snapshot jsonb, scan_result varchar(40), page_count integer, error_code varchar(50),
 processing_status varchar(20) NOT NULL DEFAULT 'NOT_REQUESTED', review_status varchar(20) NOT NULL DEFAULT 'NOT_REVIEWED',
 association_kind varchar(20) CHECK(association_kind IN('education','language','experience')), association_id uuid,
 created_at timestamptz NOT NULL DEFAULT now(), scanned_at timestamptz, deleted_at timestamptz, purge_after timestamptz, purged_at timestamptz,
 UNIQUE(document_id,version_number), UNIQUE(owner_id,upload_id)
);
CREATE INDEX IF NOT EXISTS vault_versions_owner_stored ON document_file_versions(owner_id) INCLUDE(bytes) WHERE purged_at IS NULL;
CREATE INDEX IF NOT EXISTS vault_versions_document ON document_file_versions(document_id,version_number DESC);
CREATE INDEX IF NOT EXISTS vault_versions_cleanup ON document_file_versions(purge_after) WHERE state='DELETED' AND purged_at IS NULL;
CREATE TABLE IF NOT EXISTS document_security_jobs (
 id uuid PRIMARY KEY, version_id uuid NOT NULL REFERENCES document_file_versions(id), owner_id uuid NOT NULL REFERENCES users(id),
 kind varchar(10) NOT NULL CHECK(kind IN('scan','purge')), status varchar(15) NOT NULL DEFAULT 'pending' CHECK(status IN('pending','processing','done','failed')),
 attempts integer NOT NULL DEFAULT 0, available_at timestamptz NOT NULL DEFAULT now(), lease_until timestamptz, claim_id uuid,
 error_code varchar(50), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS vault_jobs_active ON document_security_jobs(version_id,kind) WHERE status IN('pending','processing');
CREATE INDEX IF NOT EXISTS vault_jobs_pending ON document_security_jobs(available_at,created_at) WHERE status='pending';
CREATE TABLE IF NOT EXISTS document_checklist_preferences (
 owner_id uuid NOT NULL REFERENCES users(id), document_type varchar(100) NOT NULL, disposition varchar(20) NOT NULL CHECK(disposition IN('unavailable','not_applicable','applicable')),
 updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,document_type)
);
CREATE INDEX IF NOT EXISTS vault_documents_owner_updated ON documents("userId","updatedAt" DESC,id DESC) WHERE "deletedAt" IS NULL;
CREATE INDEX IF NOT EXISTS vault_documents_owner_type ON documents("userId","documentType") WHERE "deletedAt" IS NULL;
