CREATE TABLE IF NOT EXISTS financial_readiness_snapshots (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  "userId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  inputs jsonb NOT NULL,
  result jsonb NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS financial_readiness_owner_created ON financial_readiness_snapshots("userId", "createdAt");
