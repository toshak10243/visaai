// Live scanner verification: isolated synthetic identities/storage; no real student documents.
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

    // Real ClamD + real private Python structural inspection. No provider mocks/bypass.
    const values = {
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
      DOCUMENT_SCAN_RETRIES: '3',
      CLAMAV_HOST: '127.0.0.1',
      CLAMAV_PORT: '3310',
      DOCUMENT_SCAN_TIMEOUT_MS: '15000',
    };
    const config = new ConfigService(values),
      storage = new DocumentStorage(config);
    await storage.onModuleInit();
    const security = new PrivateFileSecurity(config),
      vault = new DocumentVaultService(db, storage, security, config),
      worker = new DocumentSecurityWorker(vault, config);
    await worker.onModuleInit();
    const owner = randomUUID(),
      other = randomUUID();
    for (const id of [owner, other])
      await db.query(
        'INSERT INTO users(id,"firstName","lastName",email,role,"isActive")VALUES($1,$2,$3,$4,$5,true)',
        [id, 'Synthetic', 'Scanner', id + '@example.test', 'student'],
      );
    // Minimal valid, inert PDF with no JavaScript/actions/embedded files.
    function pdf(label) {
      const objects = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      ];
      const stream = 'BT /F1 12 Tf 20 100 Td (' + label + ') Tj ET';
      objects.push(
        '<< /Length ' +
          Buffer.byteLength(stream) +
          ' >>\nstream\n' +
          stream +
          '\nendstream',
      );
      let text = '%PDF-1.4\n',
        offsets = [0];
      for (let i = 0; i < objects.length; i++) {
        offsets.push(Buffer.byteLength(text));
        text += i + 1 + ' 0 obj\n' + objects[i] + '\nendobj\n';
      }
      const xref = Buffer.byteLength(text);
      text +=
        'xref\n0 6\n0000000000 65535 f \n' +
        offsets
          .slice(1)
          .map((x) => String(x).padStart(10, '0') + ' 00000 n \n')
          .join('') +
        'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' +
        xref +
        '\n%%EOF\n';
      return Buffer.from(text);
    }
    const safe = pdf('AbroadOS synthetic scanner acceptance');
    const file = (buffer, name = 'synthetic.pdf') => ({
      buffer,
      size: buffer.length,
      originalname: name,
      mimetype: 'application/pdf',
    });
    ok((await security.scan(safe)) === 'clean');
    // Standard harmless EICAR fixture is generated only in memory, never stored or committed as a binary.
    const eicar = Buffer.from(
      'WDVPIVAlQEFQWzRcUFpYNTQoUF4pN0NDKTd9JEVJQ0FSLVNUQU5EQVJELUFOVElWSVJVUy1URVNULUZJTEUhJEgrSCo=',
      'base64',
    );
    await assert.rejects(
      () => security.scan(eicar),
      (e) => e.getStatus?.() === 400,
    );
    checks++;
    const doc = await vault.upload(owner, file(safe), {
        documentType: 'passport',
      }),
      version = doc.versions[0].id;
    ok(doc.versions[0].state === 'QUARANTINED');
    await rejects(() => vault.download(owner, doc.id, version));
    const running = worker.processOne();
    let observedScanning = false;
    for (let i = 0; i < 50; i++) {
      const [v] = await db.query(
        'SELECT state FROM document_file_versions WHERE id=$1',
        [version],
      );
      if (v.state === 'SCANNING') {
        observedScanning = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 10));
    }
    await running;
    ok(observedScanning);
    let detail = await vault.detail(owner, doc.id);
    ok(
      detail.currentVersionId === version &&
        detail.versions[0].state === 'READY' &&
        detail.versions[0].scan_result === 'clean',
    );
    ok((await vault.download(owner, doc.id, version)).buffer.equals(safe));
    await rejects(() => vault.download(other, doc.id, version));
    // Synthetic pre-existing consultant acceptance fixture, not a real consultant decision.
    const acceptedReport = {
      ...(await db.getRepository(VisaDocument).findOneByOrFail({ id: doc.id }))
        .verificationReport,
      stage: 'accepted',
      consultantReview: {
        decision: 'accepted',
        reviewedAt: new Date().toISOString(),
        reviewerId: randomUUID(),
      },
      requiresHumanReview: false,
    };
    await db.query(
      `UPDATE documents SET status='passed',"verifiedAt"=now(),"verificationReport"=$2 WHERE id=$1`,
      [doc.id, acceptedReport],
    );
    await db.query(
      "UPDATE document_file_versions SET review_status='HUMAN_REVIEWED' WHERE id=$1",
      [version],
    );
    // A real closed local port exercises transport failure without stopping the shared scanner.
    const net = require('node:net'),
      probe = net.createServer();
    await new Promise((r) => probe.listen(0, '127.0.0.1', r));
    const closedPort = probe.address().port;
    await new Promise((r) => probe.close(r));
    const offlineConfig = new ConfigService({
        ...values,
        CLAMAV_PORT: String(closedPort),
      }),
      offlineSecurity = new PrivateFileSecurity(offlineConfig),
      offlineVault = new DocumentVaultService(
        db,
        storage,
        offlineSecurity,
        offlineConfig,
      ),
      offlineWorker = new DocumentSecurityWorker(offlineVault, offlineConfig);
    await offlineWorker.onModuleInit();
    const replacement = await vault.upload(
        owner,
        file(pdf('Synthetic replacement')),
        { documentType: 'passport', expectedRevision: detail.fileRevision },
        doc.id,
      ),
      pending = replacement.pendingVersionId;
    ok(!!pending && replacement.currentVersionId === version);
    for (let attempt = 1; attempt <= 3; attempt++) {
      await offlineWorker.processOne();
      const [job] = await db.query(
        "SELECT * FROM document_security_jobs WHERE version_id=$1 AND kind='scan' ORDER BY created_at DESC LIMIT 1",
        [pending],
      );
      const [v] = await db.query(
        'SELECT state FROM document_file_versions WHERE id=$1',
        [pending],
      );
      ok(
        job.attempts === attempt &&
          job.status === (attempt === 3 ? 'failed' : 'pending'),
      );
      ok(v.state === (attempt === 3 ? 'SCAN_FAILED' : 'QUARANTINED'));
      if (attempt < 3) {
        ok(new Date(job.available_at) > new Date());
        await db.query(
          'UPDATE document_security_jobs SET available_at=now() WHERE id=$1',
          [job.id],
        );
      }
      await rejects(() => vault.download(owner, doc.id, pending));
      ok((await vault.download(owner, doc.id, version)).buffer.equals(safe));
      const [preserved] = await db.query(
        'SELECT status,"verificationReport" FROM documents WHERE id=$1',
        [doc.id],
      );
      ok(
        preserved.status === 'passed' &&
          preserved.verificationReport.stage === 'accepted',
      );
    }
    await vault.retry(owner, doc.id, pending);
    checks++;
    await worker.processOne();
    detail = await vault.detail(owner, doc.id);
    ok(
      detail.currentVersionId === pending &&
        detail.versions.find((v) => v.id === pending).scan_result === 'clean',
    );
    ok((await vault.download(owner, doc.id, version)).buffer.equals(safe));
    const [snapshot] = await db.query(
      'SELECT review_snapshot FROM document_file_versions WHERE id=$1',
      [version],
    );
    ok(snapshot.review_snapshot.stage === 'accepted');
    // Invalid PDF passes superficial type checks but is rejected by real structural parsing after a real clean AV scan.
    const bad = Buffer.from('%PDF-1.4\nnot a valid PDF structure\n%%EOF\n');
    const malformed = await vault.upload(
      owner,
      file(bad, 'invalid-structure.pdf'),
      { documentType: 'passport', expectedRevision: detail.fileRevision },
      doc.id,
    );
    await worker.processOne();
    detail = await vault.detail(owner, doc.id);
    ok(detail.currentVersionId === pending);
    ok(
      detail.versions.find((v) => v.id === malformed.pendingVersionId).state ===
        'REJECTED',
    );
    await rejects(() =>
      vault.download(owner, doc.id, malformed.pendingVersionId),
    );
    ok(
      (await vault.download(owner, doc.id, pending)).buffer.equals(
        pdf('Synthetic replacement'),
      ),
    );
    const report = {
      timestamp: new Date().toISOString(),
      checks,
      scope:
        'Isolated PostgreSQL/encrypted storage, actual loopback ClamD and private Python parser; no mocks or bypass',
      cleanPdf: 'QUARANTINED -> SCANNING -> READY',
      eicar: 'Direct adapter rejected standard harmless fixture with HTTP 400',
      unavailable:
        'Three attempts, bounded backoff, inaccessible pending version; previous clean version preserved',
      recovery: 'Explicit authorized retry released after real clean scan',
      invalidReplacement:
        'Real structural rejection preserved previous version',
      browser: 'Deferred',
      productionReady: false,
    };
    await fs.mkdir(path.resolve('../docs/testing/results'), {
      recursive: true,
    });
    await fs.writeFile(
      path.resolve('../docs/testing/results/phase43-live-clamav.json'),
      JSON.stringify(report, null, 2),
    );
    console.log(
      checks +
        ' live ClamAV/PostgreSQL/filesystem/parser checks passed; safe synthetic fixtures only.',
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
  process.exitCode = 1;
});
