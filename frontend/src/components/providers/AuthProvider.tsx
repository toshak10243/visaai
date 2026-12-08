'use client'

import { useEffect } from 'react'
import { useAuthStore } from '@/store/auth.store'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const fetchMe = useAuthStore((s) => s.fetchMe)

  useEffect(() => {
    fetchMe()
    const expire = () => useAuthStore.setState({ user: null, isInitialized: true, initializationError: null })
    window.addEventListener('abroados:session-expired', expire)
    return () => window.removeEventListener('abroados:session-expired', expire)
  }, [fetchMe])

  return <>{children}</>
}
