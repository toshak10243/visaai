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
  async function call(path, token, body, status = 200) {
    const r = await fetch('http://localhost:4000/api/v1' + path, {
      method: body === undefined ? 'GET' : 'POST',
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
      Number(history.find((a) => a.id === assessment.id).profileSnapshot
        .gpaOrPercentage) === 70,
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
    await call(
      '/eligibility/rules/' + newest.id + '/retire',
      tokens.admin,
      {},
      201,
    );
    console.log(`Eligibility integration: ${checks} checks passed`);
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
