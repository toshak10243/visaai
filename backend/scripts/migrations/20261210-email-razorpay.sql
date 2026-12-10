BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS "planStartedAt" timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS "planExpiresAt" timestamptz;
CREATE TABLE IF NOT EXISTS email_notification_outbox (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 "dedupeKey" varchar(200) NOT NULL, type varchar(30) NOT NULL, title varchar(150) NOT NULL, body varchar(500) NOT NULL, href varchar(200) NOT NULL,
 status varchar(20) NOT NULL DEFAULT 'pending', attempts integer NOT NULL DEFAULT 0, "nextAttemptAt" timestamptz NOT NULL DEFAULT now(),
 "lockedAt" timestamptz, "claimToken" uuid, "lastErrorCode" varchar(50), "acceptedAt" timestamptz, "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS email_notification_dedupe ON email_notification_outbox ("userId","dedupeKey");
CREATE INDEX IF NOT EXISTS email_notification_due ON email_notification_outbox (status,"nextAttemptAt");
CREATE TABLE IF NOT EXISTS email_notification_attempts (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "outboxId" uuid NOT NULL REFERENCES email_notification_outbox(id) ON DELETE CASCADE,
 attempt integer NOT NULL, outcome varchar(20) NOT NULL, "errorCode" varchar(50), "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS email_notification_attempt_number ON email_notification_attempts ("outboxId",attempt);
CREATE TABLE IF NOT EXISTS razorpay_checkouts (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 "requestKey" uuid NOT NULL, plan varchar(20) NOT NULL, "amountPaise" integer NOT NULL,
 "orderId" varchar(100) NOT NULL UNIQUE, "paymentId" varchar(100) UNIQUE,
 status varchar(30) NOT NULL DEFAULT 'created', "appliedAt" timestamptz, "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS razorpay_checkout_request ON razorpay_checkouts ("userId","requestKey");
COMMIT;
