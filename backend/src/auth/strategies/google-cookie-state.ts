import type { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';
import { AUTH_COOKIE_PATH } from '../session';
// Passport OAuth2's PKCE store hook without server/browser session middleware.
export class GoogleCookieStateStore {
  constructor(private readonly config: ConfigService) {}
  private options() {
    return {
      httpOnly: true,
      secure: this.config.get('NODE_ENV') === 'production',
      sameSite: 'lax' as const,
      path: AUTH_COOKIE_PATH + '/google',
    };
  }
  store(
    req: Request,
    verifier: string,
    state: { nonce: string },
    _meta: unknown,
    done: (error: Error | null, state?: string) => void,
  ) {
    if (!/^[a-f0-9]{64}$/.test(state?.nonce) || !verifier || !req.res)
      return done(new Error('Invalid OAuth state'));
    req.res.cookie('oauth_verifier', verifier, {
      ...this.options(),
      maxAge: 600000,
    });
    done(null, state.nonce);
  }
  verify(
    req: Request,
    state: string,
    done: (error: Error | null, result?: string | false) => void,
  ) {
    const expected = req.cookies?.oauth_state,
      verifier = req.cookies?.oauth_verifier;
    req.res?.clearCookie('oauth_verifier', this.options());
    if (
      typeof expected !== 'string' ||
      typeof state !== 'string' ||
      !/^[a-f0-9]{64}$/.test(expected) ||
      !/^[a-f0-9]{64}$/.test(state) ||
      !timingSafeEqual(Buffer.from(expected), Buffer.from(state)) ||
      typeof verifier !== 'string' ||
      !/^[a-zA-Z0-9_-]{43,128}$/.test(verifier)
    )
      return done(null, false);
    done(null, verifier);
  }
}
