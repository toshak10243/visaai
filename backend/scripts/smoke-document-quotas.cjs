// Isolated schema and synthetic policy values only. Does not publish a real commercial policy.
const assert = require('node:assert/strict'),
  { randomUUID } = require('crypto'),
  { Client } = require('pg'),
  { DataSource } = require('typeorm'),
  path = require('path');
async function main() {
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost')
  )
    throw Error('Local development only');
  const schema = 'abroados_usage_' + randomUUID().replaceAll('-', '');
  if (!/^abroados_usage_[a-f0-9]{32}$/.test(schema))
    throw Error('Unsafe namespace');
  const conn = {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  };
  const admin = new Client(conn);
  await admin.connect();
  let ds,
    checks = 0;
  const ok = (c) => {
    assert.ok(c, 'Check ' + (checks + 1));
    checks++;
  };
  try {
    await admin.query('CREATE SCHEMA "' + schema + '"');
    ds = new DataSource({
      type: 'postgres',
      host: conn.host,
      port: conn.port,
      username: conn.user,
      password: conn.password,
      database: conn.database,
      schema,
      extra: { options: '-c search_path=' + schema + ',public' },
      entities: [path.resolve('dist/modules/**/*.entity.js')],
      synchronize: true,
      logging: false,
    });
    await ds.initialize();
    const { User } = require('../dist/modules/users/entities/user.entity'),
      {
        DocumentUsagePolicy,
        DocumentUsageEntitlement,
        DocumentUsageEvent,
      } = require('../dist/modules/documents/usage.entity'),
      {
        reserveUsage,
        releaseUsage,
        usageContext,
      } = require('../dist/modules/documents/usage-policy');
    const users = ds.getRepository(User),
      policies = ds.getRepository(DocumentUsagePolicy),
      ledger = ds.getRepository(DocumentUsageEvent),
      entitlements = ds.getRepository(DocumentUsageEntitlement);
    const user = await users.save({
      firstName: 'Synthetic',
      lastName: 'Usage',
      email: randomUUID() + '@example.test',
      isActive: true,
      isEmailVerified: true,
      provider: 'local',
      role: 'student',
      plan: 'starter',
      planStartedAt: new Date(),
      planExpiresAt: new Date(Date.now() + 86400000),
    });
    process.env.USAGE_ENFORCEMENT_ENABLED = 'true';
    await assert.rejects(
      () => ds.transaction((m) => usageContext(m, user.id)),
      /company approval/,
    );
    checks++;
    await policies.save({
      version: 'synthetic-one',
      plan: 'starter',
      approvedBy: user.id,
      policyUrl: 'https://example.test/terms',
      limits: {
        documents: 1,
        ocrAttempts: 3,
        ocrPages: 5,
        correctionRounds: 1,
      },
    });
    const results = await Promise.allSettled([
      ds.transaction((m) =>
        reserveUsage(m, user.id, 'documents', 1, 'upload-a'),
      ),
      ds.transaction((m) =>
        reserveUsage(m, user.id, 'documents', 1, 'upload-b'),
      ),
    ]);
    ok(results.filter((r) => r.status === 'fulfilled').length === 1);
    ok(results.filter((r) => r.status === 'rejected').length === 1);
    ok((await ledger.count()) === 1);
    const successful = results.find((r) => r.status === 'fulfilled').value;
    await ds.transaction((m) =>
      reserveUsage(m, user.id, 'documents', 1, successful.reference),
    );
    ok((await ledger.count()) === 1);
    const pages = await ds.transaction((m) =>
      reserveUsage(m, user.id, 'ocrPages', 5, 'pdf-a'),
    );
    await assert.rejects(
      () =>
        ds.transaction((m) => reserveUsage(m, user.id, 'ocrPages', 1, 'pdf-b')),
      /allowance/,
    );
    checks++;
    await ds.transaction((m) => releaseUsage(m, pages, 4));
    await ds.transaction((m) => releaseUsage(m, pages, 4));
    ok((await ledger.count({ where: { metric: 'ocrPages' } })) === 2);
    await ds.transaction((m) =>
      reserveUsage(m, user.id, 'ocrPages', 4, 'pdf-c'),
    );
    ok(
      Number(
        (
          await ledger
            .createQueryBuilder('e')
            .select('sum(e.delta)', 'total')
            .where('e.metric=:metric', { metric: 'ocrPages' })
            .getRawOne()
        ).total,
      ) === 5,
    );
    await assert.rejects(
      () =>
        ds.transaction((m) =>
          releaseUsage(m, { ...pages, reference: 'forged' }, 5),
        ),
      /not found/,
    );
    checks++;
    await policies.save({
      version: 'synthetic-two',
      plan: 'starter',
      approvedBy: user.id,
      policyUrl: 'https://example.test/new',
      limits: {
        documents: 100,
        ocrAttempts: 100,
        ocrPages: 100,
        correctionRounds: 100,
      },
      createdAt: new Date(Date.now() + 1000),
    });
    await assert.rejects(
      () =>
        ds.transaction((m) =>
          reserveUsage(m, user.id, 'documents', 1, 'new-policy-same-period'),
        ),
      /allowance/,
    );
    checks++;
    ok(
      (await entitlements.findOneByOrFail({ userId: user.id }))
        .policyVersion === 'synthetic-one',
    );
    await ds.transaction((m) =>
      reserveUsage(m, user.id, 'correctionRounds', 1, 'correction-a'),
    );
    await assert.rejects(
      () =>
        ds.transaction((m) =>
          reserveUsage(m, user.id, 'correctionRounds', 1, 'correction-b'),
        ),
      /allowance/,
    );
    checks++;
    await users.update(user.id, { planExpiresAt: new Date(0) });
    await assert.rejects(
      () =>
        ds.transaction((m) =>
          reserveUsage(m, user.id, 'ocrAttempts', 1, 'expired'),
        ),
      /active document/,
    );
    checks++;
    await users.update(user.id, {
      planExpiresAt: new Date(Date.now() + 86400000),
      planStartedAt: new Date(Date.now() + 5000),
    });
    await ds.transaction((m) =>
      reserveUsage(m, user.id, 'documents', 1, 'new-period'),
    );
    ok((await entitlements.count({ where: { userId: user.id } })) === 2);
    const recoveryReservation = await ds.transaction((m) =>
      reserveUsage(m, user.id, 'ocrPages', 2, 'recovery-test'),
    );
    const {
        VisaDocument,
      } = require('../dist/modules/documents/entities/document.entity'),
      {
        DocumentsService,
      } = require('../dist/modules/documents/documents.service'),
      {
        DocumentReviewEvent,
      } = require('../dist/modules/documents/entities/document-review-event.entity');
    const documentRepo = ds.getRepository(VisaDocument);
    const interrupted = await documentRepo.save({
      userId: user.id,
      title: 'Synthetic interrupted extraction',
      documentType: 'passport',
      status: 'verifying',
      reviewRevision: 0,
      verificationReport: {
        stage: 'processing',
        startedAt: new Date(0).toISOString(),
        pageUsageReservation: recoveryReservation,
      },
    });
    const documentService = new DocumentsService(documentRepo, {});
    await documentService.recoverStaleExtractions();
    await documentService.recoverStaleExtractions();
    ok(
      (await documentRepo.findOneByOrFail({ id: interrupted.id }))
        .verificationReport.stage === 'failed',
    );
    ok(
      (await ds
        .getRepository(DocumentReviewEvent)
        .count({ where: { documentId: interrupted.id } })) === 1,
    );
    ok(
      (await ledger.count({
        where: { reference: 'recovery-test:release' },
      })) === 1,
    );
    await users.delete(user.id);
    ok((await ledger.count()) === 0);
    ok((await entitlements.count()) === 0);
    console.log(
      `Document quota concurrency: ${checks} checks passed; synthetic limits stayed in an isolated schema`,
    );
  } finally {
    if (ds?.isInitialized) await ds.destroy();
    await admin.query('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
    await admin.end();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
