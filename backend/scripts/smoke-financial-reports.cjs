// Disposable accounts and a synthetic file only; no OCR/provider/payment/email calls.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Client } = require('pg');
const bcrypt = require('bcrypt');
async function main() {
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost')
  )
    throw Error('Local development only');
  const db = new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  const ids = [randomUUID(), randomUUID()];
  let token = '',
    checks = 0,
    docId;
  const base = 'http://127.0.0.1:4000/api/v1';
  async function call(route, method = 'GET', body, status = 200, as = token) {
    const r = await fetch(base + route, {
      method,
      headers: {
        Origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        ...(as ? { Authorization: 'Bearer ' + as } : {}),
        ...(body instanceof FormData
          ? {}
          : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined
        ? {}
        : { body: body instanceof FormData ? body : JSON.stringify(body) }),
    });
    const text = await r.text();
    assert.equal(r.status, status, route + ': ' + text.slice(0, 160));
    checks++;
    return r.headers.get('content-type')?.includes('application/json')
      ? JSON.parse(text)
      : { text, headers: r.headers };
  }
  try {
    await db.connect();
    for (const id of ids)
      await db.query(
        'INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive",plan) VALUES($1,$2,$3,$4,$5,$6,$7,true,true,$8)',
        [
          id,
          'Synthetic',
          'Budget',
          `budget-${id}@example.test`,
          await bcrypt.hash('SmokeTest123!', 4),
          'student',
          'local',
          'free',
        ],
      );
    const tokens = [];
    for (const id of ids)
      tokens.push(
        (
          await call(
            '/auth/login',
            'POST',
            { email: `budget-${id}@example.test`, password: 'SmokeTest123!' },
            200,
            '',
          )
        ).accessToken,
      );
    token = tokens[0];
    await call('/document-usage');
    await call('/document-usage/policies','GET',undefined,403);
    await call('/document-usage/policies','POST',{plan:'starter',version:'not-approved-by-student',policyUrl:'https://example.test/terms',documents:1,ocrAttempts:1,ocrPages:1,correctionRounds:1,companyApproved:true},403);
    await call('/financial-readiness', 'GET', undefined, 401, '');
    const input = {
      country: 'DE',
      currency: 'EUR',
      costs: [
        { label: 'Tuition and living for year one', amountMinor: 1200000 },
      ],
      funds: [
        {
          label: 'Remaining savings',
          reference: 'savings-one',
          kind: 'savings',
          amountMinor: 400000,
          confirmed: true,
        },
        {
          label: 'Pending loan',
          reference: 'loan-one',
          kind: 'loan',
          amountMinor: 900000,
          confirmed: false,
        },
      ],
      costsComplete: true,
      balancesExcludeTransfers: true,
    };
    const snapshot = await call('/financial-readiness', 'POST', input, 201);
    assert.equal(snapshot.result.shortfallMinor, 800000);
    assert.equal(snapshot.result.confirmedMinor, 400000);
    assert.equal(snapshot.result.countryRulesStatus, 'rules_pending');
    checks += 3;
    assert.equal((await call('/financial-readiness')).length, 1);
    assert.equal(
      (await call('/financial-readiness', 'GET', undefined, 200, tokens[1]))
        .length,
      0,
    );
    checks += 2;
    await call(
      '/financial-readiness',
      'POST',
      { ...input, country: 'IE' },
      400,
    );
    await call(
      '/financial-readiness',
      'POST',
      { ...input, costs: [{ label: 'Invalid', amountMinor: -1 }] },
      400,
    );
    await call(
      '/financial-readiness',
      'POST',
      { ...input, costs: [{ label: 'Fraction', amountMinor: 1.5 }] },
      400,
    );
    await call(
      '/financial-readiness',
      'POST',
      {
        ...input,
        funds: input.funds.map((f) => ({ ...f, reference: 'duplicate' })),
      },
      400,
    );
    await call(
      '/financial-readiness',
      'POST',
      { ...input, costsComplete: 'true' },
      400,
    );
    await call(
      '/financial-readiness',
      'POST',
      { ...input, userId: ids[1] },
      400,
    );
    const form = new FormData();
    form.append('documentType', 'passport');
    form.append('title', '<script>synthetic-title</script>');
    form.append(
      'file',
      new Blob(
        [
          await require('node:fs/promises').readFile('../private-storage/ocr-benchmark/synthetic/passport.png'),
        ],
        { type: 'image/png' },
      ),
      'synthetic.png',
    );
    const doc = await call('/documents/upload', 'POST', form, 201);
    docId = doc.id;
    const report = await call(`/documents/${docId}/report`);
    assert.ok(report.text.includes('&lt;script&gt;'));
    assert.ok(!report.text.includes('<script>'));
    assert.ok(!report.text.includes('s3Key'));
    assert.ok(report.headers.get('cache-control').includes('no-store'));
    assert.ok(report.headers.get('content-disposition').includes('attachment'));
    checks += 5;
    await call(`/documents/${docId}/report`, 'GET', undefined, 404, tokens[1]);
    await call(`/documents/${docId}/report`, 'GET', undefined, 401, '');
    await call('/documents/not-a-uuid/report', 'GET', undefined, 400);
    await call(`/documents/${docId}`, 'DELETE', undefined, 200);
    docId = undefined;
    console.log(
      `Financial readiness + private reports: ${checks} checks passed`,
    );
  } finally {
    if (docId)
      await call(`/documents/${docId}`, 'DELETE', undefined, 200).catch(
        () => {},
      );
    await db.query('DELETE FROM users WHERE id=ANY($1::uuid[])', [ids]);
    await db.end();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
