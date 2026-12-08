'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth.store'

// OAuth credentials arrive in the backend's HttpOnly cookie, never the URL.
export default function GoogleCallbackPage() {
  const { user, isInitialized, initializationError, fetchMe } = useAuthStore()
  const router = useRouter()
  useEffect(() => {
    if (isInitialized && user) router.replace('/dashboard')
  }, [isInitialized, user, router])

  if (initializationError) return (
    <div role="alert">
      <p>{initializationError}</p>
      <button className="mt-4 rounded border px-4 py-2" onClick={() => void fetchMe()}>Retry</button>
    </div>
  )
  if (isInitialized && !user) return (
    <div role="alert">
      <p>Google sign-in could not be completed. Please start again.</p>
      <Link className="mt-4 inline-block underline" href="/login">Return to sign in</Link>
    </div>
  )
  return <p role="status">Completing your Google sign-in...</p>
}
