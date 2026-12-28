-- Phase P2: enquiries from people who may not have an account yet.
BEGIN;
CREATE TABLE IF NOT EXISTS leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(120) NOT NULL,
  phone varchar(20) NOT NULL,
  email varchar(200),
  country char(2) CHECK (country IN ('CA','IE','AE','AU','GB')),
  intake varchar(60),
  message varchar(1000),
  source varchar(20) NOT NULL CHECK (source IN ('website','referral','social','partner','seminar')),
  status varchar(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','serious','closed')),
  mentor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  consent_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS leads_recent ON leads (status, created_at DESC);
CREATE TABLE IF NOT EXISTS lead_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES users(id),
  note varchar(2000) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
