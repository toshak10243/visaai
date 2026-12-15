// Isolated private CASE files built from an existing synthetic-only result. No providers or DB writes.
const assert = require('node:assert/strict'),
  { Client } = require('pg'),
  { execFileSync } = require('node:child_process'),
  fs = require('node:fs/promises'),
  path = require('node:path'),
  crypto = require('node:crypto');
const {
  privateRoot,
  readCase,
  writeCase,
  dir,
} = require('./ocr-owner-acceptance.cjs');
async function main() {
  const db = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await db.connect();
  let checks = 0;
  const call = (...args) =>
    execFileSync(
      process.execPath,
      [path.join(__dirname, 'ocr-owner-acceptance.cjs'), ...args],
      {
        cwd: path.resolve(__dirname, '../..'),
        env: process.env,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      },
    );
  try {
    await privateRoot();
    const { rows } = await db.query(
      `SELECT r.document_id,r.owner_id FROM document_extraction_results r JOIN users u ON u.id=r.owner_id JOIN documents d ON d.id=r.document_id WHERE u.email LIKE 'browser-specimen-%@example.test' AND u."firstName"='Synthetic' AND d."deletedAt" IS NULL AND d."currentVersionId"=r.version_id ORDER BY r.created_at DESC LIMIT 1`,
    );
    assert.ok(rows[0], 'Synthetic fixture required');
    const output = call('capture', rows[0].document_id, '--authorized');
    const id = output.match(/[a-f0-9-]{36}/)[0];
    checks++;
    const item = await readCase(id);
    assert.equal(item.split, 'development');
    checks++;
    assert.throws(() =>
      call('capture', rows[0].document_id, '--authorized', '--heldout'),
    );
    checks++;
    call('edit', id);
    const input = path.join(dir, id + '.annotations.json'),
      annotation = JSON.parse(await fs.readFile(input, 'utf8'));
    assert.ok(annotation.entries.every((e) => !e.reviewed));
    checks++;
    const known = item.snapshot.result.fields.find((f) => f.normalized != null);
    assert.ok(known);
    annotation.entries = [
      {
        path: 'fields.' + known.key,
        expected: known.normalized,
        critical: true,
        reviewed: true,
      },
      {
        path: 'fields.syntheticAbsentField',
        expected: null,
        critical: false,
        reviewed: true,
      },
    ];
    annotation.unsupportedLayouts = [
      { area: 'synthetic-only', note: 'Unsupported layout recording fixture' },
    ];
    await fs.writeFile(input, JSON.stringify(annotation));
    call('score', id);
    const saved = await readCase(id);
    assert.equal(saved.reports[0].criticalFields.accuracy, 1);
    checks++;
    assert.equal(saved.reports[0].unsupportedLayouts.length, 1);
    checks++;
    await assert.rejects(fs.access(input));
    checks++;
    call('report', id);
    assert.equal(
      JSON.parse(await fs.readFile(path.join(dir, id + '.report.json'), 'utf8'))
        .processingMs,
      item.snapshot.result.durationMs,
    );
    checks++;
    call('seal', id);
    await assert.rejects(fs.access(path.join(dir, id + '.report.json')));
    checks++;
    const bytes = await fs.readFile(path.join(dir, id + '.enc')),
      bad = Buffer.from(bytes);
    bad[bad.length - 1] ^= 1;
    await fs.writeFile(path.join(dir, id + '.enc'), bad);
    await assert.rejects(readCase(id));
    await fs.writeFile(path.join(dir, id + '.enc'), bytes);
    checks++;
    const isolated = crypto.randomUUID();
    await writeCase(
      isolated,
      {
        caseId: isolated,
        split: 'heldout',
        events: [],
        snapshot: {},
        reports: [],
      },
      true,
    );
    call('promote', isolated, '--authorized');
    assert.equal((await readCase(isolated)).split, 'development');
    checks++;
    call('backup');
    checks++;
    call('plans', rows[0].owner_id);
    checks++;
    const failed = await db.query(
      `SELECT j."documentId" FROM document_extraction_jobs j JOIN users u ON u.id=j."userId" JOIN documents d ON d.id=j."documentId" WHERE u.email LIKE 'browser-specimen-%@example.test' AND j.status='cancelled' AND d."currentVersionId"=j."versionId" AND d."deletedAt" IS NULL LIMIT 1`,
    );
    assert.ok(failed.rows[0]);
    const failureId = call(
      'capture',
      failed.rows[0].documentId,
      '--authorized',
      '--failed',
    ).match(/[a-f0-9-]{36}/)[0];
    assert.equal((await readCase(failureId)).snapshot.result, null);
    checks++;
    call('edit', failureId);
    const failureInput = path.join(dir, failureId + '.annotations.json'),
      failureAnnotation = JSON.parse(await fs.readFile(failureInput, 'utf8'));
    failureAnnotation.entries = [
      {
        path: 'fields.fullName',
        expected: 'Synthetic',
        critical: true,
        reviewed: true,
      },
    ];
    await fs.writeFile(failureInput, JSON.stringify(failureAnnotation));
    call('score', failureId);
    assert.equal(
      (await readCase(failureId)).reports[0].missingPresentValues,
      1,
    );
    checks++;
    console.log(
      checks +
        ' private acceptance checks passed; synthetic snapshots only, encrypted backup restore-read and read-only local plans verified. No real-data accuracy established.',
    );
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error(
    'Synthetic private acceptance verification incomplete; no sensitive details emitted.',
  );
  process.exitCode = 1;
});
