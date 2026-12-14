import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { AUTH_COOKIE_PATH } from '../session';
@Catch()
export class GoogleFailureFilter implements ExceptionFilter {
  constructor(private readonly config: ConfigService) {}
  catch(_error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (res.headersSent) return;
    const options = {
      httpOnly: true,
      secure: this.config.get('NODE_ENV') === 'production',
      sameSite: 'lax' as const,
      path: AUTH_COOKIE_PATH + '/google',
    };
    for (const cookie of ['oauth_state', 'oauth_verifier', 'oauth_link'])
      res.clearCookie(cookie, options);
    const url = new URL(
      '/login',
      this.config.get<string>('FRONTEND_URL') || 'http://localhost:3000',
    );
    url.searchParams.set('oauth', 'failed');
    res.redirect(url.toString());
  }
}
