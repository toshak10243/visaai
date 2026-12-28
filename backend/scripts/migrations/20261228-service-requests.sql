-- Phase P5: help delivered through outside partners, only with the student's consent.
BEGIN;
CREATE TABLE IF NOT EXISTS service_partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service varchar(20) NOT NULL,
  name varchar(200) NOT NULL,
  active boolean NOT NULL DEFAULT true,
  UNIQUE (service, name)
);
CREATE TABLE IF NOT EXISTS service_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service varchar(20) NOT NULL,
  details varchar(1000) NOT NULL DEFAULT '',
  status varchar(20) NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested','shared','done','closed','withdrawn')),
  partner_id uuid REFERENCES service_partners(id),
  -- The exact sentence the student agreed to, kept as proof.
  consent_text varchar(600) NOT NULL,
  consent_at timestamptz NOT NULL DEFAULT now(),
  staff_note varchar(1000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- One live request per service, so double clicks do not create duplicates.
CREATE UNIQUE INDEX IF NOT EXISTS service_request_open
  ON service_requests (student_id, service) WHERE status IN ('requested','shared');
COMMIT;
