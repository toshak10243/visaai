-- Preserve original academic precision; money remains NUMERIC(16,2).
ALTER TABLE student_profile_education ALTER COLUMN score TYPE numeric(18,6), ALTER COLUMN "maximumScore" TYPE numeric(18,6);
