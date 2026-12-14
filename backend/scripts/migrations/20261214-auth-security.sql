CREATE TABLE IF NOT EXISTS auth_sessions (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), token_hash varchar(64) NOT NULL,
 previous_hash varchar(64), rotated_at timestamptz, remember_me boolean NOT NULL DEFAULT false,
 device varchar(200) NOT NULL DEFAULT 'Unknown browser', created_at timestamptz NOT NULL DEFAULT now(),
 last_activity_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
 idle_expires_at timestamptz NOT NULL, revoked_at timestamptz, revoke_reason varchar(80)
);
CREATE INDEX IF NOT EXISTS auth_sessions_user_idx ON auth_sessions(user_id,expires_at);
CREATE TABLE IF NOT EXISTS auth_challenges (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), purpose varchar(30) NOT NULL,
 target varchar(255) NOT NULL, digest varchar(64) NOT NULL, attempts integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL, consumed_at timestamptz
);
CREATE INDEX IF NOT EXISTS auth_challenges_user_idx ON auth_challenges(user_id,purpose,created_at DESC);
CREATE TABLE IF NOT EXISTS auth_rate_windows (
 key varchar(150) PRIMARY KEY, count integer NOT NULL, reset_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_events (
 id uuid PRIMARY KEY, user_id uuid REFERENCES users(id), actor_id uuid REFERENCES users(id),
 action varchar(80) NOT NULL, detail jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_events_user_idx ON auth_events(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS auth_mail_jobs (
 id uuid PRIMARY KEY, user_id uuid REFERENCES users(id), payload text,
 expires_at timestamptz NOT NULL, available_at timestamptz NOT NULL DEFAULT now(),
 attempts integer NOT NULL DEFAULT 0, status varchar(20) NOT NULL DEFAULT 'pending',
 leased_until timestamptz, created_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz
);
CREATE TABLE IF NOT EXISTS auth_invitations (
 id uuid PRIMARY KEY, email varchar(255) NOT NULL, token_hash varchar(64) NOT NULL UNIQUE,
 invited_by uuid NOT NULL REFERENCES users(id), expires_at timestamptz NOT NULL, consumed_at timestamptz
);
CREATE TABLE IF NOT EXISTS auth_account_controls (
 user_id uuid PRIMARY KEY REFERENCES users(id), consents jsonb, deletion_requested_at timestamptz,
 marketing_consent boolean NOT NULL DEFAULT false
);
-- Existing verified users are unaffected. Never retain a legacy plaintext OTP.
UPDATE users SET "emailOtp"=NULL, "emailOtpExpiry"=NULL WHERE "emailOtp" IS NOT NULL;
