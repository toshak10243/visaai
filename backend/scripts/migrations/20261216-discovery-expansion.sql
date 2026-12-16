-- Additive, no student/profile/OCR changes. Imports are transactional draft batches.
CREATE TABLE IF NOT EXISTS discovery_imports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
 format varchar(10) NOT NULL CHECK(format IN ('json','csv','repository')),
 record_count integer NOT NULL CHECK(record_count BETWEEN 1 AND 1000),
 digest char(64) NOT NULL,
 programme_ids jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS discovery_imports_created ON discovery_imports(created_at DESC,id);
CREATE INDEX IF NOT EXISTS discovery_university_country ON discovery_universities(country,id);
CREATE INDEX IF NOT EXISTS discovery_campus_university ON discovery_campuses(university_id,id);
