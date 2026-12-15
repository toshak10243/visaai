// Offline evidence plus read-only ledger. No provider metadata or generation calls.
const fs = require('node:fs/promises'),
  path = require('node:path'),
  crypto = require('node:crypto'),
  { Client } = require('pg');
(async () => {
  const source = JSON.parse(
    await fs.readFile(
      path.resolve(
        __dirname,
        '../../docs/testing/results/phase42-gemini-live.json',
      ),
      'utf8',
    ),
  );
  const categories = {};
  for (const run of [...(source.previousRuns || []), source])
    for (const row of run.records)
      if (row.status === 'UNAVAILABLE_OR_UNCERTAIN') {
        const category = row.reason || 'NOT_RECORDED';
        categories[category] = (categories[category] || 0) + 1;
      }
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
    const { rows } = await db.query(
      'SELECT * FROM ocr_ai_usage WHERE approval_reference=$1 ORDER BY id',
      ['owner-20261215-ocr-synthetic-025'],
    );
    const { rows: usage } = await db.query(
      'SELECT status,count(*)::int AS requests,sum(COALESCE(actual_amount,reserved_amount))::text AS accounted_usd FROM ocr_ai_usage WHERE approval_reference=$1 GROUP BY status ORDER BY status',
      ['owner-20261215-ocr-synthetic-025'],
    );
    const report = {
      timestamp: new Date().toISOString(),
      generationRequestsMade: 0,
      categories,
      usage,
      ledgerSha256: crypto
        .createHash('sha256')
        .update(JSON.stringify(rows))
        .digest('hex'),
      conclusions: [
        'Four recorded schema-configuration failures, one other HTTP 400, one HTTP 503, three without retained diagnostic category.',
        'Schema enum/format compatibility was corrected in the intermediate delivery; no fresh provider call was made to reconfirm it.',
        'HTTP 503 is provider-unavailable evidence, not proof of a permanent outage. Exact cause of the first three failures cannot be reconstructed from the retained redacted evidence.',
        'UNCERTAIN is conservative reservation accounting, not a claim that all nine calls were billed. No refunds, reconciliation, deletions or approval resets were performed.',
      ],
    };
    await fs.writeFile(
      path.resolve(
        __dirname,
        '../../docs/testing/results/phase42-uncertain-offline-audit.json',
      ),
      JSON.stringify(report, null, 2),
    );
    console.log(
      JSON.stringify({ categories, usage, generationRequestsMade: 0 }),
    );
  } finally {
    await db.query('ROLLBACK').catch(() => {});
    await db.end();
  }
})().catch(() => {
  console.error(
    'Offline ledger audit incomplete; no sensitive details emitted.',
  );
  process.exitCode = 1;
});
