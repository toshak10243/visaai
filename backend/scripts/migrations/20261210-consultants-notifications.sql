BEGIN;
CREATE TABLE IF NOT EXISTS student_consultant_assignments (
 "studentId" uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 "consultantId" uuid REFERENCES users(id) ON DELETE RESTRICT,
 revision integer NOT NULL, "assignedBy" uuid NOT NULL, "updatedAt" timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS student_consultant_lookup ON student_consultant_assignments ("consultantId","updatedAt");
CREATE TABLE IF NOT EXISTS consultant_assignment_events (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "studentId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 "previousConsultantId" uuid, "consultantId" uuid, "actorId" uuid NOT NULL, revision integer NOT NULL,
 reason varchar(1500) NOT NULL, "createdAt" timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX IF NOT EXISTS consultant_assignment_event_revision ON consultant_assignment_events ("studentId",revision);
CREATE TABLE IF NOT EXISTS in_app_notifications (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 "dedupeKey" varchar(200) NOT NULL, type varchar(30) NOT NULL, title varchar(150) NOT NULL,
 body varchar(500) NOT NULL, href varchar(200) NOT NULL, "readAt" timestamptz, "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS in_app_notification_dedupe ON in_app_notifications ("userId","dedupeKey");
CREATE INDEX IF NOT EXISTS in_app_notification_owner_time ON in_app_notifications ("userId","createdAt");
COMMIT;
