-- Apply before deploying with synchronize=false. PostgreSQL 12+.
-- Consultant accounts are provisioned administratively, never via public signup.
ALTER TYPE users_role_enum ADD VALUE IF NOT EXISTS 'consultant';
BEGIN;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS "reviewRevision" integer NOT NULL DEFAULT 0;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS "deletedAt" timestamptz;
CREATE TABLE IF NOT EXISTS document_review_events (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
 "documentId" uuid NOT NULL,
 "ownerId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 "actorId" uuid NOT NULL,
 "actorName" varchar(201) NOT NULL,
 "actorRole" varchar(30) NOT NULL,
 action varchar(40) NOT NULL,
 reason text,
 revision integer NOT NULL,
 snapshot jsonb NOT NULL,
 "createdAt" timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS document_review_event_document_time ON document_review_events ("documentId", "createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS document_review_event_revision ON document_review_events ("documentId", revision);
CREATE INDEX IF NOT EXISTS document_review_queue_stage_updated ON documents (("verificationReport" ->> 'stage'), "updatedAt", id) WHERE "deletedAt" IS NULL;
-- Quarantine known legacy simulated success results; never count them as human acceptance.
UPDATE documents SET status='warning', "verifiedAt"=NULL,
 "verificationReport"=jsonb_build_object('stage','legacy_demo_result','authenticityVerified',false,'findings',jsonb_build_array('Legacy demonstration output. Re-upload and extract for review.'))
 WHERE "verificationReport" ? 'authenticityScore';
COMMIT;
