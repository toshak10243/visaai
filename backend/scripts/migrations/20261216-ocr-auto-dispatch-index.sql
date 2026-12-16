-- Additive sparse index for explicit new-upload intents; no data rewrite.
-- Execute outside a transaction. Representative production plans stay open.
CREATE INDEX CONCURRENTLY IF NOT EXISTS ocr_auto_dispatch_ready
ON document_file_versions(created_at,id) INCLUDE(document_id,owner_id)
WHERE processing_status='AUTO_REQUESTED' AND state='READY' AND scan_result='clean'
AND deleted_at IS NULL AND purged_at IS NULL;
