CREATE TABLE IF NOT EXISTS document_usage_policies (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),version varchar(80) NOT NULL UNIQUE,
 plan varchar(20) NOT NULL,limits jsonb NOT NULL,"approvedBy" uuid NOT NULL,
 "policyUrl" varchar(500) NOT NULL,"createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS document_usage_entitlements (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),"userId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 period varchar(80) NOT NULL,"policyVersion" varchar(80) NOT NULL,limits jsonb NOT NULL,
 "createdAt" timestamptz NOT NULL DEFAULT now(),UNIQUE("userId",period)
);
CREATE TABLE IF NOT EXISTS document_usage_events (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),"userId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 period varchar(80) NOT NULL,metric varchar(30) NOT NULL,reference varchar(150) NOT NULL,
 delta integer NOT NULL,"createdAt" timestamptz NOT NULL DEFAULT now(),UNIQUE("userId",period,metric,reference)
);
CREATE TABLE IF NOT EXISTS private_file_access_events (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),"documentId" uuid NOT NULL,"actorId" uuid NOT NULL,
 action varchar(30) NOT NULL,"createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS private_file_access_document_time ON private_file_access_events("documentId","createdAt");
ALTER TABLE razorpay_checkouts ADD COLUMN IF NOT EXISTS "policyVersion" varchar(80);
