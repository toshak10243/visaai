-- Phase P4: scholarships, each tied to the official page it was read from.
BEGIN;
CREATE TABLE IF NOT EXISTS scholarship_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(200) NOT NULL,
  provider varchar(200) NOT NULL,
  country char(2) NOT NULL CHECK (country IN ('CA','IE','AE','AU','GB')),
  official_url varchar(500) NOT NULL UNIQUE,
  summary varchar(1000) NOT NULL,
  deadline date,
  checked_on date NOT NULL,
  published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
