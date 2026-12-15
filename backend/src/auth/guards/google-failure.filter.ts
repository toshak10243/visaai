import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { AUTH_COOKIE_PATH } from '../session';
@Catch()
export class GoogleFailureFilter implements ExceptionFilter {
  private readonly logger = new Logger(GoogleFailureFilter.name);
  constructor(private readonly config: ConfigService) {}
  catch(error: unknown, host: ArgumentsHost) {
    const detail = error instanceof HttpException ? error.getResponse() : null;
    const linkRequired =
      typeof detail === 'object' &&
      detail !== null &&
      'oauthCode' in detail &&
      detail.oauthCode === 'LINK_REQUIRED';
    // Fixed categories only: never log provider response bodies, codes, tokens, emails or request URLs.
    const message = error instanceof Error ? error.message : '';
    const category = linkRequired
      ? 'LINK_REQUIRED'
      : message.includes('sign-in expired')
        ? 'STATE_REJECTED'
        : message.includes('access token')
          ? 'TOKEN_EXCHANGE_FAILED'
          : message.includes('profile')
            ? 'PROFILE_FAILED'
            : message.includes('verified Google email')
              ? 'EMAIL_NOT_VERIFIED'
              : 'CALLBACK_REJECTED';
    this.logger.warn('Google OAuth failure category=' + category);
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
    url.searchParams.set('oauth', linkRequired ? 'link-required' : 'failed');
    res.redirect(url.toString());
  }
}
