'use client'

import { useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useAuthStore } from '@/store/auth.store'

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, isInitialized, initializationError, fetchMe } = useAuthStore()
  const router = useRouter(),pathname=usePathname()
  useEffect(() => {
    if (isInitialized && !user && !initializationError) router.replace('/login')
    if((user?.requiresLegalAcceptance || user?.requiresAccountCompletion) && pathname!=='/settings/security')router.replace('/settings/security')
  }, [isInitialized, user, initializationError, router, pathname])

  if (initializationError) return (
    <main className="p-6 text-center" role="alert">
      <p>{initializationError}</p>
      <button className="mt-4 rounded border px-4 py-2" onClick={() => void fetchMe()}>Retry</button>
    </main>
  )
  if (!isInitialized || !user) return <main className="p-6" role="status">Loading your account...</main>
  if((user.requiresLegalAcceptance || user.requiresAccountCompletion) && pathname!=='/settings/security')return <p role="status">Opening policy review?</p>
  return <>{children}</>
}
