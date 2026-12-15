ALTER TABLE document_extraction_jobs ADD COLUMN IF NOT EXISTS language_hint text NOT NULL DEFAULT 'auto';
