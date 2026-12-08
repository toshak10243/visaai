'use client'

import { useState, Suspense } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@/lib/zod-resolver'
import { z } from 'zod'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'

const schema = z.object({
  password: z
    .string()
    .min(8, 'At least 8 characters')
    .refine((value) => new TextEncoder().encode(value).length <= 72, 'Password is too long (maximum 72 UTF-8 bytes)')
    .regex(/[A-Z]/, 'Include at least one uppercase letter')
    .regex(/[0-9]/, 'Include at least one number')
    .regex(/[^A-Za-z0-9]/, 'Include at least one special character'),
  confirm: z.string(),
}).refine(d => d.password === d.confirm, {
  message: 'Passwords do not match',
  path: ['confirm'],
})

type FormData = z.infer<typeof schema>

function ResetPasswordForm() {
  const searchParams = useSearchParams()
  const token        = searchParams.get('token') ?? ''

  const [showPw, setShowPw]   = useState(false)
  const [showCf, setShowCf]   = useState(false)
  const [done,   setDone]     = useState(false)

  const { register, handleSubmit, control, formState: { errors, isSubmitting } } =
    useForm<FormData>({ resolver: zodResolver(schema) })

  const pwValue = useWatch({ control, name: 'password', defaultValue: '' })

  const inputCls = (err?: { message?: string }) =>
    `w-full px-4 py-2.5 rounded-lg border text-sm outline-none transition-all bg-white
     text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]
     focus:ring-4 focus:ring-[var(--color-primary)]/10
     ${err ? 'border-red-400 focus:border-red-400' : 'border-[var(--color-border)] focus:border-[var(--color-primary)]'}`

  // ── Password strength ────────────────────────────────────────────────────────

  function getStrength(pw: string): { score: number; label: string; color: string } {
    let score = 0
    if (pw.length >= 8)           score++
    if (/[A-Z]/.test(pw))        score++
    if (/[0-9]/.test(pw))        score++
    if (/[^A-Za-z0-9]/.test(pw)) score++

    if (score <= 1) return { score, label: 'Weak',   color: '#ef4444' }
    if (score === 2) return { score, label: 'Fair',   color: '#f59e0b' }
    if (score === 3) return { score, label: 'Good',   color: '#3b82f6' }
    return               { score, label: 'Strong', color: '#22c55e' }
  }

  const strength = getStrength(pwValue)

  // ── Submit ──────────────────────────────────────────────────────────────────

  async function onSubmit(data: FormData) {
    if (!token) { toast.error('Reset link is invalid or expired'); return }
    try {
      await api.post('/auth/reset-password', { token, newPassword: data.password })
      setDone(true)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not reset your password. Please retry.'))
    }
  }

  // ── No token ─────────────────────────────────────────────────────────────────

  if (!token) {
    return (
      <div className="w-full flex flex-col items-center gap-5 text-center py-4">
        <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center">
          <svg width="28" height="28" fill="none" stroke="#ef4444" strokeWidth="2" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
        </div>
        <div>
          <h2 className="text-xl font-bold text-[var(--color-text-primary)] mb-1">Invalid link</h2>
          <p className="text-sm text-[var(--color-text-secondary)]">This reset link is missing or expired.</p>
        </div>
        <Link href="/forgot-password" className="text-sm text-[var(--color-primary)] font-medium hover:underline">
          Request a new link
        </Link>
      </div>
    )
  }

  // ── Success state ─────────────────────────────────────────────────────────────

  if (done) {
    return (
      <div className="w-full flex flex-col items-center gap-5 text-center py-4">
        <div className="w-14 h-14 rounded-full bg-green-50 flex items-center justify-center">
          <svg width="28" height="28" fill="none" stroke="#22c55e" strokeWidth="2" viewBox="0 0 24 24">
            <path d="M20 6 9 17l-5-5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
        <div>
          <h2 className="text-xl font-bold text-[var(--color-text-primary)] mb-1">Password updated</h2>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Your password has been reset. You can now sign in.
          </p>
        </div>
        <Link
          href="/login"
          className="w-full py-2.5 bg-[var(--color-primary)] text-white text-sm font-semibold rounded-lg
                     text-center hover:bg-[var(--color-primary-hover)] transition-colors"
        >
          Sign in
        </Link>
      </div>
    )
  }

  return (
    <div className="w-full flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-text-primary)] mb-1">Set new password</h1>
        <p className="text-sm text-[var(--color-text-secondary)]">
          Choose a strong password for your account.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">

        {/* New password */}
        <div>
          <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
            New Password
          </label>
          <div className="relative">
            <input
              {...register('password')}
              type={showPw ? 'text' : 'password'}
              placeholder="At least 8 characters"
              className={`${inputCls(errors.password)} pr-10`}
            />
            <button type="button" onClick={() => setShowPw(v => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]">
              {showPw ? (
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                </svg>
              ) : (
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                  <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                  <line x1="1" y1="1" x2="23" y2="23"/>
                </svg>
              )}
            </button>
          </div>

          {/* Strength bar */}
          {pwValue.length > 0 && (
            <div className="mt-2">
              <div className="flex gap-1 mb-1">
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="h-1 flex-1 rounded-full transition-all"
                       style={{ background: i <= strength.score ? strength.color : '#e5e7eb' }} />
                ))}
              </div>
              <p className="text-xs" style={{ color: strength.color }}>{strength.label}</p>
            </div>
          )}

          {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password.message}</p>}
        </div>

        {/* Confirm password */}
        <div>
          <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
            Confirm Password
          </label>
          <div className="relative">
            <input
              {...register('confirm')}
              type={showCf ? 'text' : 'password'}
              placeholder="Repeat your password"
              className={`${inputCls(errors.confirm)} pr-10`}
            />
            <button type="button" onClick={() => setShowCf(v => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]">
              {showCf ? (
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                </svg>
              ) : (
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                  <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                  <line x1="1" y1="1" x2="23" y2="23"/>
                </svg>
              )}
            </button>
          </div>
          {errors.confirm && <p className="mt-1 text-xs text-red-500">{errors.confirm.message}</p>}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-2.5 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)]
                     text-white text-sm font-semibold rounded-lg transition-colors
                     disabled:opacity-50 disabled:cursor-not-allowed
                     flex items-center justify-center gap-2"
        >
          {isSubmitting ? (
            <><svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>Updating...</>
          ) : 'Update password'}
        </button>
      </form>

      <p className="text-center text-sm text-[var(--color-text-secondary)]">
        Remembered it?{' '}
        <Link href="/login" className="text-[var(--color-primary)] font-medium hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">Loading...</div>}>
      <ResetPasswordForm />
    </Suspense>
  )
}
