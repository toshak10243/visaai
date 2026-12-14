ALTER TABLE auth_mail_jobs ADD COLUMN IF NOT EXISTS challenge_id uuid REFERENCES auth_challenges(id);
CREATE INDEX IF NOT EXISTS auth_mail_jobs_pending_idx ON auth_mail_jobs(status,available_at) WHERE status='pending';
