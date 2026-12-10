CREATE TABLE IF NOT EXISTS document_extraction_jobs (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
 "documentId" uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
 "userId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 status varchar(20) NOT NULL DEFAULT 'pending', attempts integer NOT NULL DEFAULT 0,
 "nextAttemptAt" timestamptz NOT NULL DEFAULT now(), "lockedAt" timestamptz,
 "claimToken" uuid, "errorCode" varchar(40), "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS extraction_jobs_status_due ON document_extraction_jobs(status,"nextAttemptAt");
