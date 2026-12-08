'use client'

import { useEffect, useRef, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'

const OTP_LENGTH = 4

function VerifyEmailForm() {
  const router       = useRouter()
  const searchParams = useSearchParams()
  const email        = searchParams.get('email') ?? ''
  const acceptSession = useAuthStore((s) => s.acceptSession)

  const [otp, setOtp]           = useState<string[]>(Array(OTP_LENGTH).fill(''))
  const [loading, setLoading]   = useState(false)
  const [resending, setResending] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  // Start countdown on mount
  useEffect(() => { startCountdown() }, [])

  function startCountdown() {
    setCountdown(60)
  }

  useEffect(() => {
    if (countdown <= 0) return
    const t = setTimeout(() => setCountdown(c => c - 1), 1000)
    return () => clearTimeout(t)
  }, [countdown])

  // ── Input handlers ──────────────────────────────────────────────────────────

  function handleChange(index: number, value: string) {
    const digit = value.replace(/\D/g, '').slice(-1)
    const next  = [...otp]
    next[index] = digit
    setOtp(next)
    if (digit && index < OTP_LENGTH - 1) inputRefs.current[index + 1]?.focus()
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  function handlePaste(e: React.ClipboardEvent) {
    e.preventDefault()
    const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH)
    if (!digits) return
    const next = [...otp]
    digits.split('').forEach((d, i) => { next[i] = d })
    setOtp(next)
    inputRefs.current[Math.min(digits.length, OTP_LENGTH - 1)]?.focus()
  }

  // ── Submit ──────────────────────────────────────────────────────────────────

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const code = otp.join('')
    if (code.length < OTP_LENGTH) { toast.error('Enter the 4-digit code'); return }

    setLoading(true)
    try {
      const { data: res } = await api.post('/auth/verify-otp', { email, otp: code })
      acceptSession(res)
      toast.success(res?.message || 'Email verified! Welcome to AbroadOS.')
      router.push('/dashboard')
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not verify your code. Please retry.'))
      setOtp(Array(OTP_LENGTH).fill(''))
      inputRefs.current[0]?.focus()
    } finally {
      setLoading(false)
    }
  }

  // ── Resend ──────────────────────────────────────────────────────────────────

  async function handleResend() {
    if (countdown > 0 || resending) return
    setResending(true)
    try {
      await api.post('/auth/send-otp', { email })
      toast.success('New code sent!')
      startCountdown()
      setOtp(Array(OTP_LENGTH).fill(''))
      inputRefs.current[0]?.focus()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not resend code'))
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center"
             style={{ background: 'var(--color-primary-subtle, #eef2ff)' }}>
          <svg width="28" height="28" fill="none" stroke="var(--color-primary)" strokeWidth="1.8" viewBox="0 0 24 24">
            <path d="M3 8l7.89 5.26a2 2 0 0 0 2.22 0L21 8M5 19h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2z"
                  strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text-primary)]">Check your email</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">
            We sent a 4-digit code to
          </p>
          <p className="text-sm font-semibold text-[var(--color-text-primary)]">{email || 'your email'}</p>
        </div>
      </div>

      {/* OTP boxes */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="flex justify-center gap-3">
          {otp.map((digit, i) => (
            <input
              key={i}
              ref={el => { inputRefs.current[i] = el }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={e => handleChange(i, e.target.value)}
              onKeyDown={e => handleKeyDown(i, e)}
              onPaste={handlePaste}
              className="w-14 h-14 text-center text-xl font-bold rounded-xl border outline-none transition-all
                         text-[var(--color-text-primary)] bg-white
                         focus:ring-4 focus:ring-[var(--color-primary)]/10 focus:border-[var(--color-primary)]"
              style={{
                borderColor: digit ? 'var(--color-primary)' : 'var(--color-border)',
                fontSize: '1.5rem',
              }}
            />
          ))}
        </div>

        <button
          type="submit"
          disabled={loading || otp.join('').length < OTP_LENGTH}
          className="w-full py-2.5 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)]
                     text-white text-sm font-semibold rounded-lg transition-colors
                     disabled:opacity-50 disabled:cursor-not-allowed
                     flex items-center justify-center gap-2"
        >
          {loading ? (
            <><svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>Verifying...</>
          ) : 'Verify email'}
        </button>
      </form>

      {/* Resend */}
      <p className="text-center text-sm text-[var(--color-text-secondary)]">
        Didn&apos;t receive it?{' '}
        {countdown > 0 ? (
          <span className="text-[var(--color-text-muted)]">Resend in {countdown}s</span>
        ) : (
          <button
            onClick={handleResend}
            disabled={resending}
            className="text-[var(--color-primary)] font-medium hover:underline disabled:opacity-50"
          >
            {resending ? 'Sending...' : 'Resend code'}
          </button>
        )}
      </p>
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">Loading...</div>}>
      <VerifyEmailForm />
    </Suspense>
  )
}
