import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
  Header,
  UnauthorizedException,
  Patch,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Throttle } from '@nestjs/throttler'
import type { Request, Response } from 'express'
import { IsEmail, IsString, IsNotEmpty, MinLength, IsByteLength, Matches } from 'class-validator'
import { Transform } from 'class-transformer'
import { AuthService, AuthTokens } from './auth.service'
import { RegisterDto } from './dto/register.dto'
import { LoginDto } from './dto/login.dto'
import { Public } from '../common/decorators/public.decorator'
import { CurrentUser } from '../common/decorators/current-user.decorator'
import { User } from '../modules/users/entities/user.entity'
import { AUTH_COOKIE_PATH, REFRESH_COOKIE, REFRESH_TTL_SECONDS, publicUser } from './session'
import { GoogleOAuthGuard } from './guards/google-oauth.guard'
import { AuthOriginGuard } from './guards/auth-origin.guard'
import { AccountSettingsDto, ChangePasswordDto } from './dto/account-settings.dto'

// ── Validated DTOs ────────────────────────────────────────────────────────────

class SendOtpDto {
  @IsEmail({}, { message: 'Please enter a valid email address' })
  @Transform(({ value }) => value?.toLowerCase().trim())
  email!: string
}

class VerifyOtpDto {
  @IsEmail({}, { message: 'Please enter a valid email address' })
  @Transform(({ value }) => value?.toLowerCase().trim())
  email!: string

  @IsString({ message: 'OTP is required' })
  @IsNotEmpty({ message: 'OTP cannot be empty' })
  @Matches(/^\d{4}$/, { message: 'Enter the 4-digit verification code' })
  otp!: string
}

class ForgotPasswordDto {
  @IsEmail({}, { message: 'Please enter a valid email address' })
  @Transform(({ value }) => value?.toLowerCase().trim())
  email!: string
}

class ForgotUsernameDto {
  @IsEmail({}, { message: 'Please enter a valid email address' })
  @Transform(({ value }) => value?.toLowerCase().trim())
  email!: string
}

class ResetPasswordDto {
  @IsString({ message: 'Token is required' })
  @IsNotEmpty({ message: 'Token cannot be empty' })
  @Matches(/^[a-f0-9]{64}$/)
  token!: string

  @IsString({ message: 'New password is required' })
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @IsByteLength(0, 72, { message: 'Password must fit within 72 UTF-8 bytes' })
  @Matches(/^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/, { message: 'Include an uppercase letter, number and special character' })
  newPassword!: string
}

// ─────────────────────────────────────────────────────────────────────────────

@Controller('auth')
@UseGuards(AuthOriginGuard)
@Throttle({ default: { limit: 10, ttl: 60000 } })
export class AuthController {
  constructor(private readonly authService: AuthService, private readonly config: ConfigService) {}

  private cookieOptions() {
    return {
      httpOnly: true,
      secure: this.config.get('NODE_ENV') === 'production',
      sameSite: 'lax' as const,
      path: AUTH_COOKIE_PATH,
    }
  }

  private sessionResponse(tokens: AuthTokens, res: Response) {
    res.setHeader('Cache-Control', 'no-store')
    res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
      ...this.cookieOptions(), maxAge: REFRESH_TTL_SECONDS * 1000,
    })
    return { accessToken: tokens.accessToken, user: tokens.user }
  }

  // ── Register / Login ────────────────────────────────────────────────────────

  @Public()
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto)
  }

  @Public()
  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    return this.sessionResponse(await this.authService.login(dto), res)
  }

  // ── OTP ─────────────────────────────────────────────────────────────────────

  @Public()
  @Post('send-otp')
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  sendOtp(@Body() dto: SendOtpDto) {
    return this.authService.sendOtp(dto.email)
  }

  @Public()
  @Post('verify-otp')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Body() dto: VerifyOtpDto, @Res({ passthrough: true }) res: Response) {
    const tokens = await this.authService.verifyOtp(dto.email, dto.otp)
    return { ...this.sessionResponse(tokens, res), message: tokens.message }
  }

  // ── Forgot password / username ───────────────────────────────────────────────

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email)
  }

  @Public()
  @Post('forgot-username')
  @HttpCode(HttpStatus.OK)
  forgotUsername(@Body() dto: ForgotUsernameDto) {
    return this.authService.forgotUsername(dto.email)
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.newPassword)
  }

  // ── Token refresh / logout ───────────────────────────────────────────────────

  @Public()
  @Post('refresh')
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store')
    try {
      return this.sessionResponse(await this.authService.refreshTokens(req.cookies?.[REFRESH_COOKIE]), res)
    } catch (error) {
      if (error instanceof UnauthorizedException) res.clearCookie(REFRESH_COOKIE, this.cookieOptions())
      throw error
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.authService.logout(req.cookies?.[REFRESH_COOKIE])
    res.clearCookie(REFRESH_COOKIE, this.cookieOptions())
    res.setHeader('Cache-Control', 'no-store')
    return { message: 'Logged out' }
  }

  // ── Google OAuth ─────────────────────────────────────────────────────────────

  @Public()
  @Get('google')
  @UseGuards(GoogleOAuthGuard)
  googleLogin() {
    // Passport redirects to Google
  }

  @Public()
  @Get('google/callback')
  @UseGuards(GoogleOAuthGuard)
  async googleCallback(
    @Req() req: Request & { user: any },
    @Res() res: Response,
  ) {
    const tokens      = await this.authService.googleAuth(req.user)
    const frontendUrl = this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000'

    const url = new URL('/auth/callback', frontendUrl)
    this.sessionResponse(tokens, res)
    res.redirect(url.toString())
  }

  // ── Me (protected) ───────────────────────────────────────────────────────────

  @Get('me')
  @Header('Cache-Control', 'no-store')
  me(@CurrentUser() user: User) {
    return publicUser(user)
  }

  @Get('settings')
  @Header('Cache-Control', 'no-store')
  settings(@CurrentUser() user: User) { return publicUser(user) }

  @Patch('settings')
  @Header('Cache-Control', 'no-store')
  updateSettings(@CurrentUser() user: User, @Body() dto: AccountSettingsDto) {
    return this.authService.updateSettings(user, dto)
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async changePassword(@CurrentUser() user: User, @Body() dto: ChangePasswordDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.changePassword(user, dto)
    res.clearCookie(REFRESH_COOKIE, this.cookieOptions())
    res.setHeader('Cache-Control', 'no-store')
    return result
  }
}
