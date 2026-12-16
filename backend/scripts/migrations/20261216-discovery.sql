BEGIN;
CREATE TABLE IF NOT EXISTS discovery_universities (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug varchar(120) UNIQUE NOT NULL, name varchar(200) NOT NULL,
 country char(2) NOT NULL CHECK(country IN ('CA','IE','AE','AU','GB')), website text NOT NULL,
 institution_type varchar(40), recognition jsonb, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS discovery_campuses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), university_id uuid NOT NULL REFERENCES discovery_universities(id),
 name varchar(200) NOT NULL, city varchar(150) NOT NULL, region varchar(150), UNIQUE(university_id,name)
);
CREATE TABLE IF NOT EXISTS discovery_programmes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug varchar(160) UNIQUE NOT NULL, campus_id uuid NOT NULL REFERENCES discovery_campuses(id),
 title varchar(200) NOT NULL, level varchar(30) NOT NULL, subject varchar(150) NOT NULL,
 state varchar(20) NOT NULL DEFAULT 'draft' CHECK(state IN('draft','published','archived')), revision integer NOT NULL DEFAULT 1,
 facts jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), search_vector tsvector GENERATED ALWAYS AS (to_tsvector('simple',title||' '||subject)) STORED
);
CREATE INDEX IF NOT EXISTS discovery_programme_search ON discovery_programmes USING gin(search_vector);
CREATE INDEX IF NOT EXISTS discovery_programme_filter ON discovery_programmes(state,level,subject,id);
CREATE TABLE IF NOT EXISTS discovery_revisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), programme_id uuid NOT NULL REFERENCES discovery_programmes(id), revision integer NOT NULL,
 facts jsonb NOT NULL, state varchar(20) NOT NULL, actor_id uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(programme_id,revision)
);
CREATE TABLE IF NOT EXISTS discovery_preferences (
 user_id uuid PRIMARY KEY REFERENCES users(id), revision integer NOT NULL DEFAULT 1, preferences jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS discovery_runs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id), fingerprint varchar(64) NOT NULL,
 preferences jsonb NOT NULL, results jsonb NOT NULL, summary jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS discovery_runs_owner ON discovery_runs(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS discovery_shortlists (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id), programme_id uuid NOT NULL REFERENCES discovery_programmes(id),
 saved_revision integer NOT NULL, notes varchar(2000) NOT NULL DEFAULT '', priority integer NOT NULL DEFAULT 0 CHECK(priority BETWEEN 0 AND 50),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,programme_id)
);
CREATE TABLE IF NOT EXISTS discovery_configuration (
 id integer PRIMARY KEY CHECK(id=1), revision integer NOT NULL DEFAULT 1, weights jsonb NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO discovery_configuration(id,weights) VALUES(1,'{"academic":30,"relevance":25,"budget":20,"english":10,"destination":10,"timing":5}') ON CONFLICT DO NOTHING;
COMMIT;
