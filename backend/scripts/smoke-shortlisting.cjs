// Local integration checks. Fictional rules and disposable users are removed in finally.
const { Client } = require('pg');
const bcrypt = require('bcrypt');
const { randomUUID } = require('crypto');
const fs = require('fs');
const assert = require('node:assert/strict');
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
  await db.connect();
  const ids = [],
    rules = [];
  let checks = 0;
  const ok = (condition) => {
    assert.ok(condition, `Check ${checks + 1} failed`);
    checks++;
  };
  const password = randomUUID() + 'Aa1!';
  const suffix = randomUUID();
  async function call(path, token, body, status = 200, method) {
    const r = await fetch('http://localhost:4000/api/v1' + path, {
      method: method || (body === undefined ? 'GET' : 'POST'),
      headers: {
        'content-type': 'application/json',
        Origin: 'http://localhost:3000',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await r.json();
    assert.equal(r.status, status, JSON.stringify(data));
    checks++;
    return data;
  }
  try {
    await db.query(
      fs
        .readFileSync('scripts/migrations/20261210-eligibility.sql', 'utf8')
        .replace(/^\uFEFF/, ''),
    );
    await db.query(
      fs.readFileSync('scripts/migrations/20261210-shortlisting.sql', 'utf8'),
    );
    const tokens = {};
    for (const role of ['student', 'consultant', 'admin']) {
      const id = randomUUID();
      ids.push(id);
      const email = `eligibility-${role}-${suffix}@example.invalid`;
      await db.query(
        'INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isPhoneVerified","isActive",plan) VALUES($1,$2,$3,$4,$5,$6,$7,true,true,true,$8)',
        [
          id,
          'Synthetic',
          'Test',
          email,
          await bcrypt.hash(password, 10),
          role,
          'local',
          'free',
        ],
      );
      const login = await call('/auth/login', null, { email, password });
      tokens[role] = login.accessToken;
      ok(!!tokens[role]);
    }
    const student = ids[0];
    await db.query(
      'INSERT INTO student_profiles("userId","degreeName","gpaOrPercentage","gradingScale","englishTestType","englishScore","testDate","annualBudgetInr") VALUES($1,$2,70,$3,$4,7,$5,200)',
      [
        student,
        'Synthetic qualification',
        'percentage',
        'IELTS',
        new Date().toISOString().slice(0, 10),
      ],
    );
    const day = new Date().toISOString().slice(0, 10),
      future = new Date(Date.now() + 86400000 * 365).toISOString().slice(0, 10);
    const rule = {
      country: 'DE',
      institution: 'SYNTHETIC TEST ' + suffix,
      programme: 'Fictional programme',
      intakeDate: future,
      verifiedOn: day,
      validUntil: future,
      sources: [
        {
          url: 'https://example.com/fictional',
          description: 'Synthetic test evidence only',
        },
      ],
      criteria: {
        acceptedQualifications: ['Synthetic qualification'],
        gradingScale: 'percentage',
        minimumAcademicScore: 60,
        englishTests: [
          { type: 'IELTS', minimumScore: 6, maximumAgeMonths: 24 },
        ],
        annualTuitionInr: 100,
        annualLivingInr: 50,
        otherAnnualCostsInr: 0,
        budgetExplanation: 'Fictional unit test costs only',
        additionalRequirements: [],
      },
    };
    await call('/eligibility/rules', tokens.student, rule, 403);
    await call(
      '/eligibility/rule-management?country=DE',
      tokens.student,
      undefined,
      403,
    );
    await call('/eligibility/rules?country=IE', tokens.student, undefined, 400);
    await call('/eligibility/rules?country=DE', null, undefined, 401);
    const pending = await call(
      '/eligibility/assessments',
      tokens.student,
      { country: 'DE' },
      201,
    );
    ok(pending.result.outcome === 'rules_pending');
    const v1 = await call('/eligibility/rules', tokens.consultant, rule, 201);
    rules.push(v1.id);
    await call(
      '/eligibility/rules/' + v1.id + '/publish',
      tokens.consultant,
      { sourcesVerified: true },
      403,
    );
    await call(
      '/eligibility/rules/' + v1.id + '/publish',
      tokens.admin,
      { sourcesVerified: false },
      400,
    );
    ok(
      !(await call('/eligibility/rules?country=DE', tokens.student)).items.some(
        (r) => r.id === v1.id,
      ),
    );
    await call(
      '/eligibility/assessments',
      tokens.student,
      { country: 'DE', ruleSetId: v1.id },
      404,
    );
    await call(
      '/eligibility/rules/' + v1.id + '/publish',
      tokens.admin,
      { sourcesVerified: true },
      201,
    );
    await call(
      '/eligibility/assessments',
      tokens.student,
      { country: 'CA', ruleSetId: v1.id },
      400,
    );
    const assessment = await call(
      '/eligibility/assessments',
      tokens.student,
      { country: 'DE', ruleSetId: v1.id },
      201,
    );
    ok(assessment.result.outcome === 'requirements_met');
    await call('/shortlisting/catalogue?country=DE', null, undefined, 401);
    await call(
      '/shortlisting/catalogue?country=IE',
      tokens.student,
      undefined,
      400,
    );
    await call(
      '/shortlisting/saved',
      tokens.student,
      { ruleSetId: randomUUID(), userId: ids[1] },
      400,
    );
    await call(
      '/shortlisting/saved',
      tokens.student,
      { ruleSetId: randomUUID() },
      404,
    );
    const catalogue = await call(
      '/shortlisting/catalogue?country=DE&search=' + suffix,
      tokens.student,
    );
    ok(
      catalogue.items.length === 1 &&
        catalogue.items[0].assessment.outcome === 'requirements_met',
    );
    ok(
      (
        await call(
          '/shortlisting/catalogue?country=DE&search=%25',
          tokens.student,
        )
      ).items.length === 0,
    );
    const duplicate = await Promise.all([
      call('/shortlisting/saved', tokens.student, { ruleSetId: v1.id }, 201),
      call('/shortlisting/saved', tokens.student, { ruleSetId: v1.id }, 201),
    ]);
    ok(duplicate[0].id === duplicate[1].id);
    const firstSaved = duplicate[0];
    ok((await call('/shortlisting/saved', tokens.student)).length === 1);
    const second = await call(
      '/eligibility/rules',
      tokens.consultant,
      { ...rule, country: 'CA' },
      201,
    );
    await call(
      '/eligibility/rules/' + second.id + '/publish',
      tokens.admin,
      { sourcesVerified: true },
      201,
    );
    const secondSaved = await call(
      '/shortlisting/saved',
      tokens.student,
      { ruleSetId: second.id },
      201,
    );
    await call(
      '/shortlisting/compare',
      tokens.consultant,
      { ids: [firstSaved.id, secondSaved.id] },
      404,
    );
    await call(
      '/shortlisting/saved/' + firstSaved.id,
      tokens.consultant,
      undefined,
      404,
      'DELETE',
    );
    await call(
      '/shortlisting/compare',
      tokens.student,
      { ids: [firstSaved.id, firstSaved.id] },
      400,
    );
    await call(
      '/shortlisting/compare',
      tokens.student,
      { ids: [firstSaved.id] },
      400,
    );
    const compared = await call(
      '/shortlisting/compare',
      tokens.student,
      { ids: [secondSaved.id, firstSaved.id] },
      201,
    );
    ok(
      compared.length === 2 &&
        compared[0].programme.country === 'CA' &&
        compared[1].programme.country === 'DE',
    );
    const beforeCount = Number(
      (
        await db.query(
          'SELECT count(*) FROM eligibility_assessments WHERE "userId"=$1',
          [student],
        )
      ).rows[0].count,
    );
    await call(
      '/shortlisting/catalogue?country=CA&search=' + suffix,
      tokens.student,
    );
    ok(
      Number(
        (
          await db.query(
            'SELECT count(*) FROM eligibility_assessments WHERE "userId"=$1',
            [student],
          )
        ).rows[0].count,
      ) === beforeCount,
    );

    const versions = await Promise.all([
      call('/eligibility/rules', tokens.consultant, rule, 201),
      call('/eligibility/rules', tokens.consultant, rule, 201),
    ]);
    versions.forEach((r) => rules.push(r.id));
    ok(new Set(versions.map((r) => r.version)).size === 2);
    const newest = versions.sort((a, b) => b.version - a.version)[0];
    await call(
      '/eligibility/rules/' + newest.id + '/publish',
      tokens.admin,
      { sourcesVerified: true },
      201,
    );
    await call(
      '/eligibility/rules/' + versions[1].id + '/publish',
      tokens.admin,
      { sourcesVerified: true },
      409,
    );
    await call(
      '/eligibility/assessments',
      tokens.student,
      { country: 'DE', ruleSetId: v1.id },
      404,
    );
    await db.query(
      'UPDATE student_profiles SET "gpaOrPercentage"=10 WHERE "userId"=$1',
      [student],
    );
    const history = await call('/eligibility/assessments', tokens.student);
    ok(
      Number(
        history.find((a) => a.id === assessment.id).profileSnapshot
          .gpaOrPercentage,
      ) === 70,
    );
    ok(
      !(await call('/eligibility/assessments', tokens.consultant)).some(
        (a) => a.id === assessment.id,
      ),
    );
    const gap = await call(
      '/eligibility/assessments',
      tokens.student,
      { country: 'DE', ruleSetId: newest.id },
      201,
    );
    ok(gap.result.outcome === 'gaps_found');
    const updated = await call('/shortlisting/saved', tokens.student);
    const changed = updated.find((item) => item.id === firstSaved.id);
    ok(
      changed.versionChanged &&
        changed.savedVersion === 1 &&
        changed.programme.id === newest.id &&
        changed.assessment.outcome === 'gaps_found',
    );
    const original = (
      await db.query(
        'SELECT "savedRule" FROM programme_shortlists WHERE id=$1',
        [firstSaved.id],
      )
    ).rows[0].savedRule;
    ok(original.version === 1);
    // Enforce the per-user cap without publishing dozens of fictional programmes.
    await db.query(
      `INSERT INTO programme_shortlists("userId","scopeKey","savedRuleId","savedRule") SELECT $1,md5($2::text||n::text),$3,$4::jsonb FROM generate_series(1,48) n`,
      [student, suffix, v1.id, JSON.stringify(original)],
    );
    const third = await call(
      '/eligibility/rules',
      tokens.consultant,
      { ...rule, country: 'AU' },
      201,
    );
    await call(
      '/eligibility/rules/' + third.id + '/publish',
      tokens.admin,
      { sourcesVerified: true },
      201,
    );
    await call(
      '/shortlisting/saved',
      tokens.student,
      { ruleSetId: third.id },
      400,
    );
    ok(
      (
        await call(
          '/shortlisting/saved',
          tokens.student,
          { ruleSetId: newest.id },
          201,
        )
      ).id === firstSaved.id,
    );

    await call(
      '/eligibility/rules/' + newest.id + '/retire',
      tokens.admin,
      {},
      201,
    );
    const unavailable = (
      await call('/shortlisting/saved', tokens.student)
    ).find((item) => item.id === firstSaved.id);
    ok(
      unavailable.availability === 'unavailable' &&
        unavailable.assessment.outcome === 'rules_pending' &&
        unavailable.programme.version === 1,
    );
    await call(
      '/shortlisting/saved',
      tokens.student,
      { ruleSetId: newest.id },
      404,
    );
    await call(
      '/shortlisting/saved/' + firstSaved.id,
      tokens.student,
      undefined,
      200,
      'DELETE',
    );
    await call(
      '/shortlisting/saved/' + firstSaved.id,
      tokens.student,
      undefined,
      404,
      'DELETE',
    );
    await call(
      '/shortlisting/compare',
      tokens.student,
      { ids: [firstSaved.id, secondSaved.id] },
      404,
    );
    console.log(
      `Shortlisting + eligibility integration: ${checks} checks passed`,
    );
  } finally {
    if (ids.length) {
      await db.query(
        'DELETE FROM eligibility_rule_sets WHERE "createdBy"=ANY($1::uuid[])',
        [ids],
      );
      await db.query('DELETE FROM users WHERE id=ANY($1::uuid[])', [ids]);
    }
    await db.end();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
