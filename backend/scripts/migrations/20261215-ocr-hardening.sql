-- Additive hardening metadata; no existing sensitive report is rewritten here.
ALTER TABLE document_extraction_jobs ADD COLUMN IF NOT EXISTS usage_settled boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS ocr_terminal_usage_pending ON document_extraction_jobs("userId",id) WHERE pipeline='ocr-v2' AND usage_settled=false AND status IN('succeeded','failed','cancelled');
CREATE TABLE IF NOT EXISTS ocr_ai_usage (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES users(id), request_key text NOT NULL UNIQUE,
 provider text NOT NULL CHECK(provider IN('openai','gemini')), model text NOT NULL,
 currency text NOT NULL CHECK(currency='USD'), reserved_amount numeric(16,8) NOT NULL CHECK(reserved_amount>0),
 actual_amount numeric(16,8) CHECK(actual_amount>=0), status text NOT NULL CHECK(status IN('RESERVED','SUCCEEDED','FAILED','UNCERTAIN')),
 consent_reference text NOT NULL, pricing_version text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz
);
CREATE INDEX IF NOT EXISTS ocr_ai_usage_period ON ocr_ai_usage(created_at,owner_id);
CREATE TABLE IF NOT EXISTS ocr_ai_consents (
 reference text PRIMARY KEY,owner_id uuid NOT NULL REFERENCES users(id),document_id uuid NOT NULL REFERENCES documents(id),
 version_id uuid NOT NULL REFERENCES document_file_versions(id),provider text NOT NULL CHECK(provider IN('openai','gemini')),
 policy_version text NOT NULL,accepted_at timestamptz NOT NULL DEFAULT now(),expires_at timestamptz NOT NULL,revoked_at timestamptz
);
CREATE TABLE IF NOT EXISTS document_legacy_ocr_archives (
 document_id uuid PRIMARY KEY REFERENCES documents(id), owner_id uuid NOT NULL REFERENCES users(id),
 payload bytea NOT NULL, source_hash text NOT NULL, state text NOT NULL CHECK(state IN('ENCRYPTED','RESTORED')),
 created_at timestamptz NOT NULL DEFAULT now(), restored_at timestamptz
);
