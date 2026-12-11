BEGIN;
CREATE TABLE IF NOT EXISTS interview_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "userId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 country varchar(2) NOT NULL,
 mode varchar(16) NOT NULL,
 status varchar(16) NOT NULL DEFAULT 'active',
 revision integer NOT NULL DEFAULT 0,
 "profileSnapshot" jsonb NOT NULL,
 turns jsonb NOT NULL,
 "currentQuestion" jsonb,
 report jsonb,
 "consentedAt" timestamptz,
 "questionVersion" varchar(50) NOT NULL,
 "pendingToken" uuid,
 "pendingAt" timestamptz,
 "turnAttempts" integer NOT NULL DEFAULT 0,
 "createdAt" timestamptz NOT NULL DEFAULT now(),
 "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS interview_owner_created_idx ON interview_sessions ("userId", "createdAt");
COMMIT;
