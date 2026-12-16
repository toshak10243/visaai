// Explicit local-only migration/catalogue installer. No emails, paid APIs or scraping.
const { Client } = require('pg'),
  fs = require('fs'),
  path = require('path');
async function main() {
  if (
    !['localhost', '127.0.0.1', '::1'].includes(
      process.env.DB_HOST || 'localhost',
    ) ||
    process.env.NODE_ENV === 'production'
  )
    throw Error('Local development database required');
  const c = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await c.connect();
  try {
    await c.query(
      fs.readFileSync(
        path.join(__dirname, 'migrations/20261216-discovery.sql'),
        'utf8',
      ),
    );
    await c.query(
      fs.readFileSync(
        path.join(__dirname, 'migrations/20261216-discovery-expansion.sql'),
        'utf8',
      ),
    );
    await c.query(
      fs.readFileSync(
        path.join(__dirname, 'migrations/20261216-discovery-maintenance.sql'),
        'utf8',
      ),
    );
    if (process.argv.includes('--catalogue')) {
      const {
        validateFacts,
        safeLink,
      } = require('../dist/modules/discovery/discovery.model');
      const records = JSON.parse(
        fs.readFileSync(
          path.join(
            __dirname,
            '../../docs/catalogue/initial-official-programmes.json',
          ),
          'utf8',
        ),
      );
      if (process.argv.includes('--expanded'))
        records.push(
          ...JSON.parse(
            fs.readFileSync(
              path.join(
                __dirname,
                '../../docs/catalogue/expanded-official-programmes.json',
              ),
              'utf8',
            ),
          ),
        );
      let added = 0;
      const installedIds = [];
      // Repository-curated public data installation is a DB-operator action, not a forged admin login.
      await c.query('BEGIN');
      try {
        await c.query(
          "SELECT pg_advisory_xact_lock(hashtextextended('discovery-bootstrap',0))",
        );
        for (const r of records) {
          validateFacts(r.facts);
          safeLink(r.university.website);
          await c.query(
            'SELECT pg_advisory_xact_lock(hashtextextended($1,0))',
            ['catalogue-university:' + r.university.slug],
          );
          await c.query(
            'SELECT pg_advisory_xact_lock(hashtextextended($1,0))',
            ['catalogue:' + r.slug],
          );
          const old = (
            await c.query(
              'SELECT id,revision,facts,campus_id,state FROM discovery_programmes WHERE slug=$1 FOR UPDATE',
              [r.slug],
            )
          ).rows[0];
          // An operator may refresh only untouched repository-owned revision 1.
          // Staff edits, published subsequent revisions and archived records are never overwritten.
          if (
            old &&
            (!process.argv.includes('--refresh-reviewed') ||
              old.revision !== 1 ||
              old.state !== 'published')
          )
            continue;
          if (
            old &&
            !(
              await c.query(
                `SELECT 1 FROM audit_logs WHERE action='catalogue.repository_install' AND "resourceId"=$1 LIMIT 1`,
                [old.id],
              )
            ).rowCount
          )
            continue;
          const u = (
            await c.query(
              `INSERT INTO discovery_universities(slug,name,country,website)VALUES($1,$2,$3,$4)ON CONFLICT(slug)DO UPDATE SET slug=excluded.slug RETURNING id`,
              [
                r.university.slug,
                r.university.name,
                r.university.country,
                r.university.website,
              ],
            )
          ).rows[0];
          const campus = (
            await c.query(
              `INSERT INTO discovery_campuses(university_id,name,city)VALUES($1,$2,$3)ON CONFLICT(university_id,name)DO UPDATE SET name=excluded.name RETURNING id`,
              [u.id, r.campus.name, r.campus.city],
            )
          ).rows[0];
          if (old) {
            if (
              old.campus_id === campus.id &&
              require('util').isDeepStrictEqual(old.facts, r.facts)
            )
              continue;
            await c.query(
              'UPDATE discovery_programmes SET campus_id=$2,facts=$3,revision=revision+1,updated_at=now() WHERE id=$1',
              [old.id, campus.id, JSON.stringify(r.facts)],
            );
            await c.query(
              "INSERT INTO discovery_revisions(programme_id,revision,facts,state)VALUES($1,2,$2,'published')",
              [old.id, JSON.stringify(r.facts)],
            );
            await c.query(
              `INSERT INTO audit_logs(action,"resourceType","resourceId",details)VALUES('catalogue.repository_source_correction','programme_discovery',$1,$2)`,
              [
                old.id,
                JSON.stringify({
                  source: 'Reviewed official public source correction',
                  revision: 2,
                  verifiedOn: r.facts.verifiedOn,
                }),
              ],
            );
            installedIds.push(old.id);
            added++;
            continue;
          }
          const p = (
            await c.query(
              `INSERT INTO discovery_programmes(slug,campus_id,title,level,subject,facts,state)VALUES($1,$2,$3,$4,$5,$6,'published')RETURNING id`,
              [
                r.slug,
                campus.id,
                r.facts.title,
                r.facts.level,
                r.facts.subject,
                JSON.stringify(r.facts),
              ],
            )
          ).rows[0];
          await c.query(
            "INSERT INTO discovery_revisions(programme_id,revision,facts,state)VALUES($1,1,$2,'published')",
            [p.id, JSON.stringify(r.facts)],
          );
          await c.query(
            `INSERT INTO audit_logs(action,"resourceType","resourceId",details)VALUES('catalogue.repository_install','programme_discovery',$1,$2)`,
            [
              p.id,
              JSON.stringify({
                source: 'Repository-reviewed initial public source notes',
                verifiedOn: r.facts.verifiedOn,
              }),
            ],
          );
          added++;
          installedIds.push(p.id);
        }
        if (added)
          await c.query(
            "INSERT INTO discovery_imports(format,record_count,digest,programme_ids)VALUES('repository',$1,$2,$3)",
            [
              added,
              require('crypto')
                .createHash('sha256')
                .update(JSON.stringify(records))
                .digest('hex'),
              JSON.stringify(installedIds),
            ],
          );
        await c.query('COMMIT');
      } catch (e) {
        await c.query('ROLLBACK');
        throw e;
      }
      console.log(
        JSON.stringify({
          schemaReady: true,
          officialRecordsAdded: added,
          coverage: (
            await c.query(
              `SELECT u.country,count(DISTINCT u.id)::int AS universities,count(*)::int AS programmes FROM discovery_programmes p JOIN discovery_campuses c ON c.id=p.campus_id JOIN discovery_universities u ON u.id=c.university_id WHERE p.state='published' GROUP BY u.country ORDER BY u.country`,
            )
          ).rows,
        }),
      );
    } else
      console.log(
        'Discovery schema ready; existing students and documents preserved.',
      );
  } finally {
    await c.end();
  }
}
main().catch(() => {
  console.error(
    'Discovery setup failed; inspect configuration and sanitized local diagnostics.',
  );
  process.exitCode = 1;
});
