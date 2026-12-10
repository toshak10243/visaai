BEGIN;
CREATE TABLE IF NOT EXISTS programme_applications (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 "scopeKey" varchar(64) NOT NULL, "sourceRuleId" uuid NOT NULL, programme jsonb NOT NULL,
 status varchar(40) NOT NULL DEFAULT 'preparing', revision integer NOT NULL DEFAULT 1, offer jsonb,
 "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS programme_application_owner_scope ON programme_applications ("userId","scopeKey");
CREATE TABLE IF NOT EXISTS programme_application_events (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "applicationId" uuid NOT NULL REFERENCES programme_applications(id) ON DELETE CASCADE,
 "actorId" uuid NOT NULL, revision integer NOT NULL, type varchar(30) NOT NULL, reason varchar(1500) NOT NULL, payload jsonb NOT NULL,
 "createdAt" timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX IF NOT EXISTS programme_application_event_revision ON programme_application_events ("applicationId",revision);
CREATE TABLE IF NOT EXISTS programme_application_tasks (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "applicationId" uuid NOT NULL REFERENCES programme_applications(id) ON DELETE CASCADE,
 title varchar(200) NOT NULL, kind varchar(20) NOT NULL, "dueDate" date, completed boolean NOT NULL DEFAULT false,
 "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS programme_application_tasks_owner ON programme_application_tasks ("applicationId");
COMMIT;
