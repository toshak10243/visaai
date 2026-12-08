import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { PassportModule } from '@nestjs/passport'
import { APP_GUARD } from '@nestjs/core'
import { AuthService } from './auth.service'
import { AuthController } from './auth.controller'
import { JwtStrategy } from './strategies/jwt.strategy'
import { GoogleOAuthGuard } from './guards/google-oauth.guard'
import { AuthOriginGuard } from './guards/auth-origin.guard'
import { GoogleStrategy } from './strategies/google.strategy'
import { JwtAuthGuard } from './guards/jwt-auth.guard'
import { UsersModule } from '../modules/users/users.module'
import { EmailModule } from '../modules/email/email.module'

@Module({
  imports: [
    UsersModule,
    PassportModule,
    JwtModule.register({}),
    EmailModule,
  ],
  providers: [
    AuthService,
    JwtStrategy,
    GoogleOAuthGuard,
    AuthOriginGuard,
    GoogleStrategy,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
  controllers: [AuthController],
  exports: [AuthService],
})
export class AuthModule {}
