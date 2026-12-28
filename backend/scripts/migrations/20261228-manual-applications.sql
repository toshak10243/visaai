-- Students may track an application that has no published eligibility rule.
ALTER TABLE programme_applications ALTER COLUMN "sourceRuleId" DROP NOT NULL;
