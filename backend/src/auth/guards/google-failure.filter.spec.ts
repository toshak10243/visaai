import { ConfigService } from '@nestjs/config';
import { Logger, UnauthorizedException } from '@nestjs/common';
import { GoogleFailureFilter } from './google-failure.filter';

describe('Google failure privacy and recovery', () => {
  afterEach(() => jest.restoreAllMocks());
  it('offers authenticated linking guidance without logging identity or credentials', () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const res = {
      headersSent: false,
      clearCookie: jest.fn(),
      redirect: jest.fn(),
    };
    const host = { switchToHttp: () => ({ getResponse: () => res }) };
    new GoogleFailureFilter(
      new ConfigService({ FRONTEND_URL: 'http://localhost:3000' }),
    ).catch(
      new UnauthorizedException({
        oauthCode: 'LINK_REQUIRED',
        message: 'private@example.test SECRET',
      }),
      host as any,
    );
    expect(res.redirect).toHaveBeenCalledWith(
      'http://localhost:3000/login?oauth=link-required',
    );
    expect(warn).toHaveBeenCalledWith(
      'Google OAuth failure category=LINK_REQUIRED',
    );
    expect(res.clearCookie).toHaveBeenCalledTimes(3);
  });
  it('never includes arbitrary provider failure text in logs or redirects', () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const res = {
      headersSent: false,
      clearCookie: jest.fn(),
      redirect: jest.fn(),
    };
    new GoogleFailureFilter(
      new ConfigService({ FRONTEND_URL: 'http://localhost:3000' }),
    ).catch(new Error('private@example.test authorization_code=SECRET'), {
      switchToHttp: () => ({ getResponse: () => res }),
    } as any);
    expect(warn).toHaveBeenCalledWith(
      'Google OAuth failure category=CALLBACK_REJECTED',
    );
    expect(res.redirect).toHaveBeenCalledWith(
      'http://localhost:3000/login?oauth=failed',
    );
  });
});
