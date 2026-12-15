// Private local DB/vault snapshot and actual isolated restore. Never starts app workers on restored data.
const fs = require('node:fs/promises'),
  path = require('node:path'),
  crypto = require('node:crypto'),
  { execFileSync } = require('node:child_process'),
  { Client } = require('pg'),
  { ConfigService } = require('@nestjs/config');
const {
  PrivateFileSecurity,
} = require('../dist/modules/documents/private-file-security');
const root = path.resolve(__dirname, '../..');
let recoveryStage = 'initial';
const hash = (x) => crypto.createHash('sha256').update(x).digest('hex');
async function main() {
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost') ||
    !process.argv.includes('--authorized')
  )
    throw Error('Authorized development loopback recovery only');
  const started = performance.now(),
    id = crypto.randomUUID(),
    base = path.join(root, '.local-tools/ocr-recovery'),
    work = path.join(base, id),
    bin = process.env.PG_BIN || 'C:\\Program Files\\PostgreSQL\\18\\bin';
  await fs.mkdir(work, { recursive: true, mode: 0o700 });
  if (process.platform === 'win32')
    execFileSync(
      'icacls.exe',
      [
        base,
        '/inheritance:r',
        '/grant:r',
        `${process.env.USERDOMAIN}\\${process.env.USERNAME}:(OI)(CI)F`,
      ],
      { stdio: 'ignore', windowsHide: true },
    );
  const settings = {
      ...process.env,
      ALLOW_LEGACY_PLAINTEXT_DOCUMENTS: 'false',
    },
    security = new PrivateFileSecurity(new ConfigService(settings));
  const connection = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  };
  const source = new Client(connection);
  await source.connect();
  let restore,
    created = false;
  const target = 'abrocr_restore_' + crypto.randomBytes(10).toString('hex');
  const environment = {
    ...process.env,
    PGHOST: connection.host,
    PGPORT: String(connection.port),
    PGUSER: connection.user,
    PGPASSWORD: connection.password,
    PGCONNECT_TIMEOUT: '5',
  };
  try {
    const role = await source.query(
      'SELECT rolcreatedb,rolsuper FROM pg_roles WHERE rolname=current_user',
    );
    if (!role.rows[0]?.rolcreatedb && !role.rows[0]?.rolsuper)
      throw Error('Createdb privilege required for isolated recovery');
    const size = await source.query(
      'SELECT pg_database_size(current_database())::text AS bytes',
    );
    if (Number(size.rows[0].bytes) > 256 * 1024 * 1024)
      throw Error(
        'Local recovery database bound exceeded; use approved staging',
      );
    await source.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    await source.query("SET LOCAL statement_timeout='20s'");
    await source.query("SET LOCAL idle_in_transaction_session_timeout='180s'");
    const snapshot = (await source.query('SELECT pg_export_snapshot() AS id'))
      .rows[0].id;
    const tables = (
      await source.query(
        "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename",
      )
    ).rows.map((x) => x.tablename);
    const counts = {};
    for (const table of tables) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(table))
        throw Error('Unsupported identifier');
      counts[table] = Number(
        (
          await source.query(
            `SELECT count(*)::text AS n FROM public."${table}"`,
          )
        ).rows[0].n,
      );
    }
    recoveryStage = 'file-snapshot';
    const versions = (
      await source.query(
        'SELECT storage_key,storage_provider,owner_id,sha256 FROM document_file_versions WHERE purged_at IS NULL ORDER BY storage_key LIMIT 1001',
      )
    ).rows;
    if (
      versions.length > 1000 ||
      versions.some((v) => v.storage_provider !== 'local')
    )
      throw Error('Local file-provider/count bound exceeded');
    const files = new Map(versions.map((v) => [v.storage_key, v]));
    const legacy = (
      await source.query(
        'SELECT "s3Key" AS storage_key,"userId" AS owner_id FROM documents WHERE "s3Key" IS NOT NULL AND "s3Key" NOT IN(SELECT storage_key FROM document_file_versions)',
      )
    ).rows;
    for (const item of legacy) files.set(item.storage_key, item);
    const storage = path.resolve(
      root,
      'backend',
      process.env.PRIVATE_DOCUMENT_ROOT || 'private-storage/documents',
    );
    const fileManifest = [];
    let total = 0;
    for (const [key, row] of files) {
      if (!/^[a-f0-9-]{36}\.(pdf|png|jpg|docx)$/.test(key))
        throw Error(
          'Legacy key requires explicit reconciliation before full backup',
        );
      const filename = path.join(storage, key),
        stat = await fs.lstat(filename);
      if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 26215424)
        throw Error('Unsafe file snapshot');
      total += stat.size;
      if (total > 512 * 1024 * 1024)
        throw Error('Local backup byte bound exceeded');
      const bytes = await fs.readFile(filename),
        clear = security.decrypt(bytes, key, row.owner_id);
      if (row.sha256 && hash(clear) !== row.sha256)
        throw Error('Stored document hash mismatch');
      await fs.writeFile(path.join(work, key + '.enc'), bytes, {
        flag: 'wx',
        mode: 0o600,
      });
      fileManifest.push({
        key,
        owner: row.owner_id,
        sha256: hash(clear),
        encryptedSha256: hash(bytes),
      });
    }
    recoveryStage = 'database-backup';
    const dump = execFileSync(
      path.join(bin, 'pg_dump.exe'),
      [
        '--format=custom',
        '--no-owner',
        '--no-acl',
        '--snapshot=' + snapshot,
        '--dbname=' + connection.database,
      ],
      {
        env: environment,
        maxBuffer: 64 * 1024 * 1024,
        timeout: 90000,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    await fs.writeFile(
      path.join(work, 'database.dump.enc'),
      security.encrypt(dump, 'recovery:' + id, 'local-operator'),
      { flag: 'wx', mode: 0o600 },
    );
    await fs.writeFile(
      path.join(work, 'manifest.enc'),
      security.encrypt(
        Buffer.from(
          JSON.stringify({
            counts,
            files: fileManifest,
            dumpSha256: hash(dump),
          }),
        ),
        'recovery-manifest:' + id,
        'local-operator',
      ),
      { flag: 'wx', mode: 0o600 },
    );
    const backedAt = performance.now();
    await source.query('COMMIT');
    if (
      !/^abrocr_restore_[a-f0-9]{20}$/.test(target) ||
      target === connection.database
    )
      throw Error('Unsafe restore target');
    recoveryStage = 'isolated-database-create';
    await source.query(`CREATE DATABASE "${target}" TEMPLATE template0`);
    created = true;
    await source.query(`REVOKE CONNECT ON DATABASE "${target}" FROM PUBLIC`);
    const recovered = security.decrypt(
      await fs.readFile(path.join(work, 'database.dump.enc')),
      'recovery:' + id,
      'local-operator',
    );
    if (hash(recovered) !== hash(dump))
      throw Error('Backup roundtrip mismatch');
    recoveryStage = 'isolated-restore';
    execFileSync(
      path.join(bin, 'pg_restore.exe'),
      ['--no-owner', '--no-acl', '--exit-on-error', '--dbname=' + target],
      {
        env: environment,
        input: recovered,
        maxBuffer: 1024 * 1024,
        timeout: 90000,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    );
    restore = new Client({ ...connection, database: target });
    await restore.connect();
    await restore.query('BEGIN READ ONLY');
    await restore.query("SET LOCAL statement_timeout='10s'");
    recoveryStage = 'integrity-verification';
    for (const table of tables)
      if (
        Number(
          (
            await restore.query(
              `SELECT count(*)::text AS n FROM public."${table}"`,
            )
          ).rows[0].n,
        ) !== counts[table]
      )
        throw Error('Restored table count mismatch');
    for (const item of fileManifest) {
      const bytes = await fs.readFile(path.join(work, item.key + '.enc'));
      if (
        hash(bytes) !== item.encryptedSha256 ||
        hash(security.decrypt(bytes, item.key, item.owner)) !== item.sha256
      )
        throw Error('Restored file integrity failed');
    }
    const results = (
      await restore.query(
        'SELECT id,payload,owner_id FROM document_extraction_results ORDER BY id LIMIT 100',
      )
    ).rows;
    for (const row of results)
      JSON.parse(
        security
          .decrypt(row.payload, 'ocr:' + row.id, row.owner_id)
          .toString('utf8'),
      );
    const reviews = (
      await restore.query(
        'SELECT v.id,v.payload,r.owner_id FROM document_extraction_reviews v JOIN document_extraction_results r ON r.id=v.result_id ORDER BY v.id LIMIT 100',
      )
    ).rows;
    for (const row of reviews)
      JSON.parse(
        security
          .decrypt(row.payload, 'ocr-review:' + row.id, row.owner_id)
          .toString('utf8'),
      );
    const suggestions = (
      await restore.query(
        'SELECT id,payload,owner_id FROM document_extraction_ai_suggestions ORDER BY id LIMIT 100',
      )
    ).rows;
    for (const row of suggestions)
      JSON.parse(
        security
          .decrypt(row.payload, 'ocr-ai:' + row.id, row.owner_id)
          .toString('utf8'),
      );
    const sourceLedger = (
      await source.query(
        "SELECT * FROM ocr_ai_usage WHERE approval_reference='owner-20261215-ocr-synthetic-025' ORDER BY id",
      )
    ).rows;
    const restoredLedger = (
      await restore.query(
        "SELECT * FROM ocr_ai_usage WHERE approval_reference='owner-20261215-ocr-synthetic-025' ORDER BY id",
      )
    ).rows;
    if (
      hash(JSON.stringify(sourceLedger)) !==
      hash(JSON.stringify(restoredLedger))
    )
      throw Error('AI ledger restore mismatch');
    const missingKeys = new PrivateFileSecurity(
      new ConfigService({ ...settings, DOCUMENT_ENCRYPTION_KEYS: '{}' }),
    );
    let denied = false;
    try {
      missingKeys.decrypt(
        await fs.readFile(path.join(work, 'database.dump.enc')),
        'recovery:' + id,
        'local-operator',
      );
    } catch {
      denied = true;
    }
    if (!denied) throw Error('Missing-key recovery must fail');
    const old = crypto.randomBytes(32).toString('base64'),
      next = crypto.randomBytes(32).toString('base64'),
      keys = JSON.stringify({ old, next });
    const prior = new PrivateFileSecurity(
        new ConfigService({
          DOCUMENT_ENCRYPTION_KEYS: keys,
          DOCUMENT_ENCRYPTION_KEY_ID: 'old',
        }),
      ),
      later = new PrivateFileSecurity(
        new ConfigService({
          DOCUMENT_ENCRYPTION_KEYS: keys,
          DOCUMENT_ENCRYPTION_KEY_ID: 'next',
        }),
      );
    if (
      later
        .decrypt(
          prior.encrypt(Buffer.from('SPECIMEN'), 'fixture', 'fixture'),
          'fixture',
          'fixture',
        )
        .toString() !== 'SPECIMEN'
    )
      throw Error('Isolated key transition failed');
    const report = {
      date: new Date().toISOString(),
      scope:
        'Actual local logical database snapshot, encrypted vault backup and isolated restore; no app workers/network integrations started on restored data',
      status: 'passed',
      backupMs: Math.round(backedAt - started),
      restoreAndVerificationMs: Math.round(performance.now() - backedAt),
      publicTableCountsMatched: true,
      allReferencedLocalFileHashesMatched: true,
      encryptedResultsReviewsSuggestionsDecrypted: true,
      approvalLedgerMatched: true,
      missingKeysDenied: true,
      isolatedOldKeyCompatibility: true,
      liveDatabaseOverwritten: false,
      externalRequests: 0,
      limitations: [
        'Logical local snapshot only; no off-host disaster, PITR/WAL, cloud object recovery or production RTO/SLA claim.',
        'Actual private row counts, file identities and plaintext values are never exported. Encrypted backups require separately secured existing keys.',
        'Per-payload decrypt verification bounded to 100 results, reviews and suggestions each; table counts cover all public tables.',
      ],
    };
    await fs.writeFile(
      path.join(root, 'docs/testing/results/phase43-recovery.json'),
      JSON.stringify(report, null, 2),
    );
    console.log(JSON.stringify(report));
  } finally {
    if (restore) {
      await restore.query('ROLLBACK').catch(() => {});
      await restore.end();
    }
    await source.query('ROLLBACK').catch(() => {});
    if (
      created &&
      /^abrocr_restore_[a-f0-9]{20}$/.test(target) &&
      target !== connection.database
    )
      await source.query(`DROP DATABASE "${target}" WITH (FORCE)`);
    await source.end();
  }
}
main().catch((error) => {
  console.error(
    'Private local recovery incomplete; no data, credentials or raw PostgreSQL errors emitted. Failure type: ' +
      error.constructor.name +
      '; stage=' +
      recoveryStage +
      '; code=' +
      String(error.code || 'none').replace(/[^A-Z0-9_]/g, ''),
  );
  process.exitCode = 1;
});
