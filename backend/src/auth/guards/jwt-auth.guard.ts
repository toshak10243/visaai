import { Injectable, ExecutionContext, ForbiddenException } from '@nestjs/common'
import {isObservable,firstValueFrom} from 'rxjs'
import { AuthGuard } from '@nestjs/passport'
import { Reflector } from '@nestjs/core'
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator'

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super()
  }

  async canActivate(context: ExecutionContext) {
    // Skip auth for @Public() routes
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    if (isPublic) return true
    const activation=super.canActivate(context)
    const allowed=isObservable(activation)?await firstValueFrom(activation):await activation
    const req=context.switchToHttp().getRequest()
    const path=req.path.replace(/\/$/,'')
    const consentPaths=['/api/v1/auth/me','/api/v1/auth/settings','/api/v1/auth/sessions','/api/v1/auth/history','/api/v1/auth/account-controls','/api/v1/auth/consent','/api/v1/auth/logout-all','/api/v1/auth/change-password']
    if((req.user?.requiresLegalAcceptance || req.user?.requiresAccountCompletion) && !consentPaths.includes(path) && !path.startsWith('/api/v1/auth/sessions/'))throw new ForbiddenException('Complete your account details and review the current legal policies in Account security before continuing.')
    return allowed
  }
}

@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {
  canActivate(context: ExecutionContext) {
    return super.canActivate(context)
  }
}
