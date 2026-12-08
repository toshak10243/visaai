'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth.store'

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, isInitialized, initializationError, fetchMe } = useAuthStore()
  const router = useRouter()
  useEffect(() => {
    if (isInitialized && !user && !initializationError) router.replace('/login')
  }, [isInitialized, user, initializationError, router])

  if (initializationError) return (
    <main className="p-6 text-center" role="alert">
      <p>{initializationError}</p>
      <button className="mt-4 rounded border px-4 py-2" onClick={() => void fetchMe()}>Retry</button>
    </main>
  )
  if (!isInitialized || !user) return <main className="p-6" role="status">Loading your account...</main>
  return <>{children}</>
}
