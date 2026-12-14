// Explicit local-only OTP delivery check for the selected, existing student.
const { DataSource } = require('typeorm');
const { ConfigService } = require('@nestjs/config');
const { AuthSecurityService } = require('../dist/auth/auth-security.service');
const { EmailService } = require('../dist/modules/email/email.service');
(async () => {
  const target = process.argv[2] || process.env.DEMO_STUDENT_EMAIL;
  if (!target || !/^\S+@\S+\.\S+$/.test(target))
    throw Error('A recipient is required');
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1', '::1'].includes(
      process.env.DB_HOST || 'localhost',
    )
  )
    throw Error('Local development only');
  const db = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await db.initialize();
  try {
    const config = new ConfigService(process.env),
      security = new AuthSecurityService(db, config, new EmailService(config));
    const [user] = await db.query(
      'SELECT id,role,"isActive","isEmailVerified" FROM users WHERE email=$1',
      [target],
    );
    if (user?.role !== 'student' || !user.isActive)
      throw Error('Expected active student not found');
    const purpose = user.isEmailVerified ? 'email_change' : 'email';
    await security.requestCode(
      target,
      'authorized-local-otp-check',
      purpose,
      user.isEmailVerified ? user.id : undefined,
    );
    await security.deliver();
    const [job] = await db.query(
      'SELECT status FROM auth_mail_jobs WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1',
      [user.id],
    );
    console.log(
      'Genuine six-digit OTP delivery state: ' +
        (job?.status || 'not queued') +
        '. OTP values withheld. Existing verified account uses a contact-verification challenge; no address or password was changed.',
    );
  } finally {
    await db.destroy();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
