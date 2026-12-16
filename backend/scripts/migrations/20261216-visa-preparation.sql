BEGIN;
CREATE TABLE IF NOT EXISTS visa_rule_bundles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),country char(2) NOT NULL CHECK(country IN ('CA','IE','AE','AU','GB')),
 revision integer NOT NULL CHECK(revision>0),state varchar(12) NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','published','archived')),
 definition jsonb NOT NULL,created_by uuid REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now(),
 published_by uuid REFERENCES users(id),published_at timestamptz,UNIQUE(country,revision)
);
CREATE INDEX IF NOT EXISTS visa_rule_selection ON visa_rule_bundles(country,state,revision DESC);
CREATE TABLE IF NOT EXISTS visa_preparation_cases (
 id uuid PRIMARY KEY,owner_id uuid NOT NULL REFERENCES users(id),revision integer NOT NULL DEFAULT 1,
 payload bytea NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS visa_cases_owner ON visa_preparation_cases(owner_id,updated_at DESC,id);
CREATE TABLE IF NOT EXISTS visa_preparation_snapshots (
 id uuid PRIMARY KEY,case_id uuid NOT NULL REFERENCES visa_preparation_cases(id),owner_id uuid NOT NULL REFERENCES users(id),
 draft_revision integer NOT NULL,rule_id uuid REFERENCES visa_rule_bundles(id),fingerprint char(64) NOT NULL,
 payload bytea NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(case_id,fingerprint)
);
CREATE INDEX IF NOT EXISTS visa_snapshots_owner ON visa_preparation_snapshots(owner_id,created_at DESC,id);
CREATE TABLE IF NOT EXISTS visa_preparation_reviews (
 id uuid PRIMARY KEY,snapshot_id uuid NOT NULL REFERENCES visa_preparation_snapshots(id),owner_id uuid NOT NULL REFERENCES users(id),
 actor_id uuid NOT NULL REFERENCES users(id),payload bytea NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS visa_reviews_snapshot ON visa_preparation_reviews(snapshot_id,created_at,id);
CREATE TABLE IF NOT EXISTS visa_rule_source_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),rule_id uuid NOT NULL REFERENCES visa_rule_bundles(id),actor_id uuid REFERENCES users(id),
 note varchar(1500) NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE visa_rule_source_reviews ALTER COLUMN id SET DEFAULT gen_random_uuid();
COMMIT;
