// Isolated PostgreSQL + real encrypted filesystem tests. Scanner/parser transports are controlled fixtures.
const assert = require('node:assert/strict'),
  fs = require('node:fs/promises'),
  path = require('node:path');
const { randomUUID, randomBytes } = require('node:crypto'),
  { DataSource } = require('typeorm'),
  { ConfigService } = require('@nestjs/config'),
  sharp = require('sharp');
const {
    DocumentVaultService,
  } = require('../dist/modules/documents/document-vault.service'),
  { DocumentStorage } = require('../dist/modules/documents/document-storage'),
  {
    DocumentSecurityWorker,
  } = require('../dist/modules/documents/document-security-worker'),
  {
    PrivateFileSecurity,
  } = require('../dist/modules/documents/private-file-security');
const { User } = require('../dist/modules/users/entities/user.entity'),
  {
    VisaDocument,
  } = require('../dist/modules/documents/entities/document.entity'),
  {
    VisaApplication,
  } = require('../dist/modules/applications/entities/application.entity');
const {
  DocumentUsagePolicy,
  DocumentUsageEntitlement,
  DocumentUsageEvent,
} = require('../dist/modules/documents/usage.entity');
const suffix = randomBytes(6).toString('hex'),
  schema = 'vault_test_' + suffix,
  baseDir = path.resolve(process.cwd(), 'private-storage'),
  directory = path.resolve(baseDir, 'vault-test-' + suffix);
