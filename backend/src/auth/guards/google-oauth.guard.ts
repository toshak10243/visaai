import { ExecutionContext, Injectable, UnauthorizedException, ServiceUnavailableException } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { ConfigService } from '@nestjs/config'
import { randomBytes, timingSafeEqual } from 'crypto'
import type { Request, Response } from 'express'
import { AUTH_COOKIE_PATH } from '../session'

const STATE_COOKIE = 'oauth_state'

@Injectable()
export class GoogleOAuthGuard extends AuthGuard('google') {
  constructor(private readonly config: ConfigService) { super() }

  getAuthenticateOptions(context: ExecutionContext) {
    const clientId=this.config.get<string>('GOOGLE_CLIENT_ID')
    if(!clientId || /your_|placeholder|not-configured/.test(clientId))throw new ServiceUnavailableException('Google login is not configured yet')
    const http = context.switchToHttp()
    const req = http.getRequest<Request>()
    const res = http.getResponse<Response>()
    const cookieOptions = {
      httpOnly: true,
      secure: this.config.get('NODE_ENV') === 'production',
      sameSite: 'lax' as const,
      path: `${AUTH_COOKIE_PATH}/google`,
    }
    const callback = req.path.endsWith('/callback')
    if (callback) {
      const expected: unknown = req.cookies?.[STATE_COOKIE]
      const received = req.query.state
      res.clearCookie(STATE_COOKIE, cookieOptions)
      if (typeof expected !== 'string' || typeof received !== 'string' ||
          !/^[a-f0-9]{64}$/.test(expected) || !/^[a-f0-9]{64}$/.test(received) ||
          !timingSafeEqual(Buffer.from(expected), Buffer.from(received))) {
        throw new UnauthorizedException('Google sign-in expired. Please start again.')
      }
      return { session: false }
    }
    const state = randomBytes(32).toString('hex')
    res.cookie(STATE_COOKIE, state, { ...cookieOptions, maxAge: 10 * 60 * 1000 })
    return { session: false, state: {nonce:state} as unknown as string }
  }
}
