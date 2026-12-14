-- Legacy key metadata may be unknown; never fabricate an encryption key identifier.
ALTER TABLE document_file_versions ALTER COLUMN key_id DROP NOT NULL;
