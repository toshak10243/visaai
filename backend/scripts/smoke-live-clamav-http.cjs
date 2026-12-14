// Live ClamAV HTTP acceptance with disposable synthetic identities and a safe PDF.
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

    const safe = pdf('AbroadOS live HTTP scanner synthetic PDF');
    const f = new FormData();
    f.append(
      'file',
      new Blob([safe], { type: 'application/pdf' }),
      'synthetic-live.pdf',
    );
    f.append('documentType', 'passport');
    f.append('uploadId', randomUUID());
    let doc = await (
      await call('/documents/upload', 'POST', f, tokens[0], 201)
    ).json();
    assert.equal(doc.versions[0].state, 'QUARANTINED');
    checks++;
    const version = doc.versions[0].id,
      base = '/documents/' + doc.id + '/versions/' + version;
    await call(
      '/documents/' + doc.id + '/extract',
      'POST',
      undefined,
      tokens[0],
      409,
    );
    const blockedJobs = await db.query(
      'SELECT count(*)::int AS count FROM document_extraction_jobs WHERE "documentId"=$1',
      [doc.id],
    );
    assert.equal(blockedJobs.rows[0].count, 0);
    checks++;
    await call(base + '/preview', 'GET', undefined, tokens[0], 409);
    await call(base + '/file', 'GET', undefined, tokens[1], 404);
    let ready = false;
    for (let i = 0; i < 180; i++) {
      await new Promise((r) => setTimeout(r, 500));
      const result = await db.query(
        'SELECT state,scan_result FROM document_file_versions WHERE id=$1',
        [version],
      );
      if (result.rows[0]?.state === 'READY') {
        assert.equal(result.rows[0].scan_result, 'clean');
        checks++;
        ready = true;
        break;
      }
      if (['REJECTED', 'SCAN_FAILED'].includes(result.rows[0]?.state))
        throw Error(
          'Live synthetic PDF was not released: ' + result.rows[0].state,
        );
    }
    assert.ok(ready, 'Scanner did not release synthetic PDF within 90 seconds');
    checks++;
    const preview = await call(base + '/preview', 'GET', undefined, tokens[0]);
    assert.ok(Buffer.from(await preview.arrayBuffer()).equals(safe));
    checks++;
    assert.match(preview.headers.get('content-type'), /application\/pdf/);
    checks++;
    assert.match(preview.headers.get('cache-control'), /no-store/);
    checks++;
    assert.equal(preview.headers.get('x-content-type-options'), 'nosniff');
    checks++;
    assert.match(preview.headers.get('content-security-policy'), /sandbox/);
    checks++;
    const download = await call(base + '/file', 'GET', undefined, tokens[0]);
    assert.ok(Buffer.from(await download.arrayBuffer()).equals(safe));
    checks++;
    await call(base + '/preview', 'GET', undefined, tokens[1], 404);
    await call(base + '/file', 'GET', undefined, undefined, 401);
    // EICAR is not a supported PDF: file validation rejects it; live direct engine test is separate.
    const e = new FormData();
    e.append(
      'file',
      new Blob(
        [
          Buffer.from(
            'WDVPIVAlQEFQWzRcUFpYNTQoUF4pN0NDKTd9JEVJQ0FSLVNUQU5EQVJELUFOVElWSVJVUy1URVNULUZJTEUhJEgrSCo=',
            'base64',
          ),
        ],
        { type: 'application/pdf' },
      ),
      'safe-antivirus-test.pdf',
    );
    e.append('documentType', 'passport');
    await call('/documents/upload', 'POST', e, tokens[0], 400);
    const emailJobs = await db.query(
      'SELECT count(*)::int AS count FROM auth_mail_jobs WHERE user_id=ANY($1::uuid[])',
      [ids],
    );
    assert.equal(emailJobs.rows[0].count, 0);
    checks++;
    const report = {
      timestamp: new Date().toISOString(),
      checks,
      scope:
        'Actual running NestJS API, normal PostgreSQL queue/worker, local ClamD and private Python parser',
      cleanPdf:
        'QUARANTINED -> READY; authorized preview/download byte-identical',
      security:
        'Foreign 404, anonymous 401, quarantine 409, private response headers',
      eicarUpload:
        'Rejected by file-type validation; direct real scanner detection verified separately',
      emailsSent: 0,
      paidAiCalls: 0,
      browser: 'Deferred',
      productionReady: false,
    };
    require('fs').writeFileSync(
      require('path').resolve(
        '../docs/testing/results/phase3-live-clamav-http.json',
      ),
      JSON.stringify(report, null, 2),
    );
    console.log(
      checks + ' live ClamAV HTTP checks passed; no mail or paid AI calls.',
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
