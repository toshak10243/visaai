// Explicit local operator curation: compare-and-swap public facts, immutable history, no account changes.
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
const { isDeepStrictEqual: equal } = require('util');
const { validateFacts } = require('../dist/modules/discovery/discovery.model');
async function main() {
  if (
    process.env.NODE_ENV === 'production' ||
    !['localhost', '127.0.0.1', '::1'].includes(
      process.env.DB_HOST || 'localhost',
    )
  )
    throw Error('Local only');
  const records = JSON.parse(
    fs.readFileSync(
      path.join(
        __dirname,
        '../../docs/catalogue/phase52-reviewed-updates.json',
      ),
      'utf8',
    ),
  );
  const c = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await c.connect();
  let updated = 0,
    skipped = 0;
  try {
    await c.query('BEGIN');
    await c.query(
      "SELECT pg_advisory_xact_lock(hashtextextended('discovery-bootstrap',0))",
    );
    for (const r of records) {
      validateFacts(r.facts);
      await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
        'catalogue:' + r.slug,
      ]);
      const p = (
        await c.query(
          'SELECT p.*,c.name AS campus_name,c.city,c.university_id FROM discovery_programmes p JOIN discovery_campuses c ON c.id=p.campus_id WHERE p.slug=$1 FOR UPDATE OF p',
          [r.slug],
        )
      ).rows[0];
      if (!p || p.state !== 'published')
        throw Error('Published record missing/conflicted');
      if (
        equal(p.facts, r.facts) &&
        p.campus_name === r.campus.name &&
        p.city === r.campus.city
      ) {
        skipped++;
        continue;
      }
      if (
        !equal(p.facts, r.expectedFacts) ||
        p.campus_name !== r.expectedCampus.name ||
        p.city !== r.expectedCampus.city
      )
        throw Error(
          'Reviewed base differs: staff changes require manual reconciliation',
        );
      if (
        !(
          await c.query(
            'SELECT 1 FROM audit_logs WHERE "resourceId"=$1 AND action=$2',
            [p.id, 'catalogue.repository_install'],
          )
        ).rowCount
      )
        throw Error('Not a repository-installed record');
      let campus = p.campus_id;
      if (p.campus_name !== r.campus.name || p.city !== r.campus.city) {
        campus = (
          await c.query(
            'INSERT INTO discovery_campuses(university_id,name,city)VALUES($1,$2,$3) ON CONFLICT(university_id,name) DO UPDATE SET name=excluded.name RETURNING id,city',
            [p.university_id, r.campus.name, r.campus.city],
          )
        ).rows[0];
        if (campus.city !== r.campus.city)
          throw Error('Campus metadata conflict');
        campus = campus.id;
      }
      const revision = p.revision + 1;
      await c.query(
        'UPDATE discovery_programmes SET facts=$2,campus_id=$3,revision=$4,updated_at=now() WHERE id=$1',
        [p.id, JSON.stringify(r.facts), campus, revision],
      );
      await c.query(
        "INSERT INTO discovery_revisions(programme_id,revision,facts,state)VALUES($1,$2,$3,'published')",
        [p.id, revision, JSON.stringify(r.facts)],
      );
      await c.query(
        'INSERT INTO audit_logs(action,"resourceType","resourceId",details)VALUES($1,$2,$3,$4)',
        [
          'catalogue.repository_phase52_review',
          'programme_discovery',
          p.id,
          JSON.stringify({
            revision,
            source:
              'Explicit official-source review; no automatic verification renewal',
            verifiedOn: r.facts.verifiedOn,
          }),
        ],
      );
      updated++;
    }
    await c.query('COMMIT');
    console.log(JSON.stringify({ updated, skipped, studentRecordsChanged: 0 }));
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    await c.end();
  }
}
main().catch((e) => {
  console.error(
    'Reviewed catalogue update failed: ' + String(e.message).slice(0, 160),
  );
  process.exitCode = 1;
});
