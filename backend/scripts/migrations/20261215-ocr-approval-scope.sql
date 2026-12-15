ALTER TABLE ocr_ai_usage ADD COLUMN IF NOT EXISTS approval_reference text NOT NULL DEFAULT '';
-- Preserve the same lifetime authorization across future pricing/model versions.
UPDATE ocr_ai_usage SET approval_reference='owner-20261215-ocr-synthetic-025'
WHERE approval_reference='' AND pricing_version='google-standard-20261215-gemini35lite-synthetic-approval';
CREATE INDEX IF NOT EXISTS ocr_ai_usage_approval_reference ON ocr_ai_usage(approval_reference,created_at);
