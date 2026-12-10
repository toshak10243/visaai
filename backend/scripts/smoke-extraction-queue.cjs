// Isolated PostgreSQL schema; the extractor is a local fake. No real documents/providers.
const assert = require('node:assert/strict');
const { randomUUID } = require('crypto');
const { Client } = require('pg');
const { DataSource } = require('typeorm');
const path = require('path');
async function main() {
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost')
  )
    throw Error('Local development only');
  const schema = 'abroados_queue_' + randomUUID().replaceAll('-', '');
  if (!/^abroados_queue_[a-f0-9]{32}$/.test(schema))
    throw Error('Unsafe schema');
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
    const { User } = require('../dist/modules/users/entities/user.entity');
    const {
      VisaDocument,
    } = require('../dist/modules/documents/entities/document.entity');
    const {
      DocumentExtractionJob,
    } = require('../dist/modules/documents/extraction-job.entity');
    const {
      ExtractionQueueService,
    } = require('../dist/modules/documents/extraction-queue.service');
    const users = ds.getRepository(User),
      docs = ds.getRepository(VisaDocument),
      jobs = ds.getRepository(DocumentExtractionJob);
    const user = await users.save({
      firstName: 'Synthetic',
      lastName: 'Queue',
      email: randomUUID() + '@example.test',
      isActive: true,
      isEmailVerified: true,
      provider: 'local',
      role: 'student',
      plan: 'free',
    });
    const doc = await docs.save({
      userId: user.id,
      title: 'Synthetic',
      documentType: 'passport',
      status: 'uploaded',
      verificationReport: { stage: 'uploaded' },
    });
    let calls = 0;
    const worker = new ExtractionQueueService(jobs, {
      verifyDocument: async () => {
        calls++;
      },
    });
    const second = new ExtractionQueueService(jobs, {
      verifyDocument: async () => {
        calls++;
      },
    });
    const a = await worker.enqueue(user.id, doc.id),
      b = await second.enqueue(user.id, doc.id);
    ok(a.id === b.id);
    ok((await jobs.count()) === 1);
    await assert.rejects(
      () => worker.enqueue(randomUUID(), doc.id),
      /not found/,
    );
    checks++;
    await Promise.all([worker.process(), second.process()]);
    ok(calls === 1);
    ok((await jobs.findOneByOrFail({ id: a.id })).status === 'succeeded');
    ok((await worker.history(randomUUID())).length === 0);
    // An abandoned lease is reclaimed after restart.
    const c = await worker.enqueue(user.id, doc.id);
    await jobs.update(c.id, {
      status: 'processing',
      lockedAt: new Date(0),
      claimToken: randomUUID(),
      attempts: 1,
    });
    await second.process();
    ok(calls === 2);
    ok((await jobs.findOneByOrFail({ id: c.id })).attempts === 2);
    // Retriable extractor failure stops after three attempts.
    const failing = new ExtractionQueueService(jobs, {
      verifyDocument: async () => {
        throw new Error('private provider detail');
      },
    });
    const retry = await failing.enqueue(user.id, doc.id);
    await failing.process();
    let job = await jobs.findOneByOrFail({ id: retry.id });
    ok(
      job.status === 'pending' &&
        job.attempts === 1 &&
        job.nextAttemptAt > new Date(),
    );
    await failing.process();
    ok((await jobs.findOneByOrFail({ id: retry.id })).attempts === 1);
    for (let i = 0; i < 2; i++) {
      await jobs.update(retry.id, { nextAttemptAt: new Date(0) });
      await failing.process();
    }
    job = await jobs.findOneByOrFail({ id: retry.id });
    ok(
      job.status === 'failed' &&
        job.attempts === 3 &&
        job.errorCode === 'EXTRACTION_FAILED',
    );
    const { NotFoundException } = require('@nestjs/common');
    const missing = new ExtractionQueueService(jobs, {
      verifyDocument: async () => {
        throw new NotFoundException();
      },
    });
    const gone = await missing.enqueue(user.id, doc.id);
    await missing.process();
    ok((await jobs.findOneByOrFail({ id: gone.id })).status === 'cancelled');
    await docs.update(doc.id, { verificationReport: { stage: 'accepted' } });
    await assert.rejects(() => worker.enqueue(user.id, doc.id), /consultant/);
    checks++;
    const h = JSON.parse(JSON.stringify(await worker.history(user.id)));
    ok(
      h.every(
        (j) => !('claimToken' in j) && !('userId' in j) && !('lockedAt' in j),
      ),
    );
    console.log(
      `Durable extraction queue: ${checks} checks passed; fake extractor only`,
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
