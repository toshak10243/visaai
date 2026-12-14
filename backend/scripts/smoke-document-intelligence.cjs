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
const {
  DocumentIntelligenceService,
} = require('../dist/modules/documents/document-intelligence.service');
const {
  DocumentExtractionJob,
} = require('../dist/modules/documents/extraction-job.entity');
const {
  ExtractionQueueService,
} = require('../dist/modules/documents/extraction-queue.service');
let checks = 0;
const ok = (v) => {
  assert.ok(v, 'isolated OCR check ' + (checks + 1));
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
        DocumentExtractionJob,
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
      'student_profile_personal',
      'student_profile_language',
      'student_profile_experience',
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

    await db.query(
      await fs.readFile(
        path.join(__dirname, 'migrations/20261214-document-intelligence.sql'),
        'utf8',
      ),
    );
    const config = new ConfigService({
      ...process.env,
      PRIVATE_DOCUMENT_ROOT: directory,
      DOCUMENT_STORAGE_PROVIDER: 'local',
      DOCUMENT_ENCRYPTION_KEYS: JSON.stringify({
        test: randomBytes(32).toString('base64'),
      }),
      DOCUMENT_ENCRYPTION_KEY_ID: 'test',
      DOCUMENT_ALLOW_UNSCANNED_DEVELOPMENT: 'false',
      DOCUMENT_WORKER_ENABLED: 'false',
      DOCUMENT_DELETION_GRACE_SECONDS: '86400',
      CLAMAV_HOST: '127.0.0.1',
      CLAMAV_PORT: '3310',
    });
    const storage = new DocumentStorage(config);
    await storage.onModuleInit();
    const security = new PrivateFileSecurity(config),
      vault = new DocumentVaultService(db, storage, security, config),
      worker = new DocumentSecurityWorker(vault, config),
      intelligence = new DocumentIntelligenceService(db, vault);
    await worker.onModuleInit();
    const owner = randomUUID();
    await db.query(
      'INSERT INTO users(id,"firstName","lastName",email,role,"isActive","notificationPreferences")VALUES($1,\'Synthetic\',\'Worker\',$2,\'student\',true,$3)',
      [
        owner,
        owner + '@example.test',
        JSON.stringify({ email: false, inApp: false }),
      ],
    );
    const buffer = await sharp({
      create: { width: 300, height: 300, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
    const doc = await vault.upload(
      owner,
      {
        buffer,
        size: buffer.length,
        originalname: 'SPECIMEN-worker.png',
        mimetype: 'image/png',
      },
      { documentType: 'passport' },
    );
    await rejects(() => intelligence.enqueue(owner, doc.id));
    await worker.processOne();
    ok(
      (await vault.detail(owner, doc.id)).currentVersionId ===
        doc.versions[0].id,
    );
    const first = await intelligence.enqueue(owner, doc.id),
      duplicate = await intelligence.enqueue(owner, doc.id);
    ok(first.id === duplicate.id);
    const queue = new ExtractionQueueService(
      db.getRepository(DocumentExtractionJob),
      intelligence,
    );
    await queue.process();
    let results = await intelligence.history(
      { id: owner, role: 'student' },
      doc.id,
    );
    ok(results.length === 1);
    // Abort an actual private stream after it starts, then prove the single worker is reusable.
    const cancelController = new AbortController(),
      form = new FormData();
    form.append(
      'file',
      new Blob([buffer], { type: 'image/png' }),
      'SPECIMEN-cancel.png',
    );
    form.append('selected_type', 'passport');
    const response = await fetch(
      (process.env.OCR_SERVICE_URL || 'http://127.0.0.1:8000') +
        '/api/v1/documents/analyze',
      {
        method: 'POST',
        headers: { 'X-Service-Key': process.env.OCR_SERVICE_KEY },
        body: form,
        signal: cancelController.signal,
      },
    );
    ok(response.status === 200);
    const reader = response.body.getReader();
    await reader.read();
    cancelController.abort();
    await reader.cancel().catch(() => {});
    await new Promise((r) => setTimeout(r, 1200));
    const second = await intelligence.enqueue(owner, doc.id, true),
      oldToken = randomUUID(),
      newToken = randomUUID();
    await db.query(
      'UPDATE document_extraction_jobs SET status=\'processing\',"claimToken"=$2,"lockedAt"=now(),attempts=1 WHERE id=$1',
      [second.id, newToken],
    );
    const [job] = await db.query(
      'SELECT * FROM document_extraction_jobs WHERE id=$1',
      [second.id],
    );
    await rejects(() => intelligence.run({ ...job, claimToken: oldToken }));
    ok(
      (await intelligence.history({ id: owner, role: 'student' }, doc.id))
        .length === 1,
    );
    await db.query(
      'UPDATE document_extraction_jobs SET "lockedAt"=now()-interval \'5 minutes\' WHERE id=$1',
      [second.id],
    );
    await queue.process();
    results = await intelligence.history(
      { id: owner, role: 'student' },
      doc.id,
    );
    ok(results.length === 2);
    const [recovered] = await db.query(
      'SELECT status,attempts FROM document_extraction_jobs WHERE id=$1',
      [second.id],
    );
    ok(recovered.status === 'succeeded' && recovered.attempts === 2);
    const old = await intelligence.result(
      { id: owner, role: 'student' },
      doc.id,
      results[1].id,
    );
    ok(old.currentVersion === false);
    await rejects(() =>
      intelligence.review(
        { id: owner, role: 'student' },
        doc.id,
        results[1].id,
        { revision: 0, action: 'DRAFT', corrections: {} },
      ),
    );
    const beforeReplacement = await vault.detail(owner, doc.id);
    const replacementBytes = await sharp({
      create: { width: 300, height: 300, channels: 3, background: '#eeeeee' },
    })
      .png()
      .toBuffer();
    const replaced = await vault.upload(
      owner,
      {
        buffer: replacementBytes,
        size: replacementBytes.length,
        originalname: 'SPECIMEN-replacement.png',
        mimetype: 'image/png',
      },
      {
        documentType: 'passport',
        expectedRevision: beforeReplacement.fileRevision,
      },
      doc.id,
    );
    await worker.processOne();
    ok(
      (await vault.detail(owner, doc.id)).currentVersionId ===
        replaced.pendingVersionId,
    );
    ok(
      (await vault.download(owner, doc.id, doc.versions[0].id)).buffer.equals(
        buffer,
      ),
    );
    await intelligence.enqueue(owner, doc.id);
    await queue.process();
    results = await intelligence.history(
      { id: owner, role: 'student' },
      doc.id,
    );
    ok(results.length === 3);
    const cancelled = await intelligence.enqueue(owner, doc.id, true);
    await intelligence.cancel(owner, doc.id, cancelled.id);
    const [cancelledRow] = await db.query(
      'SELECT status,"claimToken" FROM document_extraction_jobs WHERE id=$1',
      [cancelled.id],
    );
    ok(cancelledRow.status === 'cancelled' && !cancelledRow.claimToken);
    const pending = await intelligence.enqueue(owner, doc.id, true),
      claim = randomUUID();
    await db.query(
      'UPDATE document_extraction_jobs SET status=\'processing\',"claimToken"=$2,"lockedAt"=now(),attempts=1 WHERE id=$1',
      [pending.id, claim],
    );
    const [pendingJob] = await db.query(
      'SELECT * FROM document_extraction_jobs WHERE id=$1',
      [pending.id],
    );
    await rejects(() =>
      intelligence.run({ ...pendingJob, versionId: doc.versions[0].id }),
    );
    const run = intelligence.run(pendingJob);
    await new Promise((r) => setTimeout(r, 50));
    const detail = await vault.detail(owner, doc.id);
    await vault.remove(owner, doc.id, detail.fileRevision);
    await rejects(() => run);
    await rejects(() =>
      intelligence.result(
        { id: owner, role: 'student' },
        doc.id,
        results[0].id,
      ),
    );
    const [{ count }] = await db.query(
      'SELECT count(*)::int AS count FROM document_extraction_results WHERE document_id=$1',
      [doc.id],
    );
    ok(count === 3);
    console.log(
      checks +
        ' isolated real PostgreSQL/ClamAV/OCR lease, cancellation, deletion and history checks passed.',
    );
  } finally {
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
  console.error(String(e.stack).split('\n').slice(1, 5).join('\n'));
  process.exitCode = 1;
});
