-- Version-bound existing OCR contract, no new extraction implementation.
ALTER TABLE document_extraction_jobs ADD COLUMN IF NOT EXISTS "versionId" uuid;
CREATE TABLE IF NOT EXISTS document_checklist_rules (
 id uuid PRIMARY KEY, code varchar(100) NOT NULL UNIQUE, document_type varchar(100) NOT NULL,
 country_code varchar(2) CHECK(country_code IN('CA','IE','AE','AU','GB')), qualification varchar(100), funding_source varchar(100),
 requirement varchar(20) NOT NULL CHECK(requirement IN('required','recommended','optional','conditional')),
 official boolean NOT NULL DEFAULT false, source_url text, effective_date date, reviewed_at timestamptz, reviewed_by uuid REFERENCES users(id),
 rule_version varchar(50) NOT NULL, enabled boolean NOT NULL DEFAULT true,
 CHECK(NOT official OR (source_url IS NOT NULL AND country_code IS NOT NULL AND source_url ~ '^https://' AND effective_date IS NOT NULL AND reviewed_at IS NOT NULL AND reviewed_by IS NOT NULL))
);
INSERT INTO document_checklist_rules(id,code,document_type,requirement,rule_version)
VALUES(gen_random_uuid(),'planning-passport','passport','recommended','planning-20261214'),(gen_random_uuid(),'planning-transcript','transcript','recommended','planning-20261214'),(gen_random_uuid(),'planning-resume','resume','recommended','planning-20261214') ON CONFLICT(code) DO NOTHING;

ALTER TABLE document_file_versions ADD COLUMN IF NOT EXISTS processing_attempts integer NOT NULL DEFAULT 0;
ALTER TABLE document_file_versions ADD COLUMN IF NOT EXISTS processing_engine varchar(100);
ALTER TABLE document_file_versions ADD COLUMN IF NOT EXISTS processing_engine_version varchar(100);
ALTER TABLE document_file_versions ADD COLUMN IF NOT EXISTS processing_error_code varchar(50);
