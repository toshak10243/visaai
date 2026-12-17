// Real PostgreSQL isolation/concurrency checks. No real emails are sent.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID, randomBytes } = require('node:crypto');
const { DataSource } = require('typeorm');
const { ConfigService } = require('@nestjs/config');
const { JwtService } = require('@nestjs/jwt');
const { AuthSecurityService } = require('../dist/auth/auth-security.service');
const { AuthService } = require('../dist/auth/auth.service');
const { UsersService } = require('../dist/modules/users/users.service');
const { User } = require('../dist/modules/users/entities/user.entity');
const { hashPassword, verifyPassword } = require('../dist/auth/passwords');
const schema = 'auth_test_' + randomBytes(6).toString('hex');
let checks = 0;
const ok = (v, msg) => {
  assert.ok(v, msg);
  checks++;
};
const rejects = async (fn) => {
  await assert.rejects(fn);
  checks++;
};
const opts = {
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  logging: false,
};
(async () => {
  if (!['localhost', '127.0.0.1', '::1'].includes(opts.host))
    throw Error('Loopback database required');
  const root = new DataSource(opts);
  await root.initialize();
  let db;
  try {
    await root.query('CREATE SCHEMA ' + schema);
    db = new DataSource({
      ...opts,
      schema,
      entities: [User],
      extra: { options: '-c search_path=' + schema + ',public' },
    });
    await db.initialize();
    await db.query('CREATE TABLE users (LIKE public.users INCLUDING ALL)');
    await db.query(
      fs.readFileSync(
        path.join(__dirname, 'migrations/20261214-auth-security.sql'),
        'utf8',
      ),
    );
    await db.query(
      fs.readFileSync(
        path.join(__dirname, 'migrations/20261214-auth-followup.sql'),
        'utf8',
      ),
    );
    const config = new ConfigService({
        ...process.env,
        AUTH_EMAIL_ENABLED: 'false',
      }),
      mails = [];
    const sec = new AuthSecurityService(db, config, {
      sendSecurityMessage: async (mail) => {
        mails.push(mail);
      },
    });
    await sec.onModuleInit();
    const users = new UsersService(db.getRepository(User)),
      auth = new AuthService(users, new JwtService(), config, {}, sec);
    const id = randomUUID(),
      admin = randomUUID(),
      other = randomUUID(),
      pass = 'A unique river mountain study passphrase 3489';
    const hash = await hashPassword(pass);
    for (const [uid, email, role, verified] of [
      [id, 'otp@example.test', 'student', false],
      [admin, 'admin@example.test', 'admin', true],
      [other, 'other@example.test', 'student', true],
    ])
      await db.query(
        'INSERT INTO users(id,"firstName","lastName",email,role,"passwordHash","isEmailVerified") VALUES($1,$2,$3,$4,$5,$6,$7)',
        [uid, 'Auth', 'Test', email, role, hash, verified],
      );
    await sec.requestCode('otp@example.test', 'ip-one');
    await sec.deliver();
    ok(mails.length === 1, 'one OTP email queued/delivered');
    let code = mails[0].text.match(/\b\d{6}\b/)[0];
    let [challenge] = await db.query(
      'SELECT * FROM auth_challenges WHERE user_id=$1',
      [id],
    );
    ok(
      challenge.digest.length === 64 && !challenge.digest.includes(code),
      'HMAC challenge, no plaintext',
    );
    let [mail] = await db.query(
      'SELECT * FROM auth_mail_jobs WHERE user_id=$1',
      [id],
    );
    ok(
      mail.status === 'sent' && mail.payload === null,
      'delivered payload erased',
    );
    await sec.requestCode('otp@example.test', 'ip-one');
    await sec.deliver();
    ok(mails.length === 1, 'resend cooldown');
    const simultaneous = await Promise.allSettled([
      sec.verifyCode('otp@example.test', code, 'ip-one'),
      sec.verifyCode('otp@example.test', code, 'ip-one'),
    ]);
    ok(
      simultaneous.filter((r) => r.status === 'fulfilled').length === 1,
      'atomic OTP consumption',
    );
    await rejects(() => sec.verifyCode('otp@example.test', code, 'ip-one'));
    const [u] = await db.query(
      'SELECT "isPhoneVerified" FROM users WHERE id=$1',
      [id],
    );
    ok(u.isPhoneVerified === false, 'email never verifies phone');
    await db.query('UPDATE users SET "isEmailVerified"=false WHERE id=$1', [
      id,
    ]);
    await db.query(
      "UPDATE auth_challenges SET created_at=now()-interval '2 minutes' WHERE user_id=$1",
      [id],
    );
    await sec.requestCode('otp@example.test', 'ip-two');
    await sec.deliver();
    code = mails.at(-1).text.match(/\b\d{6}\b/)[0];
    for (let i = 0; i < 5; i++)
      await rejects(() =>
        sec.verifyCode(
          'otp@example.test',
          code === '000000' ? '999999' : '000000',
          'ip-two',
        ),
      );
    await rejects(() => sec.verifyCode('otp@example.test', code, 'ip-two'));
    [challenge] = await db.query(
      'SELECT * FROM auth_challenges WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1',
      [id],
    );
    ok(
      challenge.attempts === 5 && challenge.consumed_at,
      'five attempts exhaust challenge',
    );
    await db.query(
      "UPDATE auth_challenges SET created_at=now()-interval '2 minutes' WHERE user_id=$1",
      [id],
    );
    await sec.requestCode('otp@example.test', 'ip-three');
    await sec.deliver();
    code = mails.at(-1).text.match(/\b\d{6}\b/)[0];
    await db.query(
      "UPDATE auth_challenges SET expires_at=now()-interval '1 second' WHERE user_id=$1",
      [id],
    );
    await rejects(() => sec.verifyCode('otp@example.test', code, 'ip-three'));
    for (let i = 0; i < 5; i++) await sec.rate('bounded', 'identity', 5, 3600);
    await rejects(() => sec.rate('bounded', 'identity', 5, 3600));
    const sid = randomUUID(),
      sid2 = randomUUID();
    await sec.createSession(other, sid, 'a'.repeat(64), false, 'Device A');
    await sec.createSession(other, sid2, 'b'.repeat(64), true, 'Device B');
    ok((await sec.sessions(other, sid)).length === 2, 'independent devices');
    ok(
      (await sec.sessions(other, sid)).filter((s) => s.current).length === 1,
      'current device',
    );
    ok(!(await sec.sessions(id, sid)).length, 'session ownership');
    const pair = await Promise.all([
      sec.rotate(other, sid, 'a'.repeat(64), 'c'.repeat(64)),
      sec.rotate(other, sid, 'a'.repeat(64), 'd'.repeat(64)),
    ]);
    ok(
      pair
        .map((x) => x.state)
        .sort()
        .join(',') === 'concurrent,ok',
      'one concurrent rotation wins',
    );
    await db.query(
      "UPDATE auth_sessions SET rotated_at=now()-interval '20 seconds' WHERE id=$1",
      [sid],
    );
    ok(
      (await sec.rotate(other, sid, 'a'.repeat(64), 'e'.repeat(64))).state ===
        'invalid',
      'reuse revokes family',
    );
    ok(!(await sec.activeSession(other, sid)), 'reused session unavailable');
    ok(!!(await sec.activeSession(other, sid2)), 'other device unaffected');
    await sec.revoke(id, sid2);
    ok(
      !!(await sec.activeSession(other, sid2)),
      'another user cannot revoke session',
    );
    await sec.revokeAll(other, 'test');
    ok(!(await sec.sessions(other, sid2)).length, 'logout all');
    const expired = randomUUID();
    await sec.createSession(other, expired, 'f'.repeat(64), false, 'Expired');
    await db.query(
      "UPDATE auth_sessions SET idle_expires_at=now()-interval '1 second' WHERE id=$1",
      [expired],
    );
    ok(!(await sec.activeSession(other, expired)), 'idle expiry');
    await rejects(() =>
      sec.administer(admin, admin, 'suspend', 'Test last admin'),
    );
    await rejects(() =>
      sec.administer(other, admin, 'suspend', 'Unauthorized actor'),
    );
    await sec.administer(admin, other, 'suspend', 'Authorized suspension');
    await rejects(() =>
      sec.createSession(other, randomUUID(), 'g'.repeat(64), false, 'blocked'),
    );
    await sec.administer(admin, other, 'activate', 'Authorized activation');
    await sec.invite(admin, 'consultant@example.test');
    await sec.deliver();
    const invitation = mails
      .find((m) => m.subject === 'Your DigiAbroad consultant invitation')
      .text.match(/token=([a-f0-9]{64})/)[1];
    await sec.acceptInvitation(invitation, 'Consultant', '', hash);
    await rejects(() =>
      sec.acceptInvitation(invitation, 'Consultant', '', hash),
    );
    const [consultant] = await db.query(
      'SELECT role FROM users WHERE email=$1',
      ['consultant@example.test'],
    );
    ok(consultant.role === 'consultant', 'invited role restricted');
    const identity = {
      firstName: 'Single',
      lastName: '',
      email: 'duplicate@example.test',
      phone: '+919876543210',
      password: pass,
      termsVersion: sec.policies().termsVersion,
      privacyVersion: sec.policies().privacyVersion,
      termsAccepted: true,
      privacyAccepted: true,
    };
    const registrations = await Promise.allSettled([
      auth.register(identity),
      auth.register(identity),
    ]);
    ok(
      registrations.filter((r) => r.status === 'fulfilled').length === 1,
      'concurrent duplicate registration',
    );
    ok(
      (await db.query('SELECT * FROM users WHERE email=$1', [identity.email]))
        .length === 1,
      'DB uniqueness',
    );
    const loginA = await auth.login(
        { email: 'other@example.test', password: pass, rememberMe: false },
        'Browser A',
        'login-a',
      ),
      loginB = await auth.login(
        { email: 'other@example.test', password: pass, rememberMe: true },
        'Browser B',
        'login-b',
      );
    ok(
      loginA.rememberMe === false && loginB.rememberMe === true,
      'remember policy',
    );
    ok(
      new Date(loginB.expiresAt) - new Date(loginA.expiresAt) > 28 * 86400000,
      'different absolute lifetimes',
    );
    const jwt = new JwtService();
    const claims = jwt.decode(loginA.accessToken);
    ok(
      !claims.email && !claims.role && claims.iss === 'abroados-api',
      'minimal issuer-bound JWT',
    );
    await auth.logout(loginA.refreshToken);
    await rejects(() => auth.refreshTokens(loginA.refreshToken));
    ok(
      !!(await auth.refreshTokens(loginB.refreshToken)).accessToken,
      'other login remains valid',
    );
    await auth.forgotPassword('other@example.test');
    await sec.deliver();
    const reset = mails
      .find((m) => m.subject === 'Reset your DigiAbroad password')
      .text.match(/token=([a-f0-9]{64})/)[1];
    await auth.resetPassword(
      reset,
      'A brand new sufficiently long passphrase 987',
    );
    await rejects(() =>
      auth.resetPassword(reset, 'A brand new sufficiently long passphrase 987'),
    );
    await rejects(() => auth.refreshTokens(loginB.refreshToken));
    ok(await verifyPassword(pass, hash), 'Argon2id verifies');
    await rejects(() => hashPassword('short'));
    await rejects(() => hashPassword('passwordpassword'));
    ok(
      await verifyPassword(
        'LegacyPass123!',
        await require('bcrypt').hash('LegacyPass123!', 4),
      ),
      'bcrypt compatibility',
    );
    const long = '🌏'.repeat(25) + ' abroad';
    ok(
      await verifyPassword(long, await hashPassword(long)),
      'long Unicode without bcrypt truncation',
    );
    const policy = sec.policies();
    ok(policy.termsVersion.includes('draft'), 'development draft version');
    const prod = new AuthSecurityService(
      db,
      new ConfigService({
        ...process.env,
        NODE_ENV: 'production',
        LEGAL_POLICIES_APPROVED: 'false',
      }),
      {},
    );
    ok(
      !prod.policies().registrationAllowed,
      'production signup blocked on drafts',
    );
    assert.throws(() =>
      prod.assertPolicies(policy.termsVersion, policy.privacyVersion),
    );
    checks++;
    assert.throws(() => sec.assertPolicies('stale', policy.privacyVersion));
    checks++;
    await sec.recordConsent(other, false);
    ok(!(await sec.needsConsent(other)), 'current consent accepted');
    const renewed = new AuthSecurityService(
      db,
      new ConfigService({ ...process.env, TERMS_VERSION: 'next-review-draft' }),
      {},
    );
    ok(
      await renewed.needsConsent(other),
      'policy change requires renewed acceptance',
    );
    ok(
      (await sec.history(other)).some(
        (e) => e.action === 'legal_consent_recorded',
      ),
      'consent audit history',
    );
    await sec.requestCode('otp@example.test', 'ip-four');
    await rejects(() => sec.requestCode('otp@example.test', 'ip-five'));
    const absolute = randomUUID();
    await sec.createSession(
      other,
      absolute,
      '1'.repeat(64),
      false,
      'Absolute test',
    );
    await db.query(
      "UPDATE auth_sessions SET expires_at=now()+interval '1 minute' WHERE id=$1",
      [absolute],
    );
    const original = await sec.activeSession(other, absolute);
    const rotated = await sec.rotate(
      other,
      absolute,
      '1'.repeat(64),
      '2'.repeat(64),
    );
    ok(
      new Date(rotated.session.expires_at).getTime() ===
        new Date(original.expires_at).getTime(),
      'rotation preserves absolute expiration',
    );
    await auth.forgotPassword('other@example.test');
    await sec.deliver();
    const latestReset = mails
      .filter((m) => m.subject === 'Reset your DigiAbroad password')
      .at(-1)
      .text.match(/token=([a-f0-9]{64})/)[1];
    const resets = await Promise.allSettled([
      auth.resetPassword(
        latestReset,
        'First valid concurrent reset passphrase 8734',
      ),
      auth.resetPassword(
        latestReset,
        'Second valid concurrent reset passphrase 4928',
      ),
    ]);
    ok(
      resets.filter((r) => r.status === 'fulfilled').length === 1,
      'atomic concurrent password reset',
    );
    console.log(
      checks +
        ' real PostgreSQL auth/security checks passed; no actual emails sent.',
    );
  } finally {
    if (db) await db.destroy();
    if (/^auth_test_[a-f0-9]{12}$/.test(schema))
      await root.query('DROP SCHEMA ' + schema + ' CASCADE');
    await root.destroy();
  }
})().catch((e) => {
  console.error('Auth security check failed: ' + e.message);
  process.exitCode = 1;
});
