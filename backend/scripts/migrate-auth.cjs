const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
(async () => {
  if (
    !['localhost', '127.0.0.1', '::1'].includes(
      process.env.DB_HOST || 'localhost',
    )
  )
    throw Error('Local migration requires loopback database');
  const c = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await c.connect();
  try {
    await c.query('BEGIN');
    await c.query(
      'CREATE TABLE IF NOT EXISTS auth_schema_migrations(name text PRIMARY KEY, applied_at timestamptz DEFAULT now())',
    );
    for (const name of [
      '20261214-auth-security',
      '20261214-auth-followup',
      '20261214-student-portfolio',
      '20261214-profile-precision',
      '20261214-document-vault',
      '20261214-document-vault-followup',
      '20261214-document-legacy-keys',
      '20261214-document-intelligence',
      '20261215-ocr-hardening',
      '20261215-ocr-hardening-indexes',
      '20261215-ocr-live',
      '20261215-ocr-language',
      '20261215-ocr-provider-reconciliation',
      '20261215-ocr-approval-scope',
    ]) {
      const exists = await c.query(
        'SELECT 1 FROM auth_schema_migrations WHERE name=$1',
        [name],
      );
      if (!exists.rowCount) {
        await c.query(
          fs.readFileSync(
            path.join(__dirname, 'migrations', name + '.sql'),
            'utf8',
          ),
        );
        await c.query('INSERT INTO auth_schema_migrations(name) VALUES($1)', [
          name,
        ]);
      }
    }
    await c.query('COMMIT');
    console.log(
      'Authentication and profile schema are ready (no user records deleted).',
    );
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    await c.end();
  }
})().catch(() => {
  console.error(
    'Authentication migration failed. Check database configuration; details withheld.',
  );
  process.exitCode = 1;
});
