// Read-only ledger evidence. No provider request, settlement or budget reset.
const { Client } = require('pg'),
  fs = require('node:fs/promises'),
  path = require('node:path'),
  crypto = require('node:crypto');
(async () => {
  const db = new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectionTimeoutMillis: 5000,
  });
  await db.connect();
  try {
    await db.query('BEGIN READ ONLY');
    await db.query("SET LOCAL statement_timeout='5s'");
    const historical = JSON.parse(
      await fs.readFile(
        path.join(
          __dirname,
          '../../docs/testing/results/phase42-uncertain-offline-audit.json',
        ),
        'utf8',
      ),
    );
    const old = (
      await db.query(
        'SELECT * FROM ocr_ai_usage WHERE approval_reference=$1 ORDER BY id',
        ['owner-20261215-ocr-synthetic-025'],
      )
    ).rows;
    const fingerprint = crypto
      .createHash('sha256')
      .update(JSON.stringify(old))
      .digest('hex');
    if (fingerprint !== historical.ledgerSha256)
      throw Error('Historical ledger differs; investigate without mutating it');
    const usage = (
      await db.query(
        'SELECT status,count(*)::int AS requests,sum(COALESCE(actual_amount,reserved_amount))::text AS accounted_usd,sum(actual_amount)::text AS measured_standard_rate_usd,sum(input_tokens)::text AS input_tokens,sum(output_tokens)::text AS output_tokens FROM ocr_ai_usage WHERE approval_reference=$1 GROUP BY status ORDER BY status',
        ['owner-20261215-phase43-040'],
      )
    ).rows;
    const total = (
      await db.query(
        'SELECT count(*)::int AS requests,COALESCE(sum(COALESCE(actual_amount,reserved_amount)),0)::text AS accounted_usd FROM ocr_ai_usage WHERE approval_reference=$1',
        ['owner-20261215-phase43-040'],
      )
    ).rows[0];
    if (total.requests > 100 || Number(total.accounted_usd) > 0.4)
      throw Error('Approval exceeded');
    const report = {
      approval: {
        reference: 'owner-20261215-phase43-040',
        additionalMaximumUsd: '0.40',
        maximumGenerationRequests: 100,
        syntheticOnly: true,
      },
      historicalLedgerUnchanged: true,
      historicalLedgerSha256: fingerprint,
      total,
      usage,
      source: 'Persistent local PostgreSQL ledger; read only',
      pricing: {
        inputUsdPerMillion: '0.30',
        outputUsdPerMillion: '2.50',
        model: 'gemini-3.5-flash-lite',
        source: 'https://ai.google.dev/gemini-api/docs/pricing',
        reviewed: '2026-12-15',
      },
      limitations: [
        'Standard-rate estimate, not an invoice or proof of billed/free project tier.',
        'HTTP 503 retains its maximum uncertain reservation; no automatic refund or retry.',
        'Generation limited to disposable synthetic accounts. Normal owner real-document application remains local-only.',
        'No automatic import of unconfirmed suggestions; sparse scalar readings are not Gemini table/nested-record accuracy.',
      ],
    };
    await fs.writeFile(
      path.join(
        __dirname,
        '../../docs/testing/results/phase43-gemini-ledger.json',
      ),
      JSON.stringify(report, null, 2),
    );
    console.log(
      JSON.stringify({ historicalLedgerUnchanged: true, total, usage }),
    );
  } finally {
    await db.query('ROLLBACK');
    await db.end();
  }
})().catch(() => {
  console.error(
    'Read-only Phase 4.3 ledger report incomplete; no secrets emitted',
  );
  process.exitCode = 1;
});
