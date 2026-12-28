-- Phase P1: partner universities and each student's chosen route.
BEGIN;
CREATE TABLE IF NOT EXISTS partner_universities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(200) NOT NULL,
  country char(2) NOT NULL CHECK (country IN ('CA','IE','AE','AU','GB')),
  active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country, name)
);
-- Append only: the highest revision is the current choice, older rows are the history.
CREATE TABLE IF NOT EXISTS study_route_selections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  revision integer NOT NULL,
  route varchar(10) NOT NULL CHECK (route IN ('partner','own')),
  partner_university_id uuid REFERENCES partner_universities(id),
  service_fee_inr integer NOT NULL,
  visa_fee_inr integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, revision),
  CHECK ((route = 'partner') = (partner_university_id IS NOT NULL))
);
COMMIT;
