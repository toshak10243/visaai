import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import type { Request } from 'express'

// Cookies authenticate refresh/logout. Reject cross-origin browser mutations,
// including requests from sibling subdomains (SameSite alone cannot do that).
@Injectable()
export class AuthOriginGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>()
    if (req.method === 'GET' || req.method === 'HEAD') return true
    const origin = req.get('origin')
    const allowed = new URL(this.config.get('FRONTEND_URL') || 'http://localhost:3000').origin
    if ((origin && origin !== allowed) || req.get('sec-fetch-site') === 'cross-site') {
      throw new ForbiddenException('Request origin is not allowed')
    }
    return true
  }
}
