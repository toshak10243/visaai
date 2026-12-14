const { Client } = require('pg');
(async () => {
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost')
  )
    throw Error('Local development only');
  const email = process.env.DEMO_STUDENT_EMAIL;
  if (!email) throw Error('Set DEMO_STUDENT_EMAIL locally');
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await client.connect();
  try {
    const existing = await client.query(
      'SELECT role,"isActive" FROM users WHERE email=$1',
      [email],
    );
    if (existing.rowCount) {
      if (existing.rows[0].role !== 'student' || !existing.rows[0].isActive)
        throw Error('Selected account is not an active student');
      console.log(
        'Existing selected demo student reused. Password and records unchanged.',
      );
      return;
    }
    const password = process.env.DEMO_STUDENT_PASSWORD;
    if (!password)
      throw Error(
        'Set DEMO_STUDENT_PASSWORD only when creating a new local student',
      );
    const hash = await require('../dist/auth/passwords').hashPassword(password);
    await client.query(
      `INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified") VALUES(gen_random_uuid(),'Demo','Student',$1,$2,'student','local',false) ON CONFLICT(email) DO NOTHING`,
      [email, hash],
    );
    console.log('Local student created; real email verification is required.');
  } finally {
    await client.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
