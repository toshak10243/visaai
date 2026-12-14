-- Preserve migration-owned indexes under existing development ORM sync metadata.
CREATE INDEX IF NOT EXISTS ocr_terminal_usage_pending ON document_extraction_jobs("userId",id) WHERE pipeline='ocr-v2' AND usage_settled=false AND status IN('succeeded','failed','cancelled');
CREATE INDEX IF NOT EXISTS ocr_jobs_owner_created ON document_extraction_jobs("userId","createdAt" DESC,id DESC);
