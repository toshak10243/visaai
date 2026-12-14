import { INestApplication, ValidationPipe } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { APP_GUARD } from '@nestjs/core'
import { ConfigService } from '@nestjs/config'
import { JwtService, JwtModule } from '@nestjs/jwt'
import { PassportModule } from '@nestjs/passport'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { generateKeyPairSync, randomUUID } from 'crypto'
import * as bcrypt from 'bcrypt'
import cookieParser from 'cookie-parser'
import { jest } from '@jest/globals'
import request from 'supertest'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { JwtStrategy } from './strategies/jwt.strategy'
import { GoogleStrategy } from './strategies/google.strategy'
import { JwtAuthGuard } from './guards/jwt-auth.guard'
import { AuthOriginGuard } from './guards/auth-origin.guard'
import { GoogleOAuthGuard } from './guards/google-oauth.guard'
import { EmailService } from '../modules/email/email.service'
import { UsersService } from '../modules/users/users.service'
import { User, UserRole, AuthProvider, SubscriptionPlan } from '../modules/users/entities/user.entity'
import { tokenDigest, sessionCredential } from './session'

const keys = generateKeyPairSync('rsa', { modulusLength: 2048 })
const privateKey = keys.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
const publicKey = keys.publicKey.export({ type: 'spki', format: 'pem' }).toString()
const password = 'AbroadTest123!'

