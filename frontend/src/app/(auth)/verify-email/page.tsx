'use client'
import { Suspense, useEffect, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'
function Verification() {
  const email = useSearchParams().get('email') || '',
    router = useRouter()
  const [code, setCode] = useState(''),
    [busy, setBusy] = useState(false),
    [sending, setSending] = useState(false),
    [remaining, setRemaining] = useState(60),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('')
  useEffect(() => {
    if (remaining <= 0) return
    const timer = setTimeout(() => setRemaining((n) => n - 1), 1000)
    return () => clearTimeout(timer)
  }, [remaining])
  const masked = email.replace(
    /^(.)(.*)(@.*)$/,
    (_, first, _rest, domain) => first + '***' + domain
  )
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the six-digit code.')
      return
    }
    setBusy(true)
    try {
      const { data } = await api.post('/auth/verify-otp', { email, otp: code })
      useAuthStore.getState().acceptSession(data)
      router.replace('/dashboard')
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not verify your code.'))
    } finally {
      setBusy(false)
    }
  }
  async function resend() {
    setSending(true)
    setError('')
    setNotice('')
    try {
      const { data } = await api.post('/auth/send-otp', { email })
      setRemaining(data.cooldownSeconds || 60)
      setNotice(data.message)
      setCode('')
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not request a new code.'))
    } finally {
      setSending(false)
    }
  }
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-balance text-2xl font-semibold">Verify your email</h1>
        <p className="text-text-muted mt-2 text-sm">
          Enter the six-digit code requested for {masked || 'your email address'}. Delivery can take
          a moment; check spam too.
        </p>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <label htmlFor="email-code" className="block text-sm font-medium">
          Email verification code
        </label>
        <input
          id="email-code"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          aria-invalid={!!error}
          aria-describedby="code-help code-error"
          className="border-border-strong focus:outline-primary w-full rounded-lg border p-3 text-xl tabular-nums focus:outline-2"
        />
        <p id="code-help" className="text-text-muted text-xs">
          You can paste the full code. Codes expire and allow a limited number of attempts.
        </p>
        <p id="code-error" role="alert" className="text-error text-sm">
          {error}
        </p>
        <button
          disabled={busy || !email}
          className="bg-primary w-full rounded-lg p-3 text-white disabled:opacity-50"
        >
          {busy ? 'Verifying?' : 'Verify email'}
        </button>
      </form>
      <p role="status" className="text-sm">
        {notice}
      </p>
      <button
        onClick={() => void resend()}
        disabled={sending || remaining > 0 || !email}
        className="text-primary disabled:text-text-muted min-h-11 text-sm underline"
      >
        {remaining > 0
          ? `Request another code in ${remaining}s`
          : sending
            ? 'Requesting?'
            : 'Request another code'}
      </button>
      <Link href="/login" className="text-primary block text-sm">
        Back to sign in
      </Link>
    </div>
  )
}
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading verification?</p>}>
      <Verification />
    </Suspense>
  )
}
