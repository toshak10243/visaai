// Local operator utility: no HTTP server, provider calls, DB writes or profile changes.
const fs = require('node:fs/promises'),
  path = require('node:path'),
  crypto = require('node:crypto'),
  { execFileSync } = require('node:child_process');
const { Client } = require('pg'),
  { ConfigService } = require('@nestjs/config');
const {
  PrivateFileSecurity,
} = require('../dist/modules/documents/private-file-security');
const { score, template } = require('./ocr-acceptance-metrics.cjs');
const root = path.resolve(__dirname, '../../'),
  dir = path.join(root, '.local-tools/ocr-acceptance');
const security = new PrivateFileSecurity(
  new ConfigService({
    ...process.env,
    ALLOW_LEGACY_PLAINTEXT_DOCUMENTS: 'false',
  }),
);
const uuid = (x) =>
  typeof x === 'string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const digest = (x) => crypto.createHash('sha256').update(x).digest('hex');
async function privateRoot() {
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  if (
    (await fs.lstat(dir)).isSymbolicLink() ||
    (await fs.realpath(dir)) !== dir
  )
    throw Error('Private root must be a real local directory');
  if (process.platform === 'win32')
    execFileSync(
      'icacls.exe',
      [
        dir,
        '/inheritance:r',
        '/grant:r',
        `${process.env.USERDOMAIN}\\${process.env.USERNAME}:(OI)(CI)F`,
      ],
      { stdio: 'ignore', windowsHide: true },
    );
  else await fs.chmod(dir, 0o700);
}
function file(id, suffix = '.enc') {
  if (!uuid(id)) throw Error('Case UUID required');
  return path.join(dir, id + suffix);
}
async function writeCase(id, data, exclusive = false) {
  if (Buffer.byteLength(JSON.stringify(data)) > 11000000)
    throw Error('Private case history exceeds size bound');
  const bytes = security.encrypt(
    Buffer.from(JSON.stringify(data)),
    'acceptance:' + id,
    'local-operator',
  );
  if (exclusive)
    return fs.writeFile(file(id), bytes, { flag: 'wx', mode: 0o600 });
  const tmp = file(id, '.tmp-' + crypto.randomUUID());
  await fs.writeFile(tmp, bytes, { flag: 'wx', mode: 0o600 });
  await fs.rename(tmp, file(id));
}
async function readCase(id) {
  const bytes = await fs.readFile(file(id));
  if (bytes.length > 12000000) throw Error('Private case too large');
  return JSON.parse(
    security
      .decrypt(bytes, 'acceptance:' + id, 'local-operator')
      .toString('utf8'),
  );
}
async function dbRead(fn) {
  if (
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost') ||
    process.env.NODE_ENV !== 'development'
  )
    throw Error('Development loopback database required');
  const db = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await db.connect();
  try {
    await db.query('BEGIN READ ONLY');
    await db.query("SET LOCAL statement_timeout='5s'");
    await db.query("SET LOCAL lock_timeout='1s'");
    return await fn(db);
  } finally {
    await db.query('ROLLBACK').catch(() => {});
    await db.end();
  }
}
async function main() {
  await privateRoot();
  const [action, id, ...flags] = process.argv.slice(2);
  if (action === 'capture') {
    if (!uuid(id) || !flags.includes('--authorized'))
      throw Error('Document UUID and --authorized confirmation required');
    const split = flags.includes('--heldout') ? 'heldout' : 'development';
    const snapshot = await dbRead(async (db) => {
      if (flags.includes('--failed')) {
        const { rows } = await db.query(
          `SELECT d.id,v.id AS version_id,v.sha256,j.status,j."createdAt" AS queued_at,j.completed_at,j.attempts FROM documents d JOIN document_file_versions v ON v.id=d."currentVersionId" JOIN document_extraction_jobs j ON j."documentId"=d.id AND j."versionId"=v.id WHERE d.id=$1 AND d."deletedAt" IS NULL AND v.state='READY' AND v.scan_result='clean' AND j.status IN ('failed','cancelled') ORDER BY j."createdAt" DESC LIMIT 1`,
          [id],
        );
        const row = rows[0];
        if (!row || !/^[a-f0-9]{64}$/.test(row.sha256 || ''))
          throw Error('Terminal failed clean-version job required');
        return {
          documentId: id,
          versionId: row.version_id,
          documentSha256: row.sha256,
          result: null,
          extractionStatus: row.status,
          queuedAt: row.queued_at,
          completedAt: row.completed_at,
          attempts: row.attempts,
        };
      }
      const { rows } = await db.query(
        `SELECT r.*,j."createdAt" AS queued_at,j.completed_at,j.attempts,v.sha256 FROM document_extraction_results r JOIN documents d ON d.id=r.document_id JOIN document_file_versions v ON v.id=r.version_id JOIN document_extraction_jobs j ON j.id=r.job_id WHERE r.document_id=$1 AND r.owner_id=d."userId" AND d."deletedAt" IS NULL AND d."currentVersionId"=r.version_id AND v.state='READY' AND v.scan_result='clean' ORDER BY r.created_at DESC LIMIT 1`,
        [id],
      );
      if (!rows[0])
        throw Error('Owned current clean completed result required');
      const row = rows[0],
        result = JSON.parse(
          security
            .decrypt(row.payload, 'ocr:' + row.id, row.owner_id)
            .toString('utf8'),
        );
      if (!/^[a-f0-9]{64}$/.test(row.sha256 || ''))
        throw Error('Verified document hash required for split isolation');
      return {
        documentId: id,
        resultId: row.id,
        versionId: row.version_id,
        documentSha256: row.sha256,
        payloadSha256: digest(row.payload),
        result,
        queuedAt: row.queued_at,
        completedAt: row.completed_at,
        attempts: row.attempts,
      };
    });
    // A single file cannot silently occur in both splits, including a re-upload.
    for (const name of await fs.readdir(dir))
      if (/^[a-f0-9-]{36}\.enc$/i.test(name)) {
        const old = await readCase(name.slice(0, -4));
        if (
          old.snapshot?.documentSha256 === snapshot.documentSha256 &&
          old.split !== split
        )
          throw Error(
            'Same document already exists in another split; use explicit promotion',
          );
      }
    const caseId = crypto.randomUUID();
    await writeCase(
      caseId,
      {
        schemaVersion: 1,
        caseId,
        split,
        authorizedByLocalOwner: true,
        capturedAt: new Date().toISOString(),
        snapshot,
        annotations: null,
        reports: [],
        events: [],
      },
      true,
    );
    console.log('Private encrypted case created: ' + caseId);
    return;
  }
  if (action === 'edit') {
    const data = await readCase(id),
      out = file(id, '.annotations.json');
    const body = {
      caseId: id,
      ...(data.annotations ||
        template(data.snapshot.result || { fields: [], tables: [] })),
      privateReviewUrl: `http://localhost:3000/documents/${data.snapshot.documentId}/review`,
    };
    await fs.writeFile(out, JSON.stringify(body, null, 2), {
      flag: 'wx',
      mode: 0o600,
    });
    console.log('Private annotation editor file: ' + path.relative(root, out));
    return;
  }
  if (action === 'score') {
    const data = await readCase(id),
      input = file(id, '.annotations.json');
    if ((await fs.stat(input)).size > 2000000)
      throw Error('Annotations exceed bound');
    const annotations = JSON.parse(await fs.readFile(input, 'utf8'));
    if (annotations.caseId !== id || annotations.schemaVersion !== 1)
      throw Error('Annotation case/version mismatch');
    if (
      !Array.isArray(annotations.unsupportedLayouts) ||
      annotations.unsupportedLayouts.length > 100 ||
      JSON.stringify(annotations.unsupportedLayouts).length > 20000
    )
      throw Error('Bounded unsupported-layout notes required');
    const report = score(
      data.snapshot.result || { fields: [], tables: [] },
      annotations,
    );
    report.extractionStatus =
      data.snapshot.extractionStatus || data.snapshot.result.status;
    if (!report.outcomes.length)
      throw Error('At least one reviewed expectation required');
    data.annotations = annotations;
    data.reports.push({
      createdAt: new Date().toISOString(),
      split: data.split,
      annotationSha256: digest(JSON.stringify(annotations)),
      ...report,
      queueAndProcessingMs: data.snapshot.completedAt
        ? new Date(data.snapshot.completedAt) - new Date(data.snapshot.queuedAt)
        : null,
    });
    if (data.reports.length > 100) throw Error('Case revision bound reached');
    await writeCase(id, data);
    await fs.unlink(input);
    console.log(
      'Private scores sealed; annotation scratch file removed. Use report to inspect privately.',
    );
    return;
  }
  if (action === 'report') {
    const data = await readCase(id);
    if (!data.reports.length) throw Error('Score annotations first');
    const out = file(id, '.report.json');
    await fs.writeFile(out, JSON.stringify(data.reports.at(-1), null, 2), {
      flag: 'wx',
      mode: 0o600,
    });
    console.log('Private report file: ' + path.relative(root, out));
    return;
  }
  if (action === 'seal') {
    // Removes only explicitly generated scratch files for this exact case.
    await readCase(id);
    for (const suffix of ['.report.json', '.annotations.json'])
      await fs.unlink(file(id, suffix)).catch((e) => {
        if (e.code !== 'ENOENT') throw e;
      });
    console.log('Private scratch files removed; encrypted history retained.');
    return;
  }
  if (action === 'promote') {
    if (!flags.includes('--authorized'))
      throw Error('Explicit authorization required');
    const data = await readCase(id);
    if (data.split !== 'heldout')
      throw Error('Only held-out cases can be promoted');
    data.events.push({
      event: 'PROMOTED_TO_DEVELOPMENT',
      at: new Date().toISOString(),
    });
    data.split = 'development';
    await writeCase(id, data);
    console.log(
      'Promoted to development; historical reports preserved. Never reuse as independent evaluation.',
    );
    return;
  }
  if (action === 'backup') {
    const names = (await fs.readdir(dir)).filter((n) =>
      /^[a-f0-9-]{36}\.enc$/i.test(n),
    );
    if (!names.length) throw Error('No encrypted cases to back up');
    const target = path.join(dir, 'backup-' + crypto.randomUUID());
    await fs.mkdir(target, { mode: 0o700 });
    for (const name of names) {
      const bytes = await fs.readFile(path.join(dir, name));
      await fs.writeFile(path.join(target, name), bytes, {
        flag: 'wx',
        mode: 0o600,
      });
      const restored = await fs.readFile(path.join(target, name));
      if (digest(bytes) !== digest(restored))
        throw Error('Backup verification failed');
      security.decrypt(
        restored,
        'acceptance:' + name.slice(0, -4),
        'local-operator',
      );
    }
    console.log(
      'Encrypted case backup copied and restore-read verified: ' +
        names.length +
        ' cases. Not a full application backup.',
    );
    return;
  }
  if (action === 'plans') {
    const plans = await dbRead(async (db) => {
      const statements = [
        [
          'owner-results',
          'SELECT id FROM document_extraction_results WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 20',
        ],
        [
          'owner-jobs',
          'SELECT id,status FROM document_extraction_jobs WHERE "userId"=$1 ORDER BY "createdAt" DESC LIMIT 20',
        ],
      ];
      const output = [];
      for (const [label, sql] of statements) {
        const { rows } = await db.query(
          'EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) ' + sql,
          [id && uuid(id) ? id : '00000000-0000-0000-0000-000000000000'],
        );
        output.push({ label, plan: rows[0]['QUERY PLAN'] });
      }
      return output;
    });
    await fs.writeFile(
      path.join(dir, 'query-plans-' + crypto.randomUUID() + '.json'),
      JSON.stringify(plans, null, 2),
      { flag: 'wx', mode: 0o600 },
    );
    console.log(
      'Two bounded read-only query plans saved privately; not representative capacity validation.',
    );
    return;
  }
  throw Error(
    'Commands: capture DOCUMENT_UUID --authorized [--heldout]; edit|score|report|seal CASE_UUID; promote CASE_UUID --authorized; backup; plans [OWNER_UUID]',
  );
}
if (require.main === module)
  main().catch(() => {
    console.error(
      'Private acceptance action incomplete. Check command, authorization, private input format and local service/key configuration. No document values or credentials logged.',
    );
    process.exitCode = 1;
  });
module.exports = { writeCase, readCase, privateRoot, dir };
