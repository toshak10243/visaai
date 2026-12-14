import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ForbiddenException,
  BadRequestException,
  Header,
  HttpCode,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  IsString,
  IsEmail,
  IsIn,
  MinLength,
  MaxLength,
  Matches,
  IsOptional,
  IsBoolean,
  Equals,
} from 'class-validator';
import { Transform } from 'class-transformer';
import type { Request } from 'express';
import { AuthSecurityService } from './auth-security.service';
import { AuthOriginGuard } from './guards/auth-origin.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { User } from '../modules/users/entities/user.entity';
import { UsersService } from '../modules/users/users.service';
import { hashPassword, verifyPassword } from './passwords';

class ReasonDto {
  @IsIn(['suspend', 'activate', 'role', 'revoke_sessions']) action!:
    'suspend' | 'activate' | 'role' | 'revoke_sessions';
  @IsString() @MinLength(5) @MaxLength(500) reason!: string;
  @IsOptional() @IsIn(['student', 'consultant', 'admin']) role?: string;
}
class EmailDto {
  @IsEmail()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.toLowerCase().trim() : value,
  )
  email!: string;
}
class ContactDto extends EmailDto {
  @IsOptional() @IsString() @MaxLength(512) currentPassword?: string;
}
class CodeDto extends EmailDto {
  @Matches(/^\d{6}$/) otp!: string;
}
class ReauthDto {
  @IsOptional() @IsString() @MaxLength(512) currentPassword?: string;
}
class ConsentDto {
  @IsString() @MaxLength(100) termsVersion!: string;
  @IsString() @MaxLength(100) privacyVersion!: string;
  @Equals(true) termsAccepted!: boolean;
  @Equals(true) privacyAccepted!: boolean;
  @IsBoolean() marketingConsent!: boolean;
}
class InvitationDto {
  @Matches(/^[a-f0-9]{64}$/) token!: string;
  @IsString() @MinLength(1) @MaxLength(50) firstName!: string;
  @IsOptional() @IsString() @MaxLength(50) lastName?: string;
  @IsString() @MinLength(15) @MaxLength(256) password!: string;
}
type Account = User & { authSessionId: string };
@Controller('auth')
@UseGuards(AuthOriginGuard)
export class AuthAdministrationController {
  constructor(
    private readonly security: AuthSecurityService,
    private readonly users: UsersService,
  ) {}
  private admin(user: User) {
    if (user.role !== 'admin')
      throw new ForbiddenException('Administrator access required');
  }
  private async reauth(user: User, password: string | undefined) {
    const current = await this.users.findByEmailWithSecrets(user.email);
    if (
      user.provider === 'google' &&
      !current?.passwordHash &&
      (await this.security.recentSession(
        user.id,
        (user as Account).authSessionId,
      ))
    )
      return;
    if (
      !current?.passwordHash ||
      !password ||
      !(await verifyPassword(password, current.passwordHash))
    )
      throw new BadRequestException(
        'Current password is incorrect or password reauthentication is unavailable',
      );
  }
  @Public() @Get('policies') policies() {
    return this.security.policies();
  }
  @Get('sessions') @Header('Cache-Control', 'no-store') sessions(
    @CurrentUser() user: Account,
  ) {
    return this.security.sessions(user.id, user.authSessionId);
  }
  @Delete('sessions/:id') revoke(
    @CurrentUser() user: Account,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.security
      .revoke(user.id, id)
      .then(() => ({ message: 'Session revoked' }));
  }
  @Post('logout-all') @HttpCode(200) async all(@CurrentUser() user: Account) {
    await this.security.revokeAll(user.id, 'logout_all');
    await this.security.event(user.id, 'logout_all');
    return { message: 'All sessions revoked' };
  }
  @Get('history') @Header('Cache-Control', 'no-store') history(
    @CurrentUser() user: User,
  ) {
    return this.security.history(user.id);
  }
  @Get('account-controls') @Header('Cache-Control', 'no-store') controls(
    @CurrentUser() user: User,
  ) {
    return this.security.accountControls(user.id);
  }
  @Post('consent') async consent(
    @CurrentUser() user: User,
    @Body() dto: ConsentDto,
  ) {
    this.security.assertPolicies(dto.termsVersion, dto.privacyVersion);
    await this.security.recordConsent(user.id, dto.marketingConsent);
    return { message: 'Consent preferences recorded' };
  }
  @Post('deletion-request') async deletion(
    @CurrentUser() user: User,
    @Body() dto: ReauthDto,
  ) {
    await this.reauth(user, dto.currentPassword);
    return this.security.deletionRequest(user.id);
  }
  @Post('email-change/request') async contact(
    @CurrentUser() user: User,
    @Body() dto: ContactDto,
    @Req() req: Request,
  ) {
    await this.reauth(user, dto.currentPassword);
    return this.security.requestCode(
      dto.email,
      req.ip,
      'email_change',
      user.id,
    );
  }
  @Post('email-change/verify') async verify(
    @CurrentUser() user: User,
    @Body() dto: CodeDto,
    @Req() req: Request,
  ) {
    await this.security.verifyCode(
      dto.email,
      dto.otp,
      req.ip,
      'email_change',
      user.id,
    );
    return { message: 'Email updated. Sign in again.' };
  }
  @Get('admin/users') @Header('Cache-Control', 'no-store') accounts(
    @CurrentUser() user: User,
    @Query('q') q: string,
  ) {
    this.admin(user);
    return this.security.adminUsers(typeof q === 'string' ? q : '');
  }
  @Post('admin/users/:id') administer(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReasonDto,
  ) {
    this.admin(user);
    return this.security.administer(
      user.id,
      id,
      dto.action,
      dto.reason,
      dto.role,
    );
  }
  @Get('admin/events') @Header('Cache-Control', 'no-store') events(
    @CurrentUser() user: User,
  ) {
    this.admin(user);
    return this.security.adminEvents();
  }
  @Post('admin/invitations') invite(
    @CurrentUser() user: User,
    @Body() dto: EmailDto,
  ) {
    this.admin(user);
    return this.security.invite(user.id, dto.email);
  }
  @Public() @Post('invitations/accept') async accept(
    @Body() dto: InvitationDto,
    @Req() req: Request,
  ) {
    await this.security.rate(
      'invitation-accept-ip',
      req.ip || 'unknown',
      10,
      3600,
    );
    if (!(await this.security.invitationAvailable(dto.token)))
      throw new BadRequestException('Invalid or expired invitation');
    return this.security.acceptInvitation(
      dto.token,
      dto.firstName,
      dto.lastName || '',
      await hashPassword(dto.password),
    );
  }
}
