// Explicit operator utility. Audit is default; never run encryption/rollback automatically.
const { DataSource } = require('typeorm');
const { ConfigService } = require('@nestjs/config');
const {
  PrivateFileSecurity,
} = require('../dist/modules/documents/private-file-security');
const {
  LegacyOcrMigration,
} = require('../dist/modules/documents/legacy-ocr-migration');
(async () => {
  if (!['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost'))
    throw Error('Reviewed local operator workflow only');
  const args = process.argv.slice(2),
    mode = args[0] || 'audit';
  if (!['audit', 'encrypt', 'restore'].includes(mode))
    throw Error('Use audit, encrypt or restore');
  if (mode !== 'audit' && !args.includes('--explicit-operator-approval'))
    throw Error(
      'Mutation requires explicit operator approval, reviewed backup and compatibility plan',
    );
  const db = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    logging: false,
  });
  await db.initialize();
  try {
    const migration = new LegacyOcrMigration(
      db,
      new PrivateFileSecurity(new ConfigService(process.env)),
    );
    console.log(
      JSON.stringify(
        mode === 'audit'
          ? await migration.audit()
          : mode === 'encrypt'
            ? await migration.encryptBatch(25)
            : await migration.restoreBatch(25),
      ),
    );
  } finally {
    await db.destroy();
  }
})().catch(() => {
  console.error(
    'Legacy OCR operator operation failed; inspect configuration and compatibility without logging sensitive reports.',
  );
  process.exitCode = 1;
});
