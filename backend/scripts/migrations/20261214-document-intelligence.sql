-- Additive Phase 4 encrypted immutable results and durable progress; existing records preserved.
ALTER TABLE document_extraction_jobs ADD COLUMN IF NOT EXISTS pipeline text NOT NULL DEFAULT 'legacy-v1';
ALTER TABLE document_extraction_jobs ADD COLUMN IF NOT EXISTS stage text NOT NULL DEFAULT 'QUEUED';
ALTER TABLE document_extraction_jobs ADD COLUMN IF NOT EXISTS progress_page integer NOT NULL DEFAULT 0;
ALTER TABLE document_extraction_jobs ADD COLUMN IF NOT EXISTS total_pages integer;
ALTER TABLE document_extraction_jobs ADD COLUMN IF NOT EXISTS cancel_requested boolean NOT NULL DEFAULT false;
ALTER TABLE document_extraction_jobs ADD COLUMN IF NOT EXISTS completed_at timestamptz;
CREATE INDEX IF NOT EXISTS ocr_jobs_owner_created ON document_extraction_jobs("userId","createdAt" DESC,id DESC);
CREATE TABLE IF NOT EXISTS document_extraction_results (
 id uuid PRIMARY KEY, document_id uuid NOT NULL REFERENCES documents(id), version_id uuid NOT NULL REFERENCES document_file_versions(id),
 owner_id uuid NOT NULL REFERENCES users(id), job_id uuid NOT NULL UNIQUE REFERENCES document_extraction_jobs(id),
 schema_version text NOT NULL CHECK(schema_version='ocr-v2'), payload bytea NOT NULL CHECK(octet_length(payload)<=3000000),
 review_revision integer NOT NULL DEFAULT 0 CHECK(review_revision>=0), review_status text NOT NULL DEFAULT 'AWAITING_REVIEW' CHECK(review_status IN('AWAITING_REVIEW','DRAFT','STUDENT_CONFIRMED','REQUESTED','HUMAN_REVIEWED','CORRECTION_REQUIRED')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ocr_results_owner_version ON document_extraction_results(owner_id,document_id,version_id,created_at DESC);
CREATE TABLE IF NOT EXISTS document_extraction_reviews (
 id uuid PRIMARY KEY,result_id uuid NOT NULL REFERENCES document_extraction_results(id),actor_id uuid NOT NULL REFERENCES users(id),
 revision integer NOT NULL CHECK(revision>0),action text NOT NULL,payload bytea NOT NULL CHECK(octet_length(payload)<=200000),created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(result_id,revision)
);
CREATE TABLE IF NOT EXISTS document_profile_reconciliations (
 id uuid PRIMARY KEY,owner_id uuid NOT NULL REFERENCES users(id),result_id uuid NOT NULL REFERENCES document_extraction_results(id),
 section text NOT NULL,record_id uuid NOT NULL,field_key text NOT NULL,profile_revision integer NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
