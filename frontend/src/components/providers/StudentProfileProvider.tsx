'use client'

import { createContext, useContext, useCallback, useEffect, useState } from 'react'
import { useAuthStore } from '@/store/auth.store'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import type { StudentProfile } from '@/lib/student-profile'

interface ProfileContext {
  profile: StudentProfile | null
  loading: boolean
  error: string | null
  reload: () => Promise<void>
  setProfile: (profile: StudentProfile) => void
}
const Context = createContext<ProfileContext | null>(null)
export function StudentProfileProvider({ children }: { children: React.ReactNode }) {
  const needsConsent=useAuthStore(s=>(s.user?.requiresLegalAcceptance || s.user?.requiresAccountCompletion))
  const [profile, setProfile] = useState<StudentProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const reload = useCallback(() => api.get<StudentProfile>('/profiles/me')
    .then(({ data }) => { setProfile(data); setError(null) })
    .catch(cause => { setError(apiErrorMessage(cause, 'Could not load your profile. Please retry.')) })
    .finally(() => { setLoading(false) }), [])
  useEffect(() => { if(!needsConsent)void reload() }, [reload,needsConsent])
  return <Context.Provider value={{ profile, loading, error, reload, setProfile }}>{children}</Context.Provider>
}
export function useStudentProfile() {
  const context = useContext(Context)
  if (!context) throw new Error('StudentProfileProvider is required')
  return context
}
