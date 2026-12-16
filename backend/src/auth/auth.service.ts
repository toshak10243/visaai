import {
  Injectable,
  Logger,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import { createPrivateKey, createPublicKey, randomUUID } from 'crypto'
import { UsersService } from '../modules/users/users.service'
import { EmailService } from '../modules/email/email.service'
import { RegisterDto } from './dto/register.dto'
import { LoginDto } from './dto/login.dto'
import { GoogleProfile } from './strategies/google.strategy'
import { User } from '../modules/users/entities/user.entity'
import { JwtPayload } from './strategies/jwt.strategy'
import { randomBytes } from 'crypto'
import { publicUser, tokenDigest } from './session'
import { AuthSecurityService } from './auth-security.service'
import { hashPassword, verifyPassword, upgradeLegacyPassword } from './passwords'
import { AccountSettingsDto, ChangePasswordDto } from './dto/account-settings.dto'

// Non-account hash keeps missing/OAuth-only login attempts on a bcrypt path too.
const DUMMY_PASSWORD_HASH = '$2b$12$sJWvUw/w54i5g79qQ4BQyeN9cEfQACF1NphMBUkm1n7sV7ra9o3t2'
const RECOVERY_MESSAGE = 'If an account exists for this email address, you will receive password reset instructions.'

export interface AuthTokens {
  accessToken: string
  refreshToken: string
  user: Partial<User>
  rememberMe: boolean
  expiresAt: Date
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name)

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly emailService: EmailService,
    private readonly security: AuthSecurityService,
  ) {}

  async register(dto: RegisterDto, ip = 'unknown'): Promise<{ message: string; email: string }> {
    this.security.assertPolicies(dto.termsVersion,dto.privacyVersion)
    await this.security.rate('registration-ip',ip,10,3600)
    const existing = await this.usersService.findByEmail(dto.email)
    if (existing) {
      throw new ConflictException('This email is already registered. Please sign in instead.')
    }

    const passwordHash = await hashPassword(dto.password)
    const user = await this.usersService.createLocal({
      firstName: dto.firstName,
      lastName: dto.lastName || '',
      email: dto.email,
      passwordHash,
      phone: dto.phone,
      targetCountry: dto.targetCountry,
    })

    await this.security.recordConsent(user.id, dto.marketingConsent || false)
    await this.security.event(user.id, 'registered')
    // Verification mail is encrypted at rest and delivered by the auth outbox.
    await this.sendOtp(user.email, ip)

    return {
      message: 'Verification requested. Check your inbox for your code.',
      email: user.email,
    }
  }

  async login(dto: LoginDto, device = 'Unknown browser', ip = 'unknown'): Promise<AuthTokens> {
    await this.security.rate('login-account', dto.email, 10, 900)
    await this.security.rate('login-ip', ip, 60, 900)
    const user = await this.usersService.findByEmailWithSecrets(dto.email)

    const passwordMatch = await verifyPassword(dto.password, user?.passwordHash || DUMMY_PASSWORD_HASH)
    if (!user || !user.passwordHash || !passwordMatch || !user.isActive) {
      await this.security.event(user?.id || null, 'login_failed')
      throw new UnauthorizedException('Invalid email or password.')
    }

    if (!user.isEmailVerified) {
      await this.sendOtp(user.email, ip)
      throw new UnauthorizedException('Please verify your email using the code we sent to your inbox.')
    }

    const upgraded=await upgradeLegacyPassword(dto.password,user.passwordHash)
    if(upgraded){if(!await this.usersService.upgradePasswordHash(user.id,user.passwordHash,upgraded))throw new UnauthorizedException('Credentials changed. Sign in again.');user.passwordHash=upgraded}
    await this.security.event(user.id, 'login_succeeded')
    return this.issueTokens(user, undefined, undefined, dto.rememberMe || false, device)
  }

  async beginGoogleLink(user:User, currentPassword:string, sessionId:string) {
    const credentials=await this.usersService.findByEmailWithSecrets(user.email)
    if(!credentials?.passwordHash || !await verifyPassword(currentPassword,credentials.passwordHash))throw new UnauthorizedException('Current password required')
    return this.jwtService.signAsync({sub:user.id,sid:sessionId,tokenUse:'google_link'},{algorithm:'RS256',privateKey:createPrivateKey(this.config.getOrThrow<string>('JWT_PRIVATE_KEY').replace(/\\n/g,'\n')) as any,issuer:this.config.get('AUTH_JWT_ISSUER') || 'abroados-api',audience:'abroados-google-link',expiresIn:300,jwtid:randomUUID()})
  }

  async googleAuth(profile: GoogleProfile, linkToken?:string): Promise<AuthTokens> {
    if (!profile.email || !profile.googleId) throw new BadRequestException('Google identity is incomplete')

    if(linkToken){
      let link:{sub:string;sid:string;tokenUse:string;jti:string}
      try{link=await this.jwtService.verifyAsync(linkToken,{algorithms:['RS256'],publicKey:createPublicKey(this.config.getOrThrow<string>('JWT_PUBLIC_KEY').replace(/\\n/g,'\n')) as any,issuer:this.config.get('AUTH_JWT_ISSUER') || 'abroados-api',audience:'abroados-google-link'})}catch{throw new UnauthorizedException('Google linking expired')}
      if(link.tokenUse!=='google_link' || !await this.security.activeSession(link.sub,link.sid))throw new UnauthorizedException('Google linking requires an active session')
      await this.security.rate('google-link-use',link.jti,1,300)
      await this.security.linkGoogle(link.sub,profile.googleId)
      return this.issueTokens(await this.usersService.findById(link.sub))
    }
    let user = await this.usersService.findByGoogleId(profile.googleId)
    if (!user) {
      const existing = await this.usersService.findByEmail(profile.email)
      if (existing) {
        throw new UnauthorizedException({ message: 'Google sign-in is not linked to this account. Sign in with your existing method.', oauthCode: 'LINK_REQUIRED' })
      }
      const policies=this.security.policies()
      this.security.assertPolicies(policies.termsVersion,policies.privacyVersion)
      user = await this.usersService.createFromGoogle(profile)
    }

    if (!user.isActive) throw new UnauthorizedException('Account has been deactivated')
    if (!user.isEmailVerified) {
      await this.usersService.markEmailVerified(user.id)
      user.isEmailVerified = true
    }

    return this.issueTokens(user)
  }

  async refreshTokens(incomingRefreshToken?: string): Promise<AuthTokens> {
    if (!incomingRefreshToken) {
      throw new UnauthorizedException('Refresh token is required')
    }

    const payload = await this.verifyRefreshToken(incomingRefreshToken)
    const user = await this.usersService.findByIdWithSecrets(payload.sub)
    if (!user || !user.isActive || !user.isEmailVerified) throw new UnauthorizedException('Invalid session. Please sign in again.')
    return this.issueTokens(user, tokenDigest(incomingRefreshToken), payload.sid)
  }

  async logout(incomingRefreshToken?: string): Promise<void> {
    if (!incomingRefreshToken) return
    try { const payload = await this.verifyRefreshToken(incomingRefreshToken); await this.security.revoke(payload.sub, payload.sid!); } catch { /* Invalid cookies are still cleared by controller. */ }
  }

  private async verifyRefreshToken(token: string): Promise<JwtPayload> {
    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        algorithms: ['RS256'], issuer: this.config.get('AUTH_JWT_ISSUER') || 'abroados-api', audience: this.config.get('AUTH_JWT_AUDIENCE') || 'abroados-web',
        publicKey: createPublicKey(this.config.getOrThrow<string>('JWT_PUBLIC_KEY').replace(/\\n/g, '\n')) as any,
      })
      if (payload.tokenUse !== 'refresh' || typeof payload.sub !== 'string' || !payload.sub ||
          typeof payload.jti !== 'string' || !payload.jti || typeof payload.sid !== 'string' || !payload.sid || typeof payload.exp !== 'number') {
        throw new Error('Invalid refresh claims')
      }
      return payload
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token')
    }
  }

  async updateSettings(user: User, dto: AccountSettingsDto) {
    const phone = dto.phone === undefined ? user.phone : dto.phone || null
    const preferences = dto.notificationPreferences ?? user.notificationPreferences
    if (preferences?.whatsapp && !phone) throw new BadRequestException('Add a phone number before enabling WhatsApp notifications')
    const {currentPassword,...settings}=dto
    if(phone!==user.phone){const credentials=await this.usersService.findByEmailWithSecrets(user.email);const recentGoogle=user.provider==='google' && !credentials?.passwordHash && await this.security.recentSession(user.id,(user as User & {authSessionId:string}).authSessionId);if(!recentGoogle && (!credentials?.passwordHash || !currentPassword || !await verifyPassword(currentPassword,credentials.passwordHash)))throw new BadRequestException('Confirm your password or sign in again with Google to change your phone number.')}
    const updated = await this.usersService.updateSettings(user.id, { ...settings, ...(dto.phone !== undefined ? { phone } : {}) }, phone !== user.phone)
    return publicUser(updated)
  }

  async changePassword(user: User, dto: ChangePasswordDto) {
    const credentials = await this.usersService.findByEmailWithSecrets(user.email)
    if (!credentials?.passwordHash) throw new BadRequestException('Password setup is not available for this Google account. Continue signing in with Google.')
    if (!await verifyPassword(dto.currentPassword, credentials.passwordHash)) throw new BadRequestException('Current password is incorrect')
    if (await verifyPassword(dto.newPassword, credentials.passwordHash)) throw new BadRequestException('Choose a different new password')
    const hash = await hashPassword(dto.newPassword)
    if (!await this.usersService.changePassword(user.id, credentials.passwordHash, hash)) throw new UnauthorizedException('Account changed. Please sign in again.')
    await this.security.revokeAll(user.id, 'password_changed')
    await this.security.event(user.id, 'password_changed')
    await this.security.enqueue(user.id, {to:user.email,subject:'DigiAbroad password changed',text:'Your password was changed and sessions were revoked. Contact support if you did not authorize this.'})
    return { message: 'Password changed. Please sign in again.' }
  }

  // ── OTP ────────────────────────────────────────────────────

  async sendOtp(email: string, ip = 'unknown') { return this.security.requestCode(email, ip) }

  async verifyOtp(email: string, otp: string, ip = 'unknown'): Promise<AuthTokens & { message: string }> {
    const id = await this.security.verifyCode(email, otp, ip)
    const user = await this.usersService.findById(id)
    return { ...await this.issueTokens(user), message: 'Email verified successfully.' }
  }

  // ── Internal ────────────────────────────────────────────────

  private async issueTokens(user: User, previousDigest?: string, sessionId: string = randomUUID(), remember = false, device = 'Unknown browser'): Promise<AuthTokens> {
    const existing = previousDigest ? await this.security.activeSession(user.id, sessionId) : undefined
    if (previousDigest && !existing) throw new UnauthorizedException('Session expired')
    const lifetime = existing ? Math.max(1, Math.floor((new Date(existing.expires_at).getTime()-Date.now())/1000)) : this.security.setting(remember ? 'AUTH_REMEMBER_SECONDS' : 'AUTH_SESSION_SECONDS', remember ? 2592000 : 86400)
    const options = { algorithm: 'RS256' as const, privateKey: createPrivateKey(this.config.getOrThrow<string>('JWT_PRIVATE_KEY').replace(/\\n/g, '\n')) as any, issuer:this.config.get<string>('AUTH_JWT_ISSUER') || 'abroados-api', audience:this.config.get<string>('AUTH_JWT_AUDIENCE') || 'abroados-web' }
    const refreshToken = await this.jwtService.signAsync({sub:user.id,sid:sessionId,tokenUse:'refresh'}, {...options,expiresIn:lifetime,jwtid:randomUUID()})
    const accessToken = await this.jwtService.signAsync({sub:user.id,sid:sessionId,tokenUse:'access'}, {...options,expiresIn:Math.min(lifetime,this.security.setting('AUTH_ACCESS_SECONDS',900))})
    let session
    if (previousDigest) {
      const result = await this.security.rotate(user.id,sessionId,previousDigest,tokenDigest(refreshToken))
      if (result.state === 'concurrent') throw new ConflictException('Session refreshed by another request. Retry shortly.')
      if (result.state !== 'ok') throw new UnauthorizedException('Session revoked')
      session=result.session!
    } else session=await this.security.createSession(user.id,sessionId,tokenDigest(refreshToken),remember,device,user.passwordHash || undefined)
    Object.assign(user,{requiresLegalAcceptance:await this.security.needsConsent(user.id)})
    return {accessToken,refreshToken,user:publicUser(user),rememberMe:session.remember_me,expiresAt:session.expires_at}
  }

  // ── Forgot Password ────────────────────────────────────────────────────────

  async forgotPassword(email: string, ip = 'unknown'): Promise<{ message: string }> {
    await this.security.rate('recovery-account',email,5,3600)
    await this.security.rate('recovery-ip',ip,20,3600)
    const user = await this.usersService.findByEmailWithSecrets(email)
    // Recovery cannot activate suspended accounts or silently create a password
    // for an OAuth-only identity. That needs a separately authenticated workflow.
    if (user?.isActive && user.passwordHash) {
      const token = randomBytes(32).toString('hex')
      const expiry = new Date(Date.now() + 15 * 60 * 1000)
      await this.usersService.savePasswordResetToken(user.id, tokenDigest(token), expiry)
      const url = new URL('/reset-password', this.config.get<string>('FRONTEND_URL') || 'http://localhost:3000')
      url.searchParams.set('token', token)
      await this.security.enqueue(user.id, {to:user.email,subject:'Reset your DigiAbroad password',text:`Use this link to reset your password: ${url}. It expires in 15 minutes. If you did not request this, ignore this email.`})

    }
    return { message: RECOVERY_MESSAGE }
  }

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    const user = await this.usersService.findByPasswordResetToken(tokenDigest(token))
    if (!user || !user.isActive || !user.passwordHash) throw new BadRequestException('Invalid or expired reset token')
    if (!user.passwordResetExpiry || new Date() >= user.passwordResetExpiry) throw new BadRequestException('Reset link has expired')

    const passwordHash = await hashPassword(newPassword)
    const updated = await this.usersService.resetPassword(user.id, tokenDigest(token), passwordHash)
    if (!updated) throw new BadRequestException('Invalid or expired reset token')

    await this.security.revokeAll(user.id, 'password_reset')
    await this.security.event(user.id, 'password_reset')
    await this.security.enqueue(user.id,{to:user.email,subject:'DigiAbroad password reset completed',text:'Your password was reset and existing sessions were revoked. Contact support if you did not request this.'})
    return { message: 'Password updated successfully' }
  }

  // ── Forgot Username ────────────────────────────────────────────────────────

  async forgotUsername(email: string): Promise<{ message: string }> {
    const user = await this.usersService.findByEmail(email)
    if (!user) return { message: 'If that email exists, your username has been sent.' }

    // username = email prefix (or firstName if you prefer)
    const username = user.email.split('@')[0]
    await this.emailService.sendUsername(user.email, user.firstName, username)

    return { message: 'If that email exists, your username has been sent.' }
  }
}