describe('Authentication HTTP contract', () => {
  let app: INestApplication
  let user: User
  let users: Record<string, jest.Mock>
  let email: { sendOtp: jest.Mock; sendPasswordResetLink: jest.Mock }
  let jwt: JwtService

  beforeEach(async () => {
    user = Object.assign(new User(), {
      id: randomUUID(), firstName: 'Test', lastName: 'Student', email: 'student@example.test',
      passwordHash: await bcrypt.hash(password, 4), refreshTokenHash: null,
      role: UserRole.STUDENT, provider: AuthProvider.LOCAL, plan: SubscriptionPlan.FREE,
      isActive: true, isEmailVerified: true, isPhoneVerified: false,
      passwordResetToken: 'private-reset-data', emailOtp: '4321',
    })
    users = {
      findByEmailWithSecrets: jest.fn(async () => ({ ...user })),
      findByIdWithSecrets: jest.fn(async () => ({ ...user })),
      findById: jest.fn(async () => ({ ...user })),
      findByEmail: jest.fn(async () => ({ ...user })),
      findByGoogleId: jest.fn(async () => null),
      markEmailVerified: jest.fn(),
      findByEmailWithOtp: jest.fn(async () => ({ ...user })),
      saveOtp: jest.fn(async (_id, otp, expiry) => { user.emailOtp = otp; user.emailOtpExpiry = expiry }),
      consumeEmailOtp: jest.fn(async (_id, otp) => {
        if (user.emailOtp !== otp) return false
        user.isEmailVerified = true; user.emailOtp = null; user.emailOtpExpiry = null
        return true
      }),
      updateRefreshToken: jest.fn(async (_id, digest) => { user.refreshTokenHash = digest }),
      rotateRefreshToken: jest.fn(async (_id, previous, next) => {
        if (user.refreshTokenHash !== previous) return false
        user.refreshTokenHash = next
        return true
      }),
      revokeRefreshToken: jest.fn(async (_id, digest) => {
        if (user.refreshTokenHash === digest) user.refreshTokenHash = null
      }),
      savePasswordResetToken: jest.fn(async (_id, token, expiry) => {
        user.passwordResetToken = token; user.passwordResetExpiry = expiry
      }),
      findByPasswordResetToken: jest.fn(async token => user.passwordResetToken === token ? { ...user } : null),
      resetPassword: jest.fn(async (_id, token, hash) => {
        if (user.passwordResetToken !== token) return false
        user.passwordHash = hash; user.passwordResetToken = null; user.refreshTokenHash = null
        return true
      }),
    }
    email = { sendOtp: jest.fn(), sendPasswordResetLink: jest.fn() }
    const fixture = await Test.createTestingModule({
      imports: [PassportModule.register({ session: false }), JwtModule.register({}), ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }])],
      controllers: [AuthController],
      providers: [
        AuthService, JwtStrategy, GoogleStrategy, GoogleOAuthGuard, AuthOriginGuard,
        { provide: ConfigService, useValue: new ConfigService({ JWT_PRIVATE_KEY: privateKey, JWT_PUBLIC_KEY: publicKey, FRONTEND_URL: 'https://app.example.test', NODE_ENV: 'production', GOOGLE_CLIENT_ID: 'test-client', GOOGLE_CLIENT_SECRET: 'test-secret', GOOGLE_CALLBACK_URL: 'https://api.example.test/api/v1/auth/google/callback' }) },
        { provide: UsersService, useValue: users },
        { provide: EmailService, useValue: email },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
      ],
    }).compile()
    app = fixture.createNestApplication()
    app.use(cookieParser())
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
    app.setGlobalPrefix('api/v1')
    await app.init()
    jwt = app.get(JwtService)
  })
  afterEach(async () => { await app?.close() })

  const cookies = (response: request.Response): string => {
    const header = response.headers['set-cookie'] as unknown as string[]
    return header[0].split(';')[0]
  }
  const tokenFrom = (cookie: string) => cookie.slice(cookie.indexOf('=') + 1)
  const login = () => request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: user.email, password })

  it('issues a secure cookie, separate token purposes and an allowlisted public user', async () => {
    const result = await login().expect(200)
    expect(result.body.refreshToken).toBeUndefined()
    expect(result.headers['cache-control']).toBe('no-store')
    expect(result.headers['set-cookie'][0]).toMatch(/HttpOnly/)
    expect(result.headers['set-cookie'][0]).toMatch(/Secure/)
    expect(result.headers['set-cookie'][0]).toMatch(/SameSite=Lax/)
    expect(result.headers['set-cookie'][0]).toMatch(/Path=\/api\/v1\/auth/)
    const access = jwt.verify(result.body.accessToken, { publicKey, algorithms: ['RS256'] })
    const refresh = jwt.verify(tokenFrom(cookies(result)), { publicKey, algorithms: ['RS256'] })
    expect(access.tokenUse).toBe('access')
    expect(access.exp - access.iat).toBe(900)
    expect(refresh.tokenUse).toBe('refresh')
    expect(refresh.exp - refresh.iat).toBe(604800)
    expect(user.refreshTokenHash).toBe(sessionCredential(access.sid, tokenFrom(cookies(result))))
    expect(result.body.user).not.toHaveProperty('passwordHash')
    expect(result.body.user).not.toHaveProperty('passwordResetToken')
    expect(result.body.user).not.toHaveProperty('emailOtp')
    const me = await request(app.getHttpServer()).get('/api/v1/auth/me').auth(result.body.accessToken, { type: 'bearer' }).expect(200)
    expect(me.body).not.toHaveProperty('refreshTokenHash')
  })

  it('rotates once and rejects reuse without revoking the new session', async () => {
    const first = await login()
    const next = await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', cookies(first)).expect(200)
    expect(cookies(next)).not.toBe(cookies(first))
    await request(app.getHttpServer()).get('/api/v1/auth/me').auth(first.body.accessToken, { type: 'bearer' }).expect(200)
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', cookies(first)).expect(401)
    await request(app.getHttpServer()).get('/api/v1/auth/me').auth(next.body.accessToken, { type: 'bearer' }).expect(200)
  })

  it('allows only one simultaneous rotation of the same refresh credential', async () => {
    const first = await login()
    const results = await Promise.all([0, 1].map(() => request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', cookies(first))))
    expect(results.map(r => r.status).sort()).toEqual([200, 401])
  })

  it('rejects an access token as refresh and a refresh token as bearer access', async () => {
    const result = await login()
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', `refresh_token=${result.body.accessToken}`).expect(401)
    await request(app.getHttpServer()).get('/api/v1/auth/me').auth(tokenFrom(cookies(result)), { type: 'bearer' }).expect(401)
  })

  it('rejects expired and tampered refresh credentials even if their digest is saved', async () => {
    const sid = randomUUID()
    const token = jwt.sign({ sub: user.id, tokenUse: 'refresh', jti: randomUUID(), sid }, { privateKey, algorithm: 'RS256', expiresIn: -1 })
    user.refreshTokenHash = sessionCredential(sid, token)
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', `refresh_token=${token}`).expect(401)
    const good = await login()
    const parts = tokenFrom(cookies(good)).split('.')
    parts[1] = Buffer.from(JSON.stringify({ sub: user.id, tokenUse: 'refresh', exp: 9999999999 })).toString('base64url')
    const tampered = parts.join('.')
    user.refreshTokenHash = sessionCredential(sid, tampered)
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', `refresh_token=${tampered}`).expect(401)
  })

  it('does not accept body refresh credentials or user IDs as authority', async () => {
    const result = await login()
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').send({ refreshToken: tokenFrom(cookies(result)), userId: user.id }).expect(401)
  })

  it('revokes bearer and refresh access on logout without needing a live access token', async () => {
    const result = await login()
    const logout = await request(app.getHttpServer()).post('/api/v1/auth/logout').set('Cookie', cookies(result)).expect(200)
    expect(logout.headers['set-cookie'][0]).toMatch(/Expires=Thu, 01 Jan 1970/)
    await request(app.getHttpServer()).get('/api/v1/auth/me').auth(result.body.accessToken, { type: 'bearer' }).expect(401)
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', cookies(result)).expect(401)
  })

  it('rejects cross-origin and sibling-subdomain cookie mutations', async () => {
    await request(app.getHttpServer()).post('/api/v1/auth/logout').set('Origin', 'https://evil.example.test').expect(403)
    await request(app.getHttpServer()).post('/api/v1/auth/logout').set('Origin', 'https://app.example.test').expect(200)
  })

  it('refuses refresh after account deactivation', async () => {
    const result = await login()
    user.isActive = false
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', cookies(result)).expect(401)
  })

  it('stores reset-token digests and consumes reset links once while revoking the session', async () => {
    const first = await login()
    await request(app.getHttpServer()).post('/api/v1/auth/forgot-password').send({ email: user.email }).expect(200)
    const rawToken = email.sendPasswordResetLink.mock.calls[0][2]
    expect(user.passwordResetToken).toBe(tokenDigest(rawToken))
    expect(user.passwordResetExpiry!.getTime() - Date.now()).toBeLessThanOrEqual(15 * 60 * 1000)
    await request(app.getHttpServer()).post('/api/v1/auth/reset-password').send({ token: rawToken, newPassword: 'ChangedPassword123!' }).expect(200)
    await request(app.getHttpServer()).post('/api/v1/auth/reset-password').send({ token: rawToken, newPassword: 'ChangedPassword123!' }).expect(400)
    await request(app.getHttpServer()).get('/api/v1/auth/me').auth(first.body.accessToken, { type: 'bearer' }).expect(401)
  })

  it('actually throttles repeated login attempts', async () => {
    for (let i = 0; i < 5; i++) await login().expect(200)
    await login().expect(429)
  })

  it('sets OAuth state and rejects callbacks without matching state before contacting Google', async () => {
    const start = await request(app.getHttpServer()).get('/api/v1/auth/google').expect(302)
    const location = new URL(start.headers.location)
    expect(location.searchParams.get('state')).toMatch(/^[a-f0-9]{64}$/)
    expect(start.headers['set-cookie'][0]).toContain('oauth_state=')
    await request(app.getHttpServer()).get('/api/v1/auth/google/callback?code=unused&state=wrong').expect(401)
  })

  it('redirects a successful Google callback without tokens in its URL or body', async () => {
    users.findByGoogleId.mockImplementation(async () => ({ ...user, googleId: 'google-test' }))
    const response = { cookie: jest.fn(), setHeader: jest.fn(), redirect: jest.fn() }
    await app.get(AuthController).googleCallback({ user: { googleId: 'google-test', email: user.email, firstName: 'Test', lastName: 'Student' } } as any, response as any)
    expect(response.redirect).toHaveBeenCalledWith('https://app.example.test/auth/callback')
    expect(response.cookie.mock.calls[0][0]).toBe('refresh_token')
  })

  it('uses one response for unknown, wrong-password, OAuth-only and disabled logins', async () => {
    const endpoint = () => request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: user.email, password: 'Wrong password' })
    const wrong = await endpoint().expect(401)
    users.findByEmailWithSecrets.mockImplementationOnce(async () => null)
    const missing = await endpoint().expect(401)
    const hash = user.passwordHash
    user.passwordHash = null
    const oauth = await endpoint().expect(401)
    user.passwordHash = hash
    user.isActive = false
    const disabled = await endpoint().expect(401)
    for (const result of [missing, oauth, disabled]) expect(result.body).toEqual(wrong.body)
    expect(wrong.body.message).toBe('Invalid email or password.')
  })

  it('does not automatically link a matching email to Google', async () => {
    await expect(app.get(AuthService).googleAuth({ googleId: 'unlinked-google-subject', email: user.email, firstName: 'Test', lastName: 'Student', avatarUrl: null })).rejects.toThrow('not linked')
    expect(users.updateRefreshToken).not.toHaveBeenCalled()
    expect(users.markEmailVerified).not.toHaveBeenCalled()
  })

  it('returns the same recovery response for eligible, missing, disabled and OAuth-only accounts', async () => {
    const recover = () => request(app.getHttpServer()).post('/api/v1/auth/forgot-password').send({ email: user.email })
    const known = await recover().expect(200)
    expect(email.sendPasswordResetLink).toHaveBeenCalledTimes(1)
    users.findByEmailWithSecrets.mockImplementationOnce(async () => null)
    const missing = await recover().expect(200)
    user.isActive = false
    const disabled = await recover().expect(200)
    user.isActive = true
    user.passwordHash = null
    const oauth = await recover().expect(200)
    for (const result of [missing, disabled, oauth]) expect(result.body).toEqual(known.body)
    expect(email.sendPasswordResetLink).toHaveBeenCalledTimes(1)
  })

  it('does not expose SMTP failures through recovery responses', async () => {
    email.sendPasswordResetLink.mockRejectedValue(new Error('provider failure'))
    const response = await request(app.getHttpServer()).post('/api/v1/auth/forgot-password').send({ email: user.email }).expect(200)
    expect(response.body.message).toMatch(/^If an account exists/)
    expect(response.body).not.toHaveProperty('token')
  })

  it('rejects reset links after suspension and for OAuth-only accounts', async () => {
    const token = 'a'.repeat(64)
    user.passwordResetToken = tokenDigest(token)
    user.passwordResetExpiry = new Date(Date.now() + 600000)
    user.isActive = false
    const reset = () => request(app.getHttpServer()).post('/api/v1/auth/reset-password').send({ token, newPassword: 'ChangedPassword123!' })
    await reset().expect(400)
    user.isActive = true
    user.passwordHash = null
    await reset().expect(400)
    expect(users.resetPassword).not.toHaveBeenCalled()
  })

  it('does not claim an OTP was delivered if email failed', async () => {
    email.sendOtp.mockRejectedValue(new Error('SMTP unavailable'))
    await request(app.getHttpServer()).post('/api/v1/auth/send-otp').send({ email: user.email }).expect(503)
  })

  it('verifies email without marking the phone verified and rejects consumed OTPs', async () => {
    user.isEmailVerified = false
    user.emailOtpExpiry = new Date(Date.now() + 600000)
    await request(app.getHttpServer()).post('/api/v1/auth/verify-otp').send({ email: user.email, otp: '4321' }).expect(200)
    expect(user.isPhoneVerified).toBe(false)
    await request(app.getHttpServer()).post('/api/v1/auth/verify-otp').send({ email: user.email, otp: '4321' }).expect(400)
  })
})
