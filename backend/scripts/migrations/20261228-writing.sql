-- Phase P3: SOP, LOR and CV drafts with mentor review.
BEGIN;
CREATE TABLE IF NOT EXISTS writing_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind varchar(3) NOT NULL CHECK (kind IN ('sop','lor','cv')),
  title varchar(200) NOT NULL,
  content text NOT NULL DEFAULT '',
  recommender varchar(200),
  recommender_approved boolean NOT NULL DEFAULT false,
  status varchar(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','submitted','changes_requested','approved')),
  revision integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS writing_by_student ON writing_documents (student_id, updated_at DESC);
-- What was sent for review and what the reviewer replied. Never edited.
CREATE TABLE IF NOT EXISTS writing_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES writing_documents(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES users(id),
  action varchar(20) NOT NULL CHECK (action IN ('submitted','changes_requested','approved','reopened')),
  content text NOT NULL,
  comment varchar(2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
