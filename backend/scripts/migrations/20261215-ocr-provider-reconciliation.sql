CREATE INDEX IF NOT EXISTS ocr_ai_usage_approval ON ocr_ai_usage(pricing_version,created_at);
CREATE TABLE IF NOT EXISTS ocr_ai_reconciliations (
 id uuid PRIMARY KEY, usage_id uuid NOT NULL UNIQUE REFERENCES ocr_ai_usage(id),
 actor_id uuid NOT NULL REFERENCES users(id), receipt_sha256 text NOT NULL,
 actual_amount numeric(16,8) NOT NULL CHECK(actual_amount>=0),
 created_at timestamptz NOT NULL DEFAULT now()
);
