import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager } from 'typeorm';
import {
  createHmac,
  randomInt,
  randomUUID,
  randomBytes,
  createCipheriv,
  createDecipheriv,
  timingSafeEqual,
} from 'crypto';
import { EmailService } from '../modules/email/email.service';
import { tokenDigest } from './session';

type Mail = { to: string; subject: string; text: string };
export interface DeviceSession {
  id: string;
  user_id: string;
  remember_me: boolean;
  expires_at: Date;
  idle_expires_at: Date;
  token_hash: string;
  previous_hash: string | null;
  rotated_at: Date | null;
  revoked_at: Date | null;
}
const generic = {
  message:
    'If verification is needed, a code will be emailed. Please check your inbox.',
  cooldownSeconds: 60,
};

@Injectable()
export class AuthSecurityService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private readonly logger = new Logger(AuthSecurityService.name);
  constructor(
    private readonly db: DataSource,
    private readonly config: ConfigService,
    private readonly email: EmailService,
  ) {}
  setting(key: string, fallback: number) {
    const n = Number(this.config.get(key) ?? fallback);
    if (!Number.isSafeInteger(n) || n < 1) throw new Error(`Invalid ${key}`);
    return n;
  }
  policies() {
    const termsVersion =
        this.config.get<string>('TERMS_VERSION') || '2026-12-14-draft1',
      privacyVersion =
        this.config.get<string>('PRIVACY_VERSION') || '2026-12-14-draft1';
    const approved =
      this.config.get('LEGAL_POLICIES_APPROVED') === 'true' &&
      !termsVersion.includes('draft') &&
      !privacyVersion.includes('draft');
    return {
      termsVersion,
      privacyVersion,
      approved,
      registrationAllowed:
        this.config.get('NODE_ENV') !== 'production' || approved,
      termsUrl: '/terms',
      privacyUrl: '/privacy',
    };
  }
  assertPolicies(terms: string, privacy: string) {
    const p = this.policies();
    if (!p.registrationAllowed)
      throw new ForbiddenException(
        'Public registration is disabled until approved legal policies are configured',
      );
    if (terms !== p.termsVersion || privacy !== p.privacyVersion)
      throw new BadRequestException(
        'Policies changed. Reload and review the current versions before accepting.',
      );
  }
  async needsConsent(userId: string) {
    const current = await this.accountControls(userId),
      p = this.policies();
    return (
      current.consents?.termsVersion !== p.termsVersion ||
      current.consents?.privacyVersion !== p.privacyVersion
    );
  }
  async onModuleInit() {
    for (const name of ['AUTH_OTP_HMAC_KEY', 'AUTH_MAIL_ENCRYPTION_KEY'])
      if (!/^[a-f0-9]{64}$/i.test(this.config.get<string>(name) || ''))
        throw new Error(`${name} must be a secret 32-byte hex key`);
    for (const name of [
      'AUTH_ACCESS_SECONDS',
      'AUTH_SESSION_SECONDS',
      'AUTH_REMEMBER_SECONDS',
      'AUTH_IDLE_SECONDS',
      'AUTH_REMEMBER_IDLE_SECONDS',
      'AUTH_OTP_SECONDS',
      'AUTH_OTP_COOLDOWN_SECONDS',
      'AUTH_OTP_MAX_ATTEMPTS',
    ])
      this.setting(name, 1);
    if (
      this.config.get('NODE_ENV') === 'production' &&
      !new URL(
        this.config.getOrThrow<string>('FRONTEND_URL'),
      ).protocol.startsWith('https')
    )
      throw new Error('Production frontend must use HTTPS');
    await this.db.query('SELECT 1 FROM auth_sessions LIMIT 0');
    await this.db.query('SELECT challenge_id FROM auth_mail_jobs LIMIT 0');
    if (this.config.get('AUTH_EMAIL_ENABLED') === 'true') {
      this.timer = setInterval(() => void this.deliver(), 3000);
      this.timer.unref();
    }
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  private hmac(value: string) {
    return createHmac(
      'sha256',
      this.config.getOrThrow<string>('AUTH_OTP_HMAC_KEY'),
    )
      .update(value)
      .digest('hex');
  }
  private seal(mail: Mail) {
    const iv = randomBytes(12),
      cipher = createCipheriv(
        'aes-256-gcm',
        Buffer.from(
          this.config.getOrThrow<string>('AUTH_MAIL_ENCRYPTION_KEY'),
          'hex',
        ),
        iv,
      );
    const encrypted = Buffer.concat([
      cipher.update(JSON.stringify(mail), 'utf8'),
      cipher.final(),
    ]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString(
      'base64',
    );
  }
  private open(payload: string): Mail {
    const b = Buffer.from(payload, 'base64'),
      decipher = createDecipheriv(
        'aes-256-gcm',
        Buffer.from(
          this.config.getOrThrow<string>('AUTH_MAIL_ENCRYPTION_KEY'),
          'hex',
        ),
        b.subarray(0, 12),
      );
    decipher.setAuthTag(b.subarray(12, 28));
    return JSON.parse(
      Buffer.concat([
        decipher.update(b.subarray(28)),
        decipher.final(),
      ]).toString('utf8'),
    );
  }
  async event(
    userId: string | null,
    action: string,
    detail: Record<string, unknown> = {},
    actorId: string | null = null,
    tx: EntityManager = this.db.manager,
  ) {
    await tx.query(
      'INSERT INTO auth_events(id,user_id,actor_id,action,detail) VALUES($1,$2,$3,$4,$5)',
      [randomUUID(), userId, actorId, action, JSON.stringify(detail)],
    );
  }
  async rate(
    bucket: string,
    identity: string,
    limit: number,
    seconds: number,
  ): Promise<void> {
    const key = `${bucket}:${this.hmac(identity)}`;
    const [row] = await this.db.query(
      `INSERT INTO auth_rate_windows(key,count,reset_at) VALUES($1,1,now()+$2*interval '1 second') ON CONFLICT(key) DO UPDATE SET count=CASE WHEN auth_rate_windows.reset_at<=now() THEN 1 ELSE auth_rate_windows.count+1 END, reset_at=CASE WHEN auth_rate_windows.reset_at<=now() THEN now()+$2*interval '1 second' ELSE auth_rate_windows.reset_at END RETURNING count`,
      [key, seconds],
    );
    if (row.count > limit)
      throw new ForbiddenException(
        'Too many attempts. Please try again later.',
      );
  }
  async enqueue(
    userId: string,
    mail: Mail,
    tx: EntityManager = this.db.manager,
    lifetime = 900,
    challengeId: string | null = null,
  ) {
    const id = randomUUID();
    await tx.query(
      `INSERT INTO auth_mail_jobs(id,user_id,payload,expires_at,challenge_id) VALUES($1,$2,$3,now()+$4*interval '1 second',$5)`,
      [id, userId, this.seal(mail), lifetime, challengeId],
    );
    return id;
  }
  async requestCode(
    email: string,
    ip = 'unknown',
    purpose = 'email',
    userId?: string,
  ) {
    await this.rate('otp-ip', ip, 15, 3600);
    await this.rate('otp-target', email.toLowerCase(), 5, 3600);
    const cooldown = this.setting('AUTH_OTP_COOLDOWN_SECONDS', 60);
    await this.db.transaction(async (tx) => {
      const [user] = await tx.query(
        'SELECT id,email,"isActive","isEmailVerified","firstName" FROM users WHERE ' +
          (userId ? 'id=$1' : 'email=$1') +
          ' FOR UPDATE',
        [userId || email.toLowerCase()],
      );
      if (
        !user ||
        !user.isActive ||
        (purpose === 'email' && user.isEmailVerified)
      )
        return;
      const [last] = await tx.query(
        'SELECT created_at FROM auth_challenges WHERE user_id=$1 AND purpose=$2 ORDER BY created_at DESC LIMIT 1',
        [user.id, purpose],
      );
      if (
        last &&
        Date.now() - new Date(last.created_at).getTime() < cooldown * 1000
      )
        return;
      await tx.query(
        "UPDATE auth_mail_jobs SET payload=NULL,status='expired' WHERE status='pending' AND challenge_id IN (SELECT id FROM auth_challenges WHERE user_id=$1 AND purpose=$2)",
        [user.id, purpose],
      );
      await tx.query(
        'UPDATE auth_challenges SET consumed_at=now() WHERE user_id=$1 AND purpose=$2 AND consumed_at IS NULL',
        [user.id, purpose],
      );
      const id = randomUUID(),
        code = randomInt(0, 1000000).toString().padStart(6, '0'),
        seconds = this.setting('AUTH_OTP_SECONDS', 600);
      await tx.query(
        `INSERT INTO auth_challenges(id,user_id,purpose,target,digest,expires_at) VALUES($1,$2,$3,$4,$5,now()+$6*interval '1 second')`,
        [
          id,
          user.id,
          purpose,
          email.toLowerCase(),
          this.hmac(`${id}:${code}`),
          seconds,
        ],
      );
      await this.enqueue(
        user.id,
        {
          to: email.toLowerCase(),
          subject: 'Your DigiAbroad verification code',
          text: `Your DigiAbroad verification code is ${code}. It expires in ${Math.floor(seconds / 60)} minutes. Do not share this code. If you did not request it, ignore this email.`,
        },
        tx,
        seconds,
        id,
      );
      await this.event(user.id, 'email_code_requested', { purpose }, null, tx);
    });
    return { ...generic, cooldownSeconds: cooldown };
  }
  async verifyCode(
    email: string,
    code: string,
    ip = 'unknown',
    purpose = 'email',
    userId?: string,
  ) {
    await this.rate('verify-ip', ip, 50, 3600);
    const result = await this.db.transaction(async (tx) => {
      const [user] = await tx.query(
        'SELECT id,email,"isActive" FROM users WHERE ' +
          (userId ? 'id=$1' : 'email=$1') +
          ' FOR UPDATE',
        [userId || email.toLowerCase()],
      );
      if (!user?.isActive) return null;
      const [challenge] = await tx.query(
        'SELECT * FROM auth_challenges WHERE user_id=$1 AND purpose=$2 AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1 FOR UPDATE',
        [user.id, purpose],
      );
      const maximum = Math.min(5, this.setting('AUTH_OTP_MAX_ATTEMPTS', 5));
      if (
        !challenge ||
        challenge.target !== email.toLowerCase() ||
        new Date(challenge.expires_at).getTime() <= Date.now() ||
        challenge.attempts >= maximum
      )
        return null;
      const matches =
        /^\d{6}$/.test(code) &&
        timingSafeEqual(
          Buffer.from(challenge.digest, 'hex'),
          Buffer.from(this.hmac(`${challenge.id}:${code}`), 'hex'),
        );
      await tx.query(
        'UPDATE auth_challenges SET attempts=attempts+1, consumed_at=CASE WHEN $2 OR attempts+1 >= $3 THEN now() ELSE NULL END WHERE id=$1',
        [challenge.id, matches, maximum],
      );
      if (!matches) return null;
      if (purpose === 'email')
        await tx.query('UPDATE users SET "isEmailVerified"=true WHERE id=$1', [
          user.id,
        ]);
      if (purpose === 'email_change') {
        const oldEmail = user.email;
        const [duplicate] = await tx.query(
          'SELECT id FROM users WHERE email=$1 AND id<>$2',
          [email.toLowerCase(), user.id],
        );
        if (duplicate) return null;
        await tx.query(
          'UPDATE users SET email=$2,"isEmailVerified"=true WHERE id=$1',
          [user.id, email.toLowerCase()],
        );
        await this.revokeAll(user.id, 'email_changed', tx);
        await this.enqueue(
          user.id,
          {
            to: oldEmail,
            subject: 'DigiAbroad email address changed',
            text: 'Your account email address was changed. Contact support if you did not authorize this.',
          },
          tx,
        );
      }
      await this.event(
        user.id,
        purpose === 'email' ? 'email_verified' : 'email_changed',
        {},
        null,
        tx,
      );
      return user.id as string;
    });
    if (!result)
      throw new BadRequestException(
        'Invalid, expired or exhausted verification code. Request a new code when available.',
      );
    return result;
  }
  private idleSeconds(remember: boolean) {
    return this.setting(remember ? 'AUTH_REMEMBER_IDLE_SECONDS' : 'AUTH_IDLE_SECONDS', remember ? 2592000 : 86400);
  }
  async createSession(
    userId: string,
    id: string,
    hash: string,
    remember: boolean,
    device: string,
    credentialHash?: string,
  ) {
    const seconds = this.setting(
        remember ? 'AUTH_REMEMBER_SECONDS' : 'AUTH_SESSION_SECONDS',
        remember ? 2592000 : 86400,
      ),
      idle = Math.min(seconds, this.idleSeconds(remember));
    return this.db.transaction(async (tx) => {
      const [user] = await tx.query(
        'SELECT "isActive","passwordHash" FROM users WHERE id=$1 FOR UPDATE',
        [userId],
      );
      if (!user?.isActive)
        throw new UnauthorizedException('Account unavailable');
      if (credentialHash && user.passwordHash !== credentialHash)
        throw new UnauthorizedException('Credentials changed. Sign in again.');
      const [session] = await tx.query(
        `INSERT INTO auth_sessions(id,user_id,token_hash,remember_me,device,expires_at,idle_expires_at) VALUES($1,$2,$3,$4,$5,now()+$6*interval '1 second',now()+$7*interval '1 second') RETURNING *`,
        [id, userId, hash, remember, device.slice(0, 200), seconds, idle],
      );
      await this.event(userId, 'session_created', {}, null, tx);
      return session as DeviceSession;
    });
  }
  async activeSession(userId: string, id: string) {
    const [row] = await this.db.query(
      'SELECT * FROM auth_sessions WHERE id=$1 AND user_id=$2 AND revoked_at IS NULL AND expires_at>now() AND idle_expires_at>now()',
      [id, userId],
    );
    if (row && Date.now() - new Date(row.last_activity_at).getTime() > 60000)
      await this.db.query(
        `UPDATE auth_sessions SET last_activity_at=now(),idle_expires_at=LEAST(expires_at,now()+$3*interval '1 second') WHERE id=$1 AND user_id=$2 AND revoked_at IS NULL AND idle_expires_at>now()`,
        [id, userId, this.idleSeconds(row.remember_me)],
      );
    return row as DeviceSession | undefined;
  }
  async recentSession(userId: string, id: string) {
    const [row] = await this.db.query(
      "SELECT id FROM auth_sessions WHERE user_id=$1 AND id=$2 AND revoked_at IS NULL AND expires_at>now() AND idle_expires_at>now() AND created_at>now()-interval '5 minutes'",
      [userId, id],
    );
    return !!row;
  }
  async rotate(userId: string, id: string, incoming: string, next: string) {
    const result = await this.db.transaction(async (tx) => {
      const [user] = await tx.query(
        'SELECT "isActive","isEmailVerified" FROM users WHERE id=$1 FOR UPDATE',
        [userId],
      );
      const [row] = await tx.query(
        'SELECT * FROM auth_sessions WHERE id=$1 AND user_id=$2 FOR UPDATE',
        [id, userId],
      );
      if (
        !user?.isActive ||
        !user.isEmailVerified ||
        !row ||
        row.revoked_at ||
        new Date(row.expires_at).getTime() <= Date.now() ||
        new Date(row.idle_expires_at).getTime() <= Date.now()
      )
        return { state: 'invalid' };
      if (row.token_hash !== incoming) {
        // Parallel browser refresh gets a retryable 409; never clears the winning cookie.
        if (
          row.previous_hash === incoming &&
          Date.now() - new Date(row.rotated_at).getTime() < 10000
        )
          return { state: 'concurrent' };
        await tx.query(
          "UPDATE auth_sessions SET revoked_at=now(),revoke_reason='refresh_reuse' WHERE id=$1",
          [id],
        );
        await this.event(userId, 'refresh_reuse_detected', {}, null, tx);
        return { state: 'invalid' };
      }
      const [updated] = await tx.query(
        `WITH changed AS (UPDATE auth_sessions SET previous_hash=token_hash,token_hash=$2,rotated_at=now(),last_activity_at=now(),idle_expires_at=LEAST(expires_at,now()+$3*interval '1 second') WHERE id=$1 RETURNING *) SELECT * FROM changed`,
        [id, next, this.idleSeconds(row.remember_me)],
      );
      return { state: 'ok', session: updated as DeviceSession };
    });
    return result;
  }
  async revokeAll(
    userId: string,
    reason: string,
    tx: EntityManager = this.db.manager,
  ) {
    await tx.query(
      'UPDATE auth_sessions SET revoked_at=now(),revoke_reason=$2 WHERE user_id=$1 AND revoked_at IS NULL',
      [userId, reason],
    );
  }
  async revoke(userId: string, id: string) {
    await this.db.query(
      "UPDATE auth_sessions SET revoked_at=now(),revoke_reason='user_revoked' WHERE id=$1 AND user_id=$2 AND revoked_at IS NULL",
      [id, userId],
    );
    await this.event(userId, 'session_revoked');
  }
  async sessions(userId: string, current: string) {
    const rows = await this.db.query(
      'SELECT id,device,created_at,last_activity_at,expires_at,remember_me FROM auth_sessions WHERE user_id=$1 AND revoked_at IS NULL AND expires_at>now() AND idle_expires_at>now() ORDER BY created_at DESC',
      [userId],
    );
    return rows.map((s: { id: string }) => ({
      ...s,
      current: s.id === current,
    }));
  }
  async history(userId: string) {
    return this.db.query(
      'SELECT id,action,detail,created_at FROM auth_events WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100',
      [userId],
    );
  }
  async recordConsent(userId: string, marketing: boolean) {
    const p = this.policies();
    await this.db.transaction(async (tx) => {
      const consent = {
        termsVersion: p.termsVersion,
        privacyVersion: p.privacyVersion,
        acceptedAt: new Date().toISOString(),
      };
      await tx.query(
        `INSERT INTO auth_account_controls(user_id,consents,marketing_consent) VALUES($1,$2,$3) ON CONFLICT(user_id) DO UPDATE SET consents=EXCLUDED.consents,marketing_consent=EXCLUDED.marketing_consent`,
        [userId, JSON.stringify(consent), marketing],
      );
      await this.event(
        userId,
        'legal_consent_recorded',
        { ...consent, marketing },
        null,
        tx,
      );
    });
  }
  async linkGoogle(userId: string, googleId: string) {
    await this.db.transaction(async (tx) => {
      const [user] = await tx.query(
        'SELECT "isActive","googleId" FROM users WHERE id=$1 FOR UPDATE',
        [userId],
      );
      if (!user?.isActive || (user.googleId && user.googleId !== googleId))
        throw new BadRequestException('Google account cannot be linked');
      const [other] = await tx.query(
        'SELECT id FROM users WHERE "googleId"=$1 AND id<>$2',
        [googleId, userId],
      );
      if (other)
        throw new BadRequestException('Google identity is already linked');
      await tx.query('UPDATE users SET "googleId"=$2 WHERE id=$1', [
        userId,
        googleId,
      ]);
      await this.event(userId, 'google_linked', {}, null, tx);
    });
  }
  async accountControls(userId: string) {
    const [row] = await this.db.query(
      'SELECT consents,marketing_consent,deletion_requested_at FROM auth_account_controls WHERE user_id=$1',
      [userId],
    );
    return (
      row || {
        consents: null,
        marketing_consent: false,
        deletion_requested_at: null,
      }
    );
  }
  async deletionRequest(userId: string) {
    await this.db.transaction(async (tx) => {
      await tx.query(
        'INSERT INTO auth_account_controls(user_id,deletion_requested_at) VALUES($1,now()) ON CONFLICT(user_id) DO UPDATE SET deletion_requested_at=COALESCE(auth_account_controls.deletion_requested_at,now())',
        [userId],
      );
      await this.event(userId, 'deletion_requested', {}, null, tx);
    });
    return {
      message:
        'Deletion request recorded for retention-aware administrative review. No application or payment records have been deleted.',
    };
  }
  async adminUsers(query = '') {
    return this.db.query(
      'SELECT id,"firstName","lastName",email,role,"isActive","isEmailVerified","createdAt" FROM users WHERE email ILIKE $1 OR "firstName" ILIKE $1 ORDER BY "createdAt" DESC LIMIT 100',
      ['%' + query.slice(0, 100) + '%'],
    );
  }
  async adminEvents() {
    return this.db.query(
      'SELECT id,user_id,actor_id,action,detail,created_at FROM auth_events ORDER BY created_at DESC LIMIT 100',
    );
  }
  async administer(
    actorId: string,
    id: string,
    action: 'suspend' | 'activate' | 'role' | 'revoke_sessions',
    reason: string,
    role?: string,
  ) {
    return this.db.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock(14122026)');
      const [target] = await tx.query(
        'SELECT id,role,"isActive" FROM users WHERE id=$1 FOR UPDATE',
        [id],
      );
      const [actor] = await tx.query(
        'SELECT role,"isActive" FROM users WHERE id=$1 FOR UPDATE',
        [actorId],
      );
      if (!target || actor?.role !== 'admin' || !actor.isActive)
        throw new ForbiddenException('Administrative action unavailable');
      if (
        target.role === 'admin' &&
        target.isActive &&
        (action === 'suspend' || (action === 'role' && role !== 'admin'))
      ) {
        const [count] = await tx.query(
          'SELECT count(*)::int AS count FROM users WHERE role=\'admin\' AND "isActive"=true',
        );
        if (count.count <= 1)
          throw new BadRequestException(
            'The last active administrator cannot be removed or suspended',
          );
      }
      if (action === 'suspend' || action === 'activate')
        await tx.query('UPDATE users SET "isActive"=$2 WHERE id=$1', [
          id,
          action === 'activate',
        ]);
      if (action === 'role') {
        if (!['student', 'consultant', 'admin'].includes(role || ''))
          throw new BadRequestException('Invalid role');
        await tx.query('UPDATE users SET role=$2 WHERE id=$1', [id, role]);
      }
      if (action !== 'activate')
        await this.revokeAll(id, 'admin_' + action, tx);
      await this.event(
        id,
        'admin_' + action,
        { reason, ...(role ? { role } : {}) },
        actorId,
        tx,
      );
      return { message: 'Account updated' };
    });
  }
  async invite(actorId: string, email: string) {
    await this.rate('invite-admin', actorId, 20, 3600);
    return this.db.transaction(async (tx) => {
      const [actor] = await tx.query(
        'SELECT role,"isActive" FROM users WHERE id=$1 FOR UPDATE',
        [actorId],
      );
      if (actor?.role !== 'admin' || !actor.isActive)
        throw new ForbiddenException();
      const [existing] = await tx.query('SELECT id FROM users WHERE email=$1', [
        email.toLowerCase(),
      ]);
      if (existing)
        throw new BadRequestException(
          'An account already exists. Review it through account management.',
        );
      await tx.query(
        'UPDATE auth_invitations SET consumed_at=now() WHERE email=$1 AND consumed_at IS NULL',
        [email.toLowerCase()],
      );
      const token = randomBytes(32).toString('hex'),
        url = new URL(
          '/accept-invitation',
          this.config.get<string>('FRONTEND_URL') || 'http://localhost:3000',
        );
      url.searchParams.set('token', token);
      await tx.query(
        `INSERT INTO auth_invitations(id,email,token_hash,invited_by,expires_at) VALUES($1,$2,$3,$4,now()+interval '24 hours')`,
        [randomUUID(), email.toLowerCase(), tokenDigest(token), actorId],
      );
      await this.enqueue(
        actorId,
        {
          to: email.toLowerCase(),
          subject: 'Your DigiAbroad consultant invitation',
          text: `An administrator invited you to DigiAbroad. Complete your account here: ${url}. The invitation expires in 24 hours.`,
        },
        tx,
        86400,
      );
      await this.event(null, 'consultant_invited', {}, actorId, tx);
      return { message: 'Consultant invitation queued' };
    });
  }
  async invitationAvailable(token: string) {
    const [row] = await this.db.query(
      'SELECT id FROM auth_invitations WHERE token_hash=$1 AND consumed_at IS NULL AND expires_at>now()',
      [tokenDigest(token)],
    );
    return !!row;
  }
  async acceptInvitation(
    token: string,
    firstName: string,
    lastName: string,
    passwordHash: string,
  ) {
    return this.db.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock(14122026)');
      const [invitation] = await tx.query(
        'SELECT * FROM auth_invitations WHERE token_hash=$1 AND consumed_at IS NULL AND expires_at>now() FOR UPDATE',
        [tokenDigest(token)],
      );
      if (!invitation)
        throw new BadRequestException('Invalid or expired invitation');
      const [actor] = await tx.query(
        'SELECT role,"isActive" FROM users WHERE id=$1',
        [invitation.invited_by],
      );
      if (actor?.role !== 'admin' || !actor.isActive)
        throw new BadRequestException('Invitation unavailable');
      const [exists] = await tx.query('SELECT id FROM users WHERE email=$1', [
        invitation.email,
      ]);
      if (exists) throw new BadRequestException('Account already exists');
      const id = randomUUID();
      await tx.query(
        `INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified") VALUES($1,$2,$3,$4,$5,'consultant','local',true)`,
        [id, firstName, lastName, invitation.email, passwordHash],
      );
      await tx.query(
        'UPDATE auth_invitations SET consumed_at=now() WHERE id=$1',
        [invitation.id],
      );
      await this.event(
        id,
        'consultant_invitation_accepted',
        {},
        invitation.invited_by,
        tx,
      );
      return { message: 'Consultant account created. Sign in to continue.' };
    });
  }
  async deliver() {
    if (this.running) return;
    this.running = true;
    try {
      await this.db.query(
        "UPDATE auth_mail_jobs SET payload=NULL,status='expired' WHERE expires_at<=now() AND payload IS NOT NULL",
      );
      const jobs = await this.db.transaction((tx) =>
        tx.query(
          `WITH changed AS (UPDATE auth_mail_jobs SET leased_until=now()+interval '60 seconds',attempts=attempts+1 WHERE id IN (SELECT id FROM auth_mail_jobs WHERE status='pending' AND expires_at>now() AND available_at<=now() AND (leased_until IS NULL OR leased_until<now()) ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 5) RETURNING *) SELECT * FROM changed`,
        ),
      );
      for (const job of jobs) {
        if (job.document_request_id) {
          const [request] = await this.db.query(`SELECT r.id FROM document_requests r JOIN users u ON u.id=r.owner_id WHERE r.id=$1 AND r.status='pending' AND r.token_hash=$2 AND r.expires_at>now() AND r.consumed_at IS NULL AND u."isActive"=true AND u."isEmailVerified"=true AND COALESCE(u."notificationPreferences"->>'email','true')<>'false' AND NOT EXISTS(SELECT 1 FROM documents d JOIN document_file_versions v ON v.id=d."currentVersionId" WHERE r.evidence_expired=false AND d."userId"=r.owner_id AND d."documentType"=r.document_type AND d."deletedAt" IS NULL AND v.state='READY' AND v.scan_result='clean' AND(r.required_condition='clean' OR v.review_status IN('STUDENT_CONFIRMED','HUMAN_REVIEWED')))`, [job.document_request_id, job.document_request_token_hash]);
          if (!request) { await this.db.query("UPDATE auth_mail_jobs SET status='expired',payload=NULL,leased_until=NULL WHERE id=$1", [job.id]); continue; }
        }
        if (new Date(job.expires_at).getTime() <= Date.now()) {
          await this.db.query(
            "UPDATE auth_mail_jobs SET status='expired',payload=NULL,leased_until=NULL WHERE id=$1",
            [job.id],
          );
          continue;
        }
        try {
          const mail = this.open(job.payload);
          // Reserved synthetic recipients must never reach a real SMTP provider
          // during local acceptance, including signup/recovery (not just reminders).
          if (process.env.LOCAL_OCR_ACCEPTANCE === 'true' && /@example\.test$/i.test(mail.to)) {
            await this.db.query("UPDATE auth_mail_jobs SET status='expired',payload=NULL,leased_until=NULL WHERE id=$1",[job.id]);
            continue;
          }
          await this.email.sendSecurityMessage(mail);
          await this.db.query(
            "UPDATE auth_mail_jobs SET status='sent',sent_at=now(),payload=NULL,leased_until=NULL WHERE id=$1",
            [job.id],
          );
        } catch {
          await this.db.query(
            "UPDATE auth_mail_jobs SET status=CASE WHEN attempts>=5 THEN 'failed' ELSE 'pending' END,payload=CASE WHEN attempts>=5 THEN NULL ELSE payload END,leased_until=NULL,available_at=now()+interval '30 seconds' WHERE id=$1",
            [job.id],
          );
          this.logger.warn('Authentication email delivery retry scheduled');
        }
      }
    } catch {
      this.logger.error('Authentication email worker unavailable');
    } finally {
      this.running = false;
    }
  }
}
