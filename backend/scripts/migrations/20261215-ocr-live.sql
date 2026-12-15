-- Additive provider evidence only; original extraction payloads are immutable.
CREATE TABLE IF NOT EXISTS document_extraction_ai_suggestions (
 id uuid PRIMARY KEY, result_id uuid NOT NULL REFERENCES document_extraction_results(id),
 owner_id uuid NOT NULL REFERENCES users(id), version_id uuid NOT NULL REFERENCES document_file_versions(id),
 reservation_id uuid NOT NULL UNIQUE REFERENCES ocr_ai_usage(id), payload bytea NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ocr_ai_suggestions_result ON document_extraction_ai_suggestions(result_id,created_at DESC);
ALTER TABLE ocr_ai_usage ADD COLUMN IF NOT EXISTS input_tokens integer;
ALTER TABLE ocr_ai_usage ADD COLUMN IF NOT EXISTS output_tokens integer;
ALTER TABLE ocr_ai_usage ADD COLUMN IF NOT EXISTS model_version text;
