BEGIN;
CREATE TABLE IF NOT EXISTS eligibility_rule_sets (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "scopeKey" varchar(64) NOT NULL, version integer NOT NULL,
 country varchar(2) NOT NULL, institution varchar(200) NOT NULL, programme varchar(200) NOT NULL,
 "intakeDate" date NOT NULL, state varchar(20) NOT NULL DEFAULT 'draft', criteria jsonb NOT NULL, sources jsonb NOT NULL,
 "verifiedOn" date NOT NULL, "validUntil" date NOT NULL, "createdBy" uuid NOT NULL,
 "publishedBy" uuid, "publishedAt" timestamptz, "retiredBy" uuid, "retiredAt" timestamptz, "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS eligibility_rule_scope_version ON eligibility_rule_sets ("scopeKey",version);
CREATE UNIQUE INDEX IF NOT EXISTS eligibility_rule_active_scope ON eligibility_rule_sets ("scopeKey") WHERE state='published';
CREATE TABLE IF NOT EXISTS eligibility_assessments (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 country varchar(2) NOT NULL, "ruleSetId" uuid, "ruleSnapshot" jsonb, "profileSnapshot" jsonb NOT NULL,
 result jsonb NOT NULL, "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS eligibility_assessment_owner_time ON eligibility_assessments ("userId","createdAt");
COMMIT;
