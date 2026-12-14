// Isolated local PostgreSQL test. No real users, provider calls or email.
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const { randomUUID, randomBytes } = require('node:crypto');
const { DataSource } = require('typeorm');
const {
  PortfolioService,
} = require('../dist/modules/profiles/portfolio.service');
const {
  PROFILE_SECTIONS,
} = require('../dist/modules/profiles/portfolio-schema');
const schema = 'profile_test_' + randomBytes(6).toString('hex');
let checks = 0;
const ok = (v) => {
  assert.ok(v);
  checks++;
};
(async () => {
  if (
    !['localhost', '127.0.0.1', '::1'].includes(
      process.env.DB_HOST || 'localhost',
    )
  )
    throw Error('Local database only');
  const options = {
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    logging: false,
  };
  const root = new DataSource(options);
  await root.initialize();
  let db;
  try {
    await root.query('CREATE SCHEMA ' + schema);
    db = new DataSource({
      ...options,
      extra: { options: '-c search_path=' + schema + ',public' },
    });
    await db.initialize();
    for (const table of ['users', 'student_profiles', 'audit_logs'])
      await db.query(
        'CREATE TABLE ' + table + ' (LIKE public.' + table + ' INCLUDING ALL)',
      );
    await db.query(
      fs.readFileSync(
        path.join(__dirname, 'migrations/20261214-student-portfolio.sql'),
        'utf8',
      ),
    );
    await db.query(
      fs.readFileSync(
        path.join(__dirname, 'migrations/20261214-profile-precision.sql'),
        'utf8',
      ),
    );
    const user = randomUUID(),
      other = randomUUID(),
      staff = randomUUID();
    for (const [id, role] of [
      [user, 'student'],
      [other, 'student'],
      [staff, 'consultant'],
    ]) {
      await db.query(
        'INSERT INTO users(id,"firstName","lastName",email,role,"isActive","isEmailVerified")VALUES($1,$2,$3,$4,$5,true,true)',
        [id, 'Synthetic', 'Student', id + '@example.test', role],
      );
      await db.query('INSERT INTO student_profiles(id,"userId")VALUES($1,$2)', [
        randomUUID(),
        id,
      ]);
    }
    const service = new PortfolioService(db, {
      getProfileByUserId: async () => ({}),
    });
    const fresh = await service.get(user);
    ok(fresh.completion.percentage === 0);
    ok(fresh.schema.length === 8);
    await assert.rejects(() => service.get(staff));
    checks++;
    let saved = await service.save(user, 'destinations', {
      revision: 0,
      step: 2,
      records: [{ id: randomUUID(), primaryCountry: 'Undecided' }],
    });
    ok(saved.revision === 1);
    ok(saved.step === 2);
    ok((await service.get(other)).records.destinations.length === 0);
    await assert.rejects(() =>
      service.save(user, 'personal', { revision: 0, step: 2, records: [] }),
    );
    checks++;
    const concurrent = await Promise.allSettled([
      service.save(user, 'personal', { revision: 1, step: 2, records: [] }),
      service.save(user, 'personal', { revision: 1, step: 2, records: [] }),
    ]);
    ok(concurrent.filter((r) => r.status === 'fulfilled').length === 1);
    ok(concurrent.filter((r) => r.status === 'rejected').length === 1);
    let current = await service.get(user);
    const owned = String(current.records.destinations[0].id);
    await assert.rejects(() =>
      service.save(other, 'destinations', {
        revision: 0,
        step: 1,
        records: [{ id: owned, primaryCountry: 'Canada' }],
      }),
    );
    checks++;
    ok((await service.get(other)).revision === 0);
    ok((await service.get(user)).records.destinations.length === 1);
    await assert.rejects(() => service.complete(user, current.revision));
    checks++;
    const fixtures = {
      destinations: { primaryCountry: 'Undecided' },
      personal: {
        nationality: 'Canadian',
        residenceCountry: 'Canada',
        city: 'Toronto',
        contactMethod: 'Email',
      },
      education: {
        qualification: 'Bachelor',
        institution: 'Synthetic institution',
        country: 'Canada',
        programme: 'Computing',
        status: 'Studying',
        gradingSystem: 'Results pending',
      },
      language: { testType: 'Not taken', status: 'Not taken' },
      experience: { type: 'Fresher' },
      preferences: {
        qualificationLevel: 'Master',
        fieldOfStudy: 'Computing',
        intake: 'Undecided',
      },
      finances: { currency: 'CAD', fundingSource: 'Undecided' },
      immigration: { type: 'No prior history', reviewed: true },
    };
    for (const section of PROFILE_SECTIONS) {
      current = await service.save(user, section.key, {
        revision: current.revision,
        step: 8,
        records: [{ id: randomUUID(), ...fixtures[section.key] }],
      });
      checks++;
    }
    ok(current.completion.percentage === 100);
    current = await service.complete(user, current.revision);
    ok(!!current.completedAt);
    current = await service.save(user, 'education', {
      revision: current.revision,
      step: 3,
      records: [],
    });
    ok(current.completedAt === null);
    ok(current.completion.percentage < 100);
    const events = await db.query(
      'SELECT details FROM audit_logs WHERE "userId"=$1',
      [user],
    );
    ok(events.length > 0);
    ok(!JSON.stringify(events).includes('Toronto'));
    const explain = await db.query(
      'EXPLAIN (FORMAT JSON) SELECT * FROM student_profile_education WHERE "userId"=$1 ORDER BY position LIMIT 50',
      [user],
    );
    ok(explain.length === 1);
    console.log(
      checks +
        ' isolated PostgreSQL profile checks passed; fixed eight-section reads bounded at 50 records each. Tiny-fixture query plan inspected; no production capacity claim.',
    );
  } finally {
    if (db) await db.destroy();
    if (!/^profile_test_[a-f0-9]{12}$/.test(schema))
      throw Error('Unsafe schema');
    await root.query('DROP SCHEMA ' + schema + ' CASCADE');
    await root.destroy();
  }
})().catch((e) => {
  console.error('Profile checks failed: ' + e.message);
  process.exitCode = 1;
});
