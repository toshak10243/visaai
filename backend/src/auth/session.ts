import { createHash } from 'crypto'
import { User } from '../modules/users/entities/user.entity'

export const REFRESH_COOKIE = 'refresh_token'
export const AUTH_COOKIE_PATH = '/api/v1/auth'
export const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60

// Hash the whole token, avoiding bcrypt's 72-byte input truncation for JWTs.
export function tokenDigest(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function sessionCredential(sessionId: string, refreshToken: string): string {
  return `${sessionId}:${tokenDigest(refreshToken)}`
}

export function publicUser(user: User) {
  return {
    id: user.id,
    requiresAccountCompletion: user.provider==='google' && (!user.phone || !user.firstName?.trim()),
    requiresLegalAcceptance: (user as User & {requiresLegalAcceptance?:boolean}).requiresLegalAcceptance ?? false,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    provider: user.provider,
    avatarUrl: user.avatarUrl,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    isActive: user.isActive,
    plan: user.plan,
    targetCountry: user.targetCountry,
    notificationPreferences: user.notificationPreferences ?? { email: true, whatsapp: false, inApp: true },
    timezone: user.timezone ?? 'Asia/Kolkata',
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}
