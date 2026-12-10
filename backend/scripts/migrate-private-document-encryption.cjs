// Local development only; default is dry run. No plaintext backup or key material is printed.
const { Client } = require('pg'),
  { readFile, writeFile, rename, unlink, lstat } = require('fs/promises'),
  { resolve } = require('path'),
  { randomUUID } = require('crypto'),
  { ConfigService } = require('@nestjs/config');
async function main() {
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost')
  )
    throw Error('Local migration only');
  const apply = process.argv.includes('--apply'),
    root = resolve(
      process.env.PRIVATE_DOCUMENT_ROOT || 'private-storage/documents',
    );
  const {
    PrivateFileSecurity,
  } = require('../dist/modules/documents/private-file-security');
  const security = new PrivateFileSecurity(new ConfigService(process.env));
  const db = new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await db.connect();
  let pending = 0,
    migrated = 0,
    encrypted = 0;
  try {
    const rows = (
      await db.query(
        'SELECT id,"userId","s3Key" FROM documents WHERE "deletedAt" IS NULL AND "s3Key" IS NOT NULL',
      )
    ).rows;
    for (const row of rows) {
      if (!/^[a-f0-9-]{36}\.(pdf|png|jpg)$/.test(row.s3Key)) continue;
      const file = resolve(root, row.s3Key);
      const stat = await lstat(file);
      if (!stat.isFile() || stat.isSymbolicLink())
        throw Error('Non-regular document requires operator review');
      const data = await readFile(file);
      if (data.subarray(0, 8).toString() === 'ABRDOC01') {
        security.decrypt(data, row.s3Key, row.userId);
        encrypted++;
        continue;
      }
      pending++;
      if (!apply) continue;
      const sealed = security.encrypt(data, row.s3Key, row.userId);
      if (!security.decrypt(sealed, row.s3Key, row.userId).equals(data))
        throw Error('Round-trip validation failed');
      const temp = file + '.' + randomUUID() + '.tmp';
      try {
        await writeFile(temp, sealed, { flag: 'wx', mode: 0o600 });
        await rename(temp, file);
        migrated++;
      } finally {
        await unlink(temp).catch(() => {});
      }
    }
    console.log(
      JSON.stringify({
        mode: apply ? 'apply' : 'dry-run',
        pending,
        migrated,
        encrypted,
      }),
    );
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error(
    'Private document migration failed; inspect configuration and file availability. No keys or document content were logged.',
  );
  process.exitCode = 1;
});
