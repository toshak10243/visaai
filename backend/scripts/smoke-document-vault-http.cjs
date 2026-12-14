// Live loopback API checks with synthetic identities/files; normal scanning remains fail-closed.
const assert = require('node:assert/strict'),
  { randomUUID } = require('node:crypto'),
  { Client } = require('pg'),
  { ConfigService } = require('@nestjs/config'),
  sharp = require('sharp');
const { hashPassword } = require('../dist/auth/passwords'),
  { DocumentStorage } = require('../dist/modules/documents/document-storage');
(async () => {
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost') ||
    (process.env.DOCUMENT_STORAGE_PROVIDER || 'local') !== 'local'
  )
    throw Error('Loopback development/local storage only');
  const db = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await db.connect();
  const ids = [randomUUID(), randomUUID()];
  let checks = 0;
  const call = async (p, method = 'GET', body, token, expected = 200) => {
    const r = await fetch('http://localhost:4000/api/v1' + p, {
      method,
      headers: {
        Origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body instanceof FormData
          ? {}
          : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined
        ? {}
        : { body: body instanceof FormData ? body : JSON.stringify(body) }),
    });
    assert.equal(r.status, expected, p + ' returned ' + r.status);
    checks++;
    return r;
  };
  const storage = new DocumentStorage(new ConfigService(process.env));
  await storage.onModuleInit();
  try {
    const policies = await (await call('/auth/policies')).json(),
      pass = 'Synthetic document vault acceptance phrase 4927',
      hash = await hashPassword(pass),
      tokens = [];
    for (const id of ids) {
      const email = 'vault-http-' + id + '@example.test';
      await db.query(
        'INSERT INTO users(id,"firstName","lastName",email,phone,"passwordHash",role,provider,"isEmailVerified","isPhoneVerified","isActive")VALUES($1,$2,$3,$4,$5,$6,$7,$8,true,false,true)',
        [
          id,
          'Synthetic',
          'Vault',
          email,
          '+14165550123',
          hash,
          'student',
          'local',
        ],
      );
      await db.query(
        'INSERT INTO auth_account_controls(user_id,consents)VALUES($1,$2)',
        [
          id,
          JSON.stringify({
            termsVersion: policies.termsVersion,
            privacyVersion: policies.privacyVersion,
            acceptedAt: new Date().toISOString(),
          }),
        ],
      );
      tokens.push(
        (
          await (
            await call(
              '/auth/login',
              'POST',
              { email, password: pass },
              undefined,
              200,
            )
          ).json()
        ).accessToken,
      );
    }
    await call('/documents/library', 'GET', undefined, undefined, 401);
    let lib = await (
      await call('/documents/library', 'GET', undefined, tokens[0])
    ).json();
    assert.equal(lib.total, 0);
    checks++;
    const types = await (
      await call('/documents/types', 'GET', undefined, tokens[0])
    ).json();
    assert.ok(types.some((t) => t.id === 'sop'));
    checks++;
    const png = await sharp({
      create: { width: 20, height: 20, channels: 3, background: '#1B3A6B' },
    })
      .png()
      .toBuffer();
    const form = (extra = {}) => {
      const f = new FormData();
      f.append('file', new Blob([png], { type: 'image/png' }), 'synthetic.png');
      f.append('documentType', 'passport');
      for (const [k, v] of Object.entries(extra)) f.append(k, v);
      return f;
    };
    let doc = await (
      await call(
        '/documents/upload',
        'POST',
        form({ uploadId: randomUUID() }),
        tokens[0],
        201,
      )
    ).json();
    assert.equal(doc.currentVersionId, null);
    checks++;
    assert.equal(doc.versions[0].state, 'QUARANTINED');
    checks++;
    assert.ok(!JSON.stringify(doc).includes('storage_key'));
    checks++;
    const version = doc.versions[0].id;
    await call(
      '/documents/' + doc.id + '/file',
      'GET',
      undefined,
      tokens[0],
      409,
    );
    await call(
      '/documents/' + doc.id + '/versions/' + version + '/preview',
      'GET',
      undefined,
      tokens[0],
      409,
    );
    await call(
      '/documents/' + doc.id + '/details',
      'GET',
      undefined,
      tokens[1],
      404,
    );
    await call(
      '/documents/' + doc.id + '/versions/' + version + '/file',
      'GET',
      undefined,
      tokens[1],
      404,
    );
    const duplicate = await (
      await call('/documents/upload', 'POST', form(), tokens[0], 201)
    ).json();
    assert.ok(duplicate.duplicate && duplicate.id === doc.id);
    checks++;
    const isolated = await (
      await call('/documents/upload', 'POST', form(), tokens[1], 201)
    ).json();
    assert.notEqual(isolated.id, doc.id);
    checks++;
    assert.equal(isolated.duplicate, false);
    checks++;
    await call(
      '/documents/upload',
      'POST',
      form({ ownerId: ids[1] }),
      tokens[0],
      400,
    );
    const invalid = new FormData();
    invalid.append(
      'file',
      new Blob([Buffer.from('MZ synthetic')], { type: 'application/pdf' }),
      'fake.pdf',
    );
    invalid.append('documentType', 'passport');
    await call('/documents/upload', 'POST', invalid, tokens[0], 400);
    const batch = form();
    batch.append('file', new Blob([png], { type: 'image/png' }), 'second.png');
    await call('/documents/upload', 'POST', batch, tokens[0], 400);
    await call(
      '/documents/library?limit=100000',
      'GET',
      undefined,
      tokens[0],
      400,
    );
    const planning = await (
      await call('/documents/planning-checklist', 'GET', undefined, tokens[0])
    ).json();
    assert.equal(planning.officialRequirements, false);
    checks++;
    await call(
      '/documents/planning-checklist/resume',
      'POST',
      { disposition: 'unavailable' },
      tokens[0],
      201,
    );
    const [stored] = (
      await db.query(
        'SELECT storage_key FROM document_file_versions WHERE owner_id=$1',
        [ids[0]],
      )
    ).rows;
    const publicFile = await fetch(
      'http://localhost:4000/private-storage/documents/' + stored.storage_key,
    );
    assert.equal(publicFile.status, 404);
    checks++;
    doc = await (
      await call(
        '/documents/' + doc.id + '/details',
        'GET',
        undefined,
        tokens[0],
      )
    ).json();
    await call(
      '/documents/' + doc.id + '/vault',
      'DELETE',
      { revision: doc.fileRevision + 100 },
      tokens[0],
      409,
    );
    await call(
      '/documents/' + doc.id + '/vault',
      'DELETE',
      { revision: doc.fileRevision },
      tokens[0],
    );
    await call(
      '/documents/' + doc.id + '/details',
      'GET',
      undefined,
      tokens[0],
      404,
    );
    await call(
      '/documents/' + doc.id + '/versions/' + version + '/file',
      'GET',
      undefined,
      tokens[0],
      404,
    );
    const jobs = await db.query(
      'SELECT 1 FROM auth_mail_jobs WHERE user_id=ANY($1::uuid[])',
      [ids],
    );
    assert.equal(jobs.rowCount, 0);
    checks++;
    if (process.env.DOCUMENT_BENCHMARK === 'true') {
      const elapsed = [],
        started = performance.now();
      await Promise.all(
        tokens.map(async (token) => {
          for (let i = 0; i < 6; i++) {
            const before = performance.now();
            await (
              await call('/documents/library?limit=20', 'GET', undefined, token)
            ).json();
            elapsed.push(performance.now() - before);
            await new Promise((r) => setTimeout(r, 150));
          }
        }),
      );
      elapsed.sort((a, b) => a - b);
      const percentile = (p) =>
          Number(
            elapsed[
              Math.min(elapsed.length - 1, Math.ceil(elapsed.length * p) - 1)
            ].toFixed(2),
          ),
        duration = (performance.now() - started) / 1000;
      const report = {
        scope:
          'Local bounded metadata smoke only; not representative upload/scanner/capacity evidence',
        concurrentSyntheticUsers: 2,
        requests: elapsed.length,
        durationSeconds: Number(duration.toFixed(2)),
        requestsPerSecond: Number((elapsed.length / duration).toFixed(2)),
        thinkTimeMs: 150,
        p50Ms: percentile(0.5),
        p95Ms: percentile(0.95),
        p99Ms: percentile(0.99),
        unexpectedErrors: 0,
        antivirus: 'Unavailable; quarantined access denial verified',
        downloadThroughput: 'Not measured: no live security-released files',
        serverResourceMonitoring: 'Not collected; staging gate open',
        timestamp: new Date().toISOString(),
      };
      const out = require('path').resolve(
        process.cwd(),
        '../docs/testing/results',
      );
      require('fs').mkdirSync(out, { recursive: true });
      require('fs').writeFileSync(
        require('path').join(out, 'phase3-local-benchmark.json'),
        JSON.stringify(report, null, 2),
      );
      console.log(JSON.stringify(report));
    }
    console.log(
      checks +
        ' live document-vault HTTP checks passed; quarantine access denied, identities/files synthetic, no emails or AI calls.',
    );
  } finally {
    const versions = (
      await db.query(
        'SELECT storage_key,storage_provider FROM document_file_versions WHERE owner_id=ANY($1::uuid[])',
        [ids],
      )
    ).rows;
    for (const v of versions)
      await storage.delete(v.storage_key, v.storage_provider).catch(() => {});
    await db.query(
      'DELETE FROM document_security_jobs WHERE owner_id=ANY($1::uuid[])',
      [ids],
    );
    await db.query(
      'DELETE FROM document_file_versions WHERE owner_id=ANY($1::uuid[])',
      [ids],
    );
    await db.query(
      'DELETE FROM document_checklist_preferences WHERE owner_id=ANY($1::uuid[])',
      [ids],
    );
    await db.query('DELETE FROM documents WHERE "userId"=ANY($1::uuid[])', [
      ids,
    ]);
    await db.query('DELETE FROM audit_logs WHERE "userId"=ANY($1::uuid[])', [
      ids,
    ]);
    for (const table of [
      'document_usage_events',
      'document_usage_entitlements',
      'student_profiles',
    ])
      await db.query(
        'DELETE FROM ' + table + ' WHERE "userId"=ANY($1::uuid[])',
        [ids],
      );
    for (const table of [
      'auth_sessions',
      'auth_challenges',
      'auth_mail_jobs',
      'auth_account_controls',
    ])
      await db.query(
        'DELETE FROM ' + table + ' WHERE user_id=ANY($1::uuid[])',
        [ids],
      );
    await db.query(
      'DELETE FROM auth_events WHERE user_id=ANY($1::uuid[]) OR actor_id=ANY($1::uuid[])',
      [ids],
    );
    await db.query('DELETE FROM users WHERE id=ANY($1::uuid[])', [ids]);
    await db.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