const savedFetch = global.fetch;
let checks = 0;
const ok = (v) => {
  assert.ok(v);
  checks++;
};
const rejects = async (fn) => {
  await assert.rejects(fn);
  checks++;
};
(async () => {
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost')
  )
    throw Error('Loopback development only');
  const options = {
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    logging: false,
  };
  const root = new DataSource(options);
  await root.initialize();
  let db;
  try {
    await root.query('CREATE SCHEMA ' + schema);
    db = new DataSource({
      ...options,
      schema,
      entities: [
        User,
        VisaDocument,
        VisaApplication,
        DocumentUsagePolicy,
        DocumentUsageEntitlement,
        DocumentUsageEvent,
      ],
      extra: { options: '-c search_path=' + schema + ',public' },
    });
    await db.initialize();
    for (const table of [
      'users',
      'documents',
      'student_profiles',
      'audit_logs',
      'document_usage_policies',
      'document_usage_entitlements',
      'document_usage_events',
      'document_extraction_jobs',
      'student_profile_preferences',
      'student_profile_finances',
      'student_profile_education',
    ])
      await db.query(
        'CREATE TABLE ' + table + ' (LIKE public.' + table + ' INCLUDING ALL)',
      );
    await db.query(
      await fs.readFile(
        path.join(__dirname, 'migrations/20261214-document-vault.sql'),
        'utf8',
      ),
    );
    await db.query(
      await fs.readFile(
        path.join(__dirname, 'migrations/20261214-document-vault-followup.sql'),
        'utf8',
      ),
    );
    await db.query(
      await fs.readFile(
        path.join(__dirname, 'migrations/20261214-document-legacy-keys.sql'),
        'utf8',
      ),
    );
    const values = {
      ...process.env,
      NODE_ENV: 'development',
      PRIVATE_DOCUMENT_ROOT: directory,
      DOCUMENT_STORAGE_PROVIDER: 'local',
      DOCUMENT_ENCRYPTION_KEYS: JSON.stringify({
        test: randomBytes(32).toString('base64'),
      }),
      DOCUMENT_ENCRYPTION_KEY_ID: 'test',
      DOCUMENT_ALLOW_UNSCANNED_DEVELOPMENT: 'true',
      DOCUMENT_WORKER_ENABLED: 'false',
      DOCUMENT_DELETION_GRACE_SECONDS: '0',
      DOCUMENT_SCAN_RETRIES: '3',
      CLAMAV_HOST: '',
    };
    const config = new ConfigService(values),
      storage = new DocumentStorage(config);
    await storage.onModuleInit();
    const security = new PrivateFileSecurity(config),
      vault = new DocumentVaultService(db, storage, security, config),
      worker = new DocumentSecurityWorker(vault, config);
    await worker.onModuleInit();
    global.fetch = async (url) => {
      assert.ok(String(url).endsWith('/api/v1/documents/inspect?mode=vault'));
      return new Response(JSON.stringify({ mime: 'image/png', pageCount: 1 }), {
        status: 200,
      });
    };
    const owner = randomUUID(),
      other = randomUUID(),
      quotaOwner = randomUUID(),
      staff = randomUUID();
    for (const [id, role] of [
      [owner, 'student'],
      [other, 'student'],
      [quotaOwner, 'student'],
      [staff, 'consultant'],
    ])
      await db.query(
        'INSERT INTO users(id,"firstName","lastName",email,role,"isActive")VALUES($1,$2,$3,$4,$5,true)',
        [id, 'Synthetic', 'Vault', id + '@example.test', role],
      );
    const png = async (color) => {
      const buffer = await sharp({
        create: { width: 24, height: 24, channels: 3, background: color },
      })
        .png()
        .toBuffer();
      return {
        buffer,
        size: buffer.length,
        originalname: 'synthetic.png',
        mimetype: 'image/png',
      };
    };
    const first = await png('#112233'),
      second = await png('#223344'),
      third = await png('#334455');
    let doc = await vault.upload(owner, first, {
      documentType: 'passport',
      uploadId: randomUUID(),
    });
    ok(doc.versions[0].state === 'QUARANTINED');
    ok(!doc.currentVersionId);
    await rejects(() => vault.download(owner, doc.id));
    await rejects(() => vault.detail(other, doc.id));
    await rejects(() =>
      vault.upload(staff, first, { documentType: 'passport' }),
    );
    const duplicate = await vault.upload(owner, first, {
      documentType: 'passport',
    });
    ok(duplicate.duplicate && duplicate.id === doc.id);
    const claimed = await worker.claim();
    ok(!!claimed);
    ok((await worker.claim()) === null);
    await db.query(
      "UPDATE document_security_jobs SET lease_until=now()-interval '1 second' WHERE id=$1",
      [claimed.id],
    );
    const recovered = await worker.claim();
    ok(recovered.claim_id !== claimed.claim_id && recovered.attempts === 2);
    await db.query(
      "UPDATE document_security_jobs SET status='pending',available_at=now(),lease_until=NULL WHERE id=$1",
      [claimed.id],
    );
    await worker.processOne();
    doc = await vault.detail(owner, doc.id);
    ok(doc.currentVersionId === doc.versions[0].id);
    ok(doc.versions[0].scan_result === 'development_unscanned');
    const released = await vault.download(owner, doc.id);
    ok(released.buffer.equals(first.buffer));
    const old = doc.currentVersionId;
    doc = await vault.upload(
      owner,
      second,
      { documentType: 'passport', expectedRevision: doc.fileRevision },
      doc.id,
    );
    ok(doc.currentVersionId === old);
    ok((await vault.download(owner, doc.id)).buffer.equals(first.buffer));
    const closedConfig = new ConfigService({
      ...values,
      DOCUMENT_ALLOW_UNSCANNED_DEVELOPMENT: 'false',
      DOCUMENT_SCAN_RETRIES: '1',
    });
    const closedVault = new DocumentVaultService(
      db,
      storage,
      new PrivateFileSecurity(closedConfig),
      closedConfig,
    );
    await new DocumentSecurityWorker(closedVault, closedConfig).processOne();
    doc = await vault.detail(owner, doc.id);
    ok(doc.versions[0].state === 'SCAN_FAILED');
    ok(doc.currentVersionId === old);
    await vault.retry(owner, doc.id, doc.versions[0].id);
    await worker.processOne();
    doc = await vault.detail(owner, doc.id);
    ok(doc.currentVersionId !== old);
    ok((await vault.download(owner, doc.id, old)).buffer.equals(first.buffer));
    ok((await vault.download(owner, doc.id)).buffer.equals(second.buffer));
    await rejects(() =>
      vault.upload(
        owner,
        third,
        { documentType: 'passport', expectedRevision: 0 },
        doc.id,
      ),
    );
    const quotaConfig = new ConfigService({
        ...values,
        DOCUMENT_MAX_BYTES: '1024',
        DOCUMENT_STUDENT_QUOTA_BYTES: '1024',
      }),
      quotaStorage = new DocumentStorage(quotaConfig);
    await quotaStorage.onModuleInit();
    const quotaVault = new DocumentVaultService(
      db,
      quotaStorage,
      security,
      quotaConfig,
    );
    const noisy = async () => {
      const b = await sharp(randomBytes(16 * 16 * 3), {
        raw: { width: 16, height: 16, channels: 3 },
      })
        .png({ compressionLevel: 0 })
        .toBuffer();
      return {
        buffer: b,
        size: b.length,
        originalname: 'noise.png',
        mimetype: 'image/png',
      };
    };
    const race = await Promise.allSettled([
      quotaVault.upload(quotaOwner, await noisy(), {
        documentType: 'transcript',
      }),
      quotaVault.upload(quotaOwner, await noisy(), {
        documentType: 'transcript',
      }),
    ]);
    ok(race.filter((r) => r.status === 'fulfilled').length === 1);
    ok(race.filter((r) => r.status === 'rejected').length === 1);
    await rejects(() =>
      vault.upload(other, third, {
        documentType: 'passport',
        associationKind: 'education',
        associationId: randomUUID(),
      }),
    );
    const [stored] = await db.query(
      'SELECT storage_key FROM document_file_versions WHERE id=$1',
      [doc.currentVersionId],
    );
    const encrypted = await storage.get(stored.storage_key);
    ok(!encrypted.includes(second.buffer));
    const corrupt = Buffer.from(encrypted);
    corrupt[corrupt.length - 1] ^= 1;
    await fs.writeFile(path.join(directory, stored.storage_key), corrupt);
    await rejects(() => vault.download(owner, doc.id));
    await fs.writeFile(path.join(directory, stored.storage_key), encrypted);
    const pref = await vault.checklistPreference(
      owner,
      'resume',
      'not_applicable',
    );
    ok(pref.officialRequirements === false);
    ok(pref.items.find((i) => i.type === 'resume').status === 'not_applicable');
    await vault.remove(owner, doc.id, doc.fileRevision);
    await rejects(() => vault.download(owner, doc.id, old));
    for (let i = 0; i < 8; i++) {
      if (!(await worker.processOne())) break;
    }
    const files = await db.query(
      'SELECT purged_at FROM document_file_versions WHERE document_id=$1',
      [doc.id],
    );
    ok(files.every((f) => f.purged_at));
    await db.query(
      'INSERT INTO documents(id,"userId","documentType",title,status)VALUES($1,$2,$3,$4,$5)',
      [randomUUID(), other, 'passport', 'Planning-only item', 'not_started'],
    );
    const list = await vault.list(other, { page: 1, limit: 20 });
    ok(list.total === 0);
    const before = await db.query('SELECT COUNT(*) AS count FROM documents');
    await rejects(async () =>
      quotaVault.upload(quotaOwner, await noisy(), {
        documentType: 'transcript',
      }),
    );
    const after = await db.query('SELECT COUNT(*) AS count FROM documents');
    ok(before[0].count === after[0].count);
    const orphan = randomUUID() + '.png';
    await storage.put(orphan, security.encrypt(first.buffer, orphan, owner));
    await fs.utimes(path.join(directory, orphan), new Date(0), new Date(0));
    await worker.reconcile();
    ok(!(await storage.exists(orphan)));
    const legacyId = randomUUID(),
      legacyKey = randomUUID() + '.png';
    await storage.put(
      legacyKey,
      security.encrypt(first.buffer, legacyKey, owner),
    );
    await db.query(
      'INSERT INTO documents(id,"userId","documentType",title,"s3Key","fileSize","mimeType","verificationReport")VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
      [
        legacyId,
        owner,
        'resume',
        'Synthetic legacy document',
        legacyKey,
        first.size,
        'image/png',
        JSON.stringify({
          scanStatus: 'development_unscanned',
          stage: 'uploaded',
        }),
      ],
    );
    const adopted = await vault.upload(
      owner,
      third,
      { documentType: 'resume', expectedRevision: 0 },
      legacyId,
    );
    ok(adopted.versions.length === 2);
    ok(
      (
        await vault.download(owner, legacyId, adopted.currentVersionId)
      ).buffer.equals(first.buffer),
    );
    const [legacyMetadata] = await db.query(
      'SELECT key_id FROM document_file_versions WHERE id=$1',
      [adopted.currentVersionId],
    );
    ok(legacyMetadata.key_id === 'test');
    const filesBefore = new Set(await storage.inventory());
    const [{ count: rowsBefore }] = await db.query(
      'SELECT COUNT(*) FROM documents',
    );
    await db.query(
      "ALTER TABLE document_file_versions ADD CONSTRAINT synthetic_rollback CHECK(original_name <> 'force-rollback.png')",
    );
    await rejects(() =>
      vault.upload(
        owner,
        { ...third, originalname: 'force-rollback.png' },
        { documentType: 'additional_support' },
      ),
    );
    const [{ count: rowsAfter }] = await db.query(
      'SELECT COUNT(*) FROM documents',
    );
    ok(rowsBefore === rowsAfter);
    const retainedOrphans = (await storage.inventory()).filter(
      (k) => !filesBefore.has(k),
    );
    ok(retainedOrphans.length === 1);
    for (const key of retainedOrphans)
      await fs.utimes(path.join(directory, key), new Date(0), new Date(0));
    await worker.reconcile();
    ok(!(await storage.exists(retainedOrphans[0])));
    const audits = await db.query('SELECT details FROM audit_logs');
    ok(audits.length > 0);
    ok(!JSON.stringify(audits).includes('synthetic.png'));
    await db.query(
      'EXPLAIN (ANALYZE,FORMAT JSON) SELECT id FROM documents WHERE "userId"=$1 AND "deletedAt" IS NULL ORDER BY "updatedAt" DESC,id DESC LIMIT 20',
      [owner],
    );
    checks++;
    console.log(
      checks +
        ' isolated PostgreSQL/encrypted-filesystem vault checks passed. Parser transport and explicit development scan bypass are fixtures, not live antivirus evidence.',
    );
  } finally {
    global.fetch = savedFetch;
    if (db) await db.destroy();
    if (!/^vault_test_[a-f0-9]{12}$/.test(schema)) throw Error('Unsafe schema');
    await root.query('DROP SCHEMA ' + schema + ' CASCADE');
    await root.destroy();
    if (
      !directory.startsWith(baseDir + path.sep) ||
      !/^vault-test-[a-f0-9]{12}$/.test(path.basename(directory))
    )
      throw Error('Unsafe cleanup directory');
    await fs.rm(directory, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
