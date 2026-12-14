import {GoogleCookieStateStore} from './google-cookie-state'
import { Injectable, UnauthorizedException } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { Strategy, VerifyCallback, Profile, StrategyOptions } from 'passport-google-oauth20'
import { ConfigService } from '@nestjs/config'

export interface GoogleProfile {
  googleId: string
  email: string
  firstName: string
  lastName: string
  avatarUrl: string | null
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(config: ConfigService) {
    super({
      clientID: config.get<string>('GOOGLE_CLIENT_ID')!,
      clientSecret: config.get<string>('GOOGLE_CLIENT_SECRET')!,
      callbackURL: config.get<string>('GOOGLE_CALLBACK_URL'),
      scope: ['email', 'profile'],
      state:true,pkce:'S256',store:new GoogleCookieStateStore(config),
    } as unknown as StrategyOptions)
  }

  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ) {
    const { id, name, emails, photos } = profile
    const verified = (profile._json as { email_verified?: boolean }).email_verified
    if (!verified || !emails?.[0]?.value) {
      return done(new UnauthorizedException('A verified Google email is required'), false)
    }

    const googleProfile: GoogleProfile = {
      googleId: id,
      email: emails?.[0]?.value ?? '',
      firstName: name?.givenName ?? '',
      lastName: name?.familyName ?? '',
      avatarUrl: photos?.[0]?.value ?? null,
    }

    done(null, googleProfile)
  }
}
