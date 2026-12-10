BEGIN;
CREATE TABLE IF NOT EXISTS programme_shortlists (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 "scopeKey" varchar(64) NOT NULL, "savedRuleId" uuid NOT NULL, "savedRule" jsonb NOT NULL,
 "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS programme_shortlist_owner_scope ON programme_shortlists ("userId","scopeKey");
COMMIT;
