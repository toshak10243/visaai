import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common'
import { UserRole } from '../users/entities/user.entity'

@Injectable()
export class DocumentReviewGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    // JWT strategy reloads role/active state from DB on each request.
    const user = context.switchToHttp().getRequest().user
    if (!user || ![UserRole.ADMIN, UserRole.CONSULTANT].includes(user.role)) {
      throw new ForbiddenException(
        'Consultant or administrator access is required',
      )
    }
    return true
  }
}
