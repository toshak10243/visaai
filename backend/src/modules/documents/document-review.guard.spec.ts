import { ForbiddenException } from '@nestjs/common'
import type { ExecutionContext } from '@nestjs/common'
import { DocumentReviewGuard } from './document-review.guard'

describe('review workspace permissions', () => {
  const guard = new DocumentReviewGuard()
  const context = (role?: string) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ user: role ? { role } : undefined }),
      }),
    }) as ExecutionContext
  it('denies students and unauthenticated callers', () => {
    expect(() => guard.canActivate(context('student'))).toThrow(
      ForbiddenException,
    )
    expect(() => guard.canActivate(context())).toThrow(ForbiddenException)
  })
  it('allows provisioned consultants and administrators', () => {
    expect(guard.canActivate(context('consultant'))).toBe(true)
    expect(guard.canActivate(context('admin'))).toBe(true)
  })
})
