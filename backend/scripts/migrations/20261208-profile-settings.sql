-- Additive schema changes for environments with synchronize disabled.
-- Back up the database and apply with the usual release process before deployment.
BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS "notificationPreferences" jsonb NOT NULL DEFAULT '{"email":true,"whatsapp":false,"inApp":true}'::jsonb;
ALTER TABLE users ADD COLUMN IF NOT EXISTS timezone varchar(100) NOT NULL DEFAULT 'Asia/Kolkata';
ALTER TABLE student_profiles ADD COLUMN IF NOT EXISTS "targetUniversity" varchar(255);
ALTER TABLE student_profiles ADD COLUMN IF NOT EXISTS "targetCourse" varchar(255);
ALTER TABLE student_profiles ADD COLUMN IF NOT EXISTS "courseStartDate" date;
ALTER TABLE student_profiles ADD COLUMN IF NOT EXISTS "courseEndDate" date;
ALTER TABLE student_profiles ADD COLUMN IF NOT EXISTS "onboardingStep" integer NOT NULL DEFAULT 1;
ALTER TABLE student_profiles ADD COLUMN IF NOT EXISTS "historyReviewed" boolean NOT NULL DEFAULT false;
ALTER TABLE student_profiles ADD COLUMN IF NOT EXISTS "onboardingCompletedAt" timestamptz;
ALTER TABLE student_profiles ALTER COLUMN "profileCompletionPercentage" SET DEFAULT 0;
ALTER TABLE student_profiles ALTER COLUMN "targetCountry" SET DEFAULT '';
ALTER TABLE student_profiles ALTER COLUMN "sourceOfFunds" SET DEFAULT '';
COMMIT;
