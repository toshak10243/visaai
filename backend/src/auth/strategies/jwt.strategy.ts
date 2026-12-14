import { Injectable, UnauthorizedException } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { ConfigService } from '@nestjs/config'
import { createPublicKey } from 'crypto'
import { AuthSecurityService } from '../auth-security.service'
import { UsersService } from '../../modules/users/users.service'

export interface JwtPayload {
  sub: string       // user UUID
  email?: string
  role?: string
  iat?: number
  exp?: number
  tokenUse?: 'access' | 'refresh'
  sid?: string
  jti?: string
}

// Access token strategy — reads from Authorization: Bearer header
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private readonly usersService: UsersService,
    private readonly security: AuthSecurityService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      algorithms: ['RS256'],
      issuer: config.get<string>('AUTH_JWT_ISSUER') || 'abroados-api',
      audience: config.get<string>('AUTH_JWT_AUDIENCE') || 'abroados-web',
      secretOrKey: createPublicKey(config.get<string>('JWT_PUBLIC_KEY')!.replace(/\\n/g, '\n')).export({ type: 'spki', format: 'pem' }) as string,
    })
  }

  async validate(payload: JwtPayload) {
    if (payload.tokenUse !== 'access' || typeof payload.sub !== 'string' || !payload.sub ||
        typeof payload.sid !== 'string' || !payload.sid || typeof payload.exp !== 'number') {
      throw new UnauthorizedException('Invalid access token')
    }
    const user = await this.usersService.findByIdWithSecrets(payload.sub)
    if (!user || !user.isActive || !user.isEmailVerified || !await this.security.activeSession(user.id, payload.sid)) {
      throw new UnauthorizedException('Invalid or inactive account')
    }
    return Object.assign(user, { authSessionId: payload.sid,requiresAccountCompletion:user.provider==='google'&&(!user.phone||!user.firstName?.trim()), requiresLegalAcceptance:await this.security.needsConsent(user.id) })
  }
}
