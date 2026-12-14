import {
  Injectable,
  Logger,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import * as bcrypt from 'bcrypt'
import { createPrivateKey, createPublicKey, randomUUID, randomInt } from 'crypto'
import { UsersService } from '../modules/users/users.service'
import { EmailService } from '../modules/email/email.service'
import { RegisterDto } from './dto/register.dto'
import { LoginDto } from './dto/login.dto'
import { GoogleProfile } from './strategies/google.strategy'
import { User } from '../modules/users/entities/user.entity'
import { JwtPayload } from './strategies/jwt.strategy'
import { randomBytes } from 'crypto'
import { publicUser, tokenDigest, sessionCredential, REFRESH_TTL_SECONDS } from './session'
import { AccountSettingsDto, ChangePasswordDto } from './dto/account-settings.dto'

const BCRYPT_ROUNDS = 12
// Non-account hash keeps missing/OAuth-only login attempts on a bcrypt path too.
const DUMMY_PASSWORD_HASH = '$2b$12$sJWvUw/w54i5g79qQ4BQyeN9cEfQACF1NphMBUkm1n7sV7ra9o3t2'
const RECOVERY_MESSAGE = 'If an account exists for this email address, you will receive password reset instructions.'

export interface AuthTokens {
  accessToken: string
  refreshToken: string
  user: Partial<User>
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name)

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly emailService: EmailService,
  ) {}

  async register(dto: RegisterDto): Promise<{ message: string; email: string }> {
    const existing = await this.usersService.findByEmail(dto.email)
    if (existing) {
      throw new ConflictException('This email is already registered. Please sign in instead.')
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS)
    const user = await this.usersService.createLocal({
      firstName: dto.firstName,
      lastName: dto.lastName,
      email: dto.email,
      passwordHash,
      phone: dto.phone,
      targetCountry: dto.targetCountry,
    })

    // Automatically send OTP code to Gmail on signup
    await this.sendOtp(user.email)

    return {
      message: 'Verification code sent to your email. Please verify OTP to activate your account.',
      email: user.email,
    }
  }

  async login(dto: LoginDto): Promise<AuthTokens> {
    const user = await this.usersService.findByEmailWithSecrets(dto.email)

    const passwordMatch = await bcrypt.compare(dto.password, user?.passwordHash || DUMMY_PASSWORD_HASH)
    if (!user || !user.passwordHash || !passwordMatch || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password.')
    }

    if (!user.isEmailVerified) {
      await this.sendOtp(user.email)
      throw new UnauthorizedException('Please verify your email using the code we sent to your inbox.')
    }

    return this.issueTokens(user)
  }

  async googleAuth(profile: GoogleProfile): Promise<AuthTokens> {
    if (!profile.email || !profile.googleId) throw new BadRequestException('Google identity is incomplete')

    let user = await this.usersService.findByGoogleId(profile.googleId)
    if (!user) {
      const existing = await this.usersService.findByEmail(profile.email)
      if (existing) {
        throw new UnauthorizedException('Google sign-in is not linked to this account. Sign in with your existing method.')
      }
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
    const digest = sessionCredential(payload.sid!, incomingRefreshToken)
    if (!user || !user.isActive || !user.isEmailVerified || user.refreshTokenHash !== digest) {
      throw new UnauthorizedException('Invalid session. Please sign in again.')
    }
    return this.issueTokens(user, digest, payload.sid)
  }

  async logout(incomingRefreshToken?: string): Promise<void> {
    if (!incomingRefreshToken) return
    let payload: JwtPayload
    try {
      payload = await this.verifyRefreshToken(incomingRefreshToken)
    } catch {
      return // Clear expired/invalid browser cookies without revoking another session.
    }
    await this.usersService.revokeRefreshToken(payload.sub, sessionCredential(payload.sid!, incomingRefreshToken))
  }

  private async verifyRefreshToken(token: string): Promise<JwtPayload> {
    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        algorithms: ['RS256'],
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
    const updated = await this.usersService.updateSettings(user.id, { ...dto, ...(dto.phone !== undefined ? { phone } : {}) }, phone !== user.phone)
    return publicUser(updated)
  }

  async changePassword(user: User, dto: ChangePasswordDto) {
    const credentials = await this.usersService.findByEmailWithSecrets(user.email)
    if (!credentials?.passwordHash) throw new BadRequestException('Password setup is not available for this Google account. Continue signing in with Google.')
    if (!await bcrypt.compare(dto.currentPassword, credentials.passwordHash)) throw new BadRequestException('Current password is incorrect')
    if (await bcrypt.compare(dto.newPassword, credentials.passwordHash)) throw new BadRequestException('Choose a different new password')
    const hash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS)
    if (!await this.usersService.changePassword(user.id, credentials.passwordHash, hash)) throw new UnauthorizedException('Account changed. Please sign in again.')
    return { message: 'Password changed. Please sign in again.' }
  }

  // ── OTP ────────────────────────────────────────────────────

  async sendOtp(email: string): Promise<{ message: string }> {
    const user = await this.usersService.findByEmail(email)
    if (!user) throw new NotFoundException('User not found')

    if (!user.isActive) throw new UnauthorizedException('Account has been deactivated')
    const otp = randomInt(1000, 10000).toString()
    const expiry = new Date(Date.now() + 10 * 60 * 1000) // 10 min

    await this.usersService.saveOtp(user.id, otp, expiry)
    try {
      await this.emailService.sendOtp(user.email, user.firstName, otp)
    } catch {
      this.logger.warn('Verification email delivery failed')
      throw new ServiceUnavailableException('Could not send your code. Please request a new code shortly.')
    }

    return { message: 'OTP sent to your email' }
  }

  async verifyOtp(email: string, otp: string): Promise<AuthTokens & { message: string }> {
    const user = await this.usersService.findByEmailWithOtp(email)
    if (user && !user.isActive) throw new UnauthorizedException('Account has been deactivated')
    if (!user || !user.emailOtp) throw new BadRequestException('OTP not found or already verified — request a new one')
    if (!user.emailOtpExpiry || new Date() >= user.emailOtpExpiry) throw new BadRequestException('OTP has expired — request a new one')
    if (user.emailOtp !== otp) throw new BadRequestException('Invalid OTP. Please check the 4-digit code in your email.')

    const consumed = await this.usersService.consumeEmailOtp(user.id, otp)
    if (!consumed) throw new BadRequestException('OTP has expired or was already used')

    const fullUser = await this.usersService.findById(user.id)
    const tokens = await this.issueTokens(fullUser!)

    return {
      message: 'Email verified successfully! Welcome to AbroadOS.',
      ...tokens,
    }
  }

  // ── Internal ────────────────────────────────────────────────

  private async issueTokens(user: User, previousDigest?: string, sessionId: string = randomUUID()): Promise<AuthTokens> {
    const payload: JwtPayload = { sub: user.id, email: user.email, role: user.role }

    const rawPrivate = this.config.get<string>('JWT_PRIVATE_KEY')!.replace(/\\n/g, '\n')
    const privateKey = createPrivateKey(rawPrivate)

    const refreshToken = await this.jwtService.signAsync({ ...payload, tokenUse: 'refresh', sid: sessionId }, {
      algorithm: 'RS256', privateKey: privateKey as any,
      expiresIn: REFRESH_TTL_SECONDS, jwtid: randomUUID(),
    })
    const digest = sessionCredential(sessionId, refreshToken)
    const accessToken = await this.jwtService.signAsync({ ...payload, tokenUse: 'access', sid: sessionId }, {
      algorithm: 'RS256', privateKey: privateKey as any, expiresIn: 15 * 60,
    })

    if (previousDigest) {
      const rotated = await this.usersService.rotateRefreshToken(user.id, previousDigest, digest)
      if (!rotated) throw new UnauthorizedException('Session already refreshed or revoked')
    } else {
      await this.usersService.updateRefreshToken(user.id, digest)
    }
    return { accessToken, refreshToken, user: publicUser(user) }
  }

  // ── Forgot Password ────────────────────────────────────────────────────────

  async forgotPassword(email: string): Promise<{ message: string }> {
    const user = await this.usersService.findByEmailWithSecrets(email)
    // Recovery cannot activate suspended accounts or silently create a password
    // for an OAuth-only identity. That needs a separately authenticated workflow.
    if (user?.isActive && user.passwordHash) {
      const token = randomBytes(32).toString('hex')
      const expiry = new Date(Date.now() + 15 * 60 * 1000)
      await this.usersService.savePasswordResetToken(user.id, tokenDigest(token), expiry)
      try {
        await this.emailService.sendPasswordResetLink(user.email, user.firstName, token)
      } catch {
        // Same public response regardless of account existence or SMTP failure.
        // No provider exception/token/address is written to the application log.
        this.logger.warn('Password recovery email delivery failed')
      }
    }
    return { message: RECOVERY_MESSAGE }
  }

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    const user = await this.usersService.findByPasswordResetToken(tokenDigest(token))
    if (!user || !user.isActive || !user.passwordHash) throw new BadRequestException('Invalid or expired reset token')
    if (!user.passwordResetExpiry || new Date() >= user.passwordResetExpiry) throw new BadRequestException('Reset link has expired')

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS)
    const updated = await this.usersService.resetPassword(user.id, tokenDigest(token), passwordHash)
    if (!updated) throw new BadRequestException('Invalid or expired reset token')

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
