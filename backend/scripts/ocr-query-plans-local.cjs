// Synthetic temporary tables only: no application records or production schema changes.
const { Client } = require('pg'),
  fs = require('node:fs/promises'),
  path = require('node:path');
(async () => {
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost')
  )
    throw Error('Local development database required');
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
    await db.query('BEGIN');
    await db.query("SET LOCAL statement_timeout='10s'");
    await db.query("SET LOCAL lock_timeout='2s'");
    await db.query(
      'CREATE TEMP TABLE phase43_results(id uuid,owner_id uuid,created_at timestamptz) ON COMMIT DROP',
    );
    await db.query(
      "INSERT INTO phase43_results SELECT md5(i::text)::uuid,md5((i%10000)::text)::uuid,now()-i*interval '1 second' FROM generate_series(1,50000)i",
    );
    await db.query(
      'CREATE INDEX ON phase43_results(owner_id,created_at DESC,id DESC)',
    );
    await db.query(
      'CREATE TEMP TABLE phase43_jobs(id uuid,owner_id uuid,status text,created_at timestamptz,next_attempt_at timestamptz,locked_at timestamptz,attempts int,cancel_requested boolean) ON COMMIT DROP',
    );
    await db.query(
      "INSERT INTO phase43_jobs SELECT md5(i::text)::uuid,md5((i%10000)::text)::uuid,CASE WHEN i%10=0 THEN 'pending' ELSE 'succeeded' END,now()-i*interval '1 second',now()-interval '1 minute',NULL,0,false FROM generate_series(1,50000)i",
    );
    await db.query('CREATE INDEX ON phase43_jobs(owner_id,created_at DESC)');
    await db.query(
      "CREATE INDEX ON phase43_jobs(created_at,id) WHERE status IN('pending','processing')",
    );
    await db.query('ANALYZE phase43_results');
    await db.query('ANALYZE phase43_jobs');
    const cases = [
      [
        'owner-history',
        "SELECT id FROM phase43_results WHERE owner_id=md5('42')::uuid ORDER BY created_at DESC,id DESC LIMIT 20",
      ],
      [
        'owner-jobs',
        "SELECT id,status FROM phase43_jobs WHERE owner_id=md5('42')::uuid ORDER BY created_at DESC LIMIT 20",
      ],
      [
        'ready-queue',
        "SELECT id FROM phase43_jobs WHERE cancel_requested=false AND attempts<3 AND status='pending' AND next_attempt_at<=now() ORDER BY created_at,id FOR UPDATE SKIP LOCKED LIMIT 1",
      ],
    ];
    const results = [];
    function summarize(node) {
      return {
        node: node['Node Type'],
        rows: node['Actual Rows'],
        loops: node['Actual Loops'],
        sharedHitBlocks: node['Shared Hit Blocks'] || 0,
        localHitBlocks: node['Local Hit Blocks'] || 0,
        children: (node.Plans || []).map(summarize),
      };
    }
    for (const [label, sql] of cases) {
      const r = await db.query('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) ' + sql);
      const p = r.rows[0]['QUERY PLAN'][0];
      results.push({
        label,
        planningMs: p['Planning Time'],
        executionMs: p['Execution Time'],
        plan: summarize(p.Plan),
      });
    }
    // Real lock contention, separately bounded; temporary tables cannot be shared across connections.
    const report = {
      syntheticRowsPerTable: 50000,
      syntheticOwners: 10000,
      results,
      sourceRecordsChanged: false,
      limitations: [
        'Temporary synthetic distributions and copied query shapes, not representative production data or cluster capacity.',
        'No 10,000-concurrent-user load or multi-host lock/recovery proof.',
        'Actual source-database query plans remain a separate owner/staging acceptance gate.',
      ],
    };
    await fs.writeFile(
      path.join(
        __dirname,
        '../../docs/testing/results/phase43-synthetic-query-plans.json',
      ),
      JSON.stringify(report, null, 2),
    );
    console.log(
      JSON.stringify({
        cases: results.map((r) => ({
          label: r.label,
          executionMs: r.executionMs,
        })),
        syntheticRowsPerTable: 50000,
        sourceRecordsChanged: false,
      }),
    );
  } finally {
    await db.query('ROLLBACK');
    await db.end();
  }
})().catch(() => {
  console.error(
    'Synthetic query-plan check failed; no SQL values or credentials logged',
  );
  process.exitCode = 1;
});
