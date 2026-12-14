export interface AuthUser {
  requiresAccountCompletion?:boolean
  requiresLegalAcceptance?: boolean
  id: string
  firstName: string
  lastName: string
  email: string
  phone?: string | null
  targetCountry?: string | null
  role: 'student' | 'admin' | 'consultant'
  provider: 'local' | 'google'
  plan: 'free' | 'starter' | 'pro' | 'premium'
  avatarUrl: string | null
  isEmailVerified: boolean
  isActive: boolean
  isPhoneVerified?: boolean
  notificationPreferences?: { email: boolean; whatsapp: boolean; inApp: boolean }
  timezone?: string
  createdAt: string
}
