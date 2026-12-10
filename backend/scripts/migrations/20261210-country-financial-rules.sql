BEGIN;
CREATE TABLE IF NOT EXISTS country_financial_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  inputs jsonb NOT NULL,
  result jsonb NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS country_financial_owner_created_idx ON country_financial_snapshots ("userId", "createdAt");
COMMIT;
