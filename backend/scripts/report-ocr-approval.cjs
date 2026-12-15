// Read-only aggregate of the owner's bounded synthetic approval; never exports documents or identities.
const { Client } = require('pg'),
  fs = require('node:fs/promises'),
  path = require('node:path');
(async () => {
  const db = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await db.connect();
  try {
    const { rows } = await db.query(
      'SELECT status,count(*)::int AS requests,sum(COALESCE(actual_amount,reserved_amount))::text AS accounted_usd,sum(actual_amount)::text AS measured_standard_rate_usd,sum(input_tokens)::text AS input_tokens,sum(output_tokens)::text AS output_tokens FROM ocr_ai_usage WHERE approval_reference=$1 GROUP BY status ORDER BY status',
      ['owner-20261215-ocr-synthetic-025'],
    );
    const report = {
      approval: {
        maximumUsd: '0.25',
        maximumRequests: 20,
        syntheticOnly: true,
      },
      usage: rows,
      timestamp: new Date().toISOString(),
      limitations: [
        'Aggregate includes retained failed/uncertain admissions across pricing versions. Unknown delivery retains worst-case reservation.',
        'Token-based standard-rate estimates are not provider invoice reconciliation. No real student documents authorized.',
      ],
    };
    await fs.writeFile(
      path.resolve(
        __dirname,
        '../../docs/testing/results/phase42-approval-ledger.json',
      ),
      JSON.stringify(report, null, 2),
    );
    console.log(JSON.stringify(report));
  } finally {
    await db.end();
  }
})().catch(() => {
  console.error(
    'Read-only approval aggregation failed; no sensitive details emitted.',
  );
  process.exitCode = 1;
});
