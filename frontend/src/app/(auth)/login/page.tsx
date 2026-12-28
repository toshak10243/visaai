'use client'

import { useState, Suspense } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@/lib/zod-resolver'
import { z } from 'zod'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { useAuthStore } from '@/store/auth.store'
import { apiErrorMessage } from '@/lib/api-error'

const schema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean(),
})
type FormData = z.infer<typeof schema>

function OAuthNotice() {
  const query = useSearchParams()
  const status = query.get('oauth')
  if (!['failed', 'link-required'].includes(status || '')) return null
  return (
    <p
      role="alert"
      className="border-error-border bg-error-bg text-error rounded border p-3 text-sm"
    >
      {status === 'link-required' ? (
        <>
          This account needs secure Google linking. Sign in with your existing password, then open{' '}
          <Link href="/settings/security" className="underline">
            Settings / Security
          </Link>{' '}
          and choose Authorize Google linking.
        </>
      ) : (
        'Google sign-in was cancelled, expired or could not complete. Retry, or sign in with your existing method.'
      )}
    </p>
  )
}

export default function LoginPage() {
  const router = useRouter()
  const login = useAuthStore((s) => s.login)
  const [showPw, setShowPw] = useState(false)
  const [loginError, setLoginError] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: true,
    },
  })

  const onSubmit = async (data: FormData) => {
    setLoginError('')
    try {
      const cleanEmail = data.email.trim().toLowerCase()
      await login(cleanEmail, data.password, data.rememberMe)
      toast.success('Welcome back!')
      router.push('/dashboard')
    } catch (err: unknown) {
      const errorText = apiErrorMessage(
        err,
        'Could not sign in. Check your details and connection, then retry.'
      )
      toast.error(errorText)
      setLoginError(errorText)

      if (
        typeof errorText === 'string' &&
        (errorText.toLowerCase().includes('verify') || errorText.toLowerCase().includes('otp'))
      ) {
        router.push(`/verify-email?email=${encodeURIComponent(data.email.trim().toLowerCase())}`)
      }
    }
  }

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Title Header */}
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-info">
          Student Portal
        </span>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-text-primary">
          Sign in to DigiAbroad
        </h1>
        <p className="mt-1 text-xs text-text-muted">
          Access your document audits, university matches, and mock visa sessions.
        </p>
      </div>

      <Suspense fallback={null}>
        <OAuthNotice />
      </Suspense>
      {loginError && (
        <p
          role="alert"
          className="border-error-border bg-error-bg text-error rounded-md border p-3 text-sm"
        >
          {loginError}
        </p>
      )}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        {/* Email */}
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-xs font-semibold text-text-secondary"
          >
            Email Address
          </label>
          <input
            {...register('email')}
            id="login-email"
            autoComplete="email"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'login-email-error' : undefined}
            type="email"
            placeholder="name@example.com"
            className={`w-full rounded-md border bg-white px-3.5 py-2.5 text-sm text-text-primary outline-none transition-all placeholder:text-text-muted ${
              errors.email
                ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]'
                : 'border-border-strong focus:border-[#1B3A6B] focus:ring-1 focus:ring-[#1B3A6B]'
            }`}
          />
          {errors.email && (
            <p
              id="login-email-error"
              role="alert"
              className="mt-1 text-xs font-medium text-error"
            >
              {errors.email.message}
            </p>
          )}
        </div>

        {/* Password */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="login-password" className="block text-xs font-semibold text-text-secondary">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-primary hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              {...register('password')}
              id="login-password"
              autoComplete="current-password"
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? 'login-password-error' : undefined}
              type={showPw ? 'text' : 'password'}
              placeholder="Enter your password"
              className={`w-full rounded-md border bg-white px-3.5 py-2.5 pr-10 text-sm text-text-primary outline-none transition-all placeholder:text-text-muted ${
                errors.password
                  ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]'
                  : 'border-border-strong focus:border-[#1B3A6B] focus:ring-1 focus:ring-[#1B3A6B]'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? "Hide password" : "Show password"}
              aria-pressed={showPw}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-[#4B5563]"
              tabIndex={0}
            >
              {showPw ? (
                <svg
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                  />
                </svg>
              ) : (
                <svg
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"
                  />
                </svg>
              )}
            </button>
          </div>
          {errors.password && (
            <p
              id="login-password-error"
              role="alert"
              className="mt-1 text-xs font-medium text-error"
            >
              {errors.password.message}
            </p>
          )}
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <svg className="h-4 w-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              Signing in...
            </>
          ) : (
            'Sign In to Dashboard'
          )}
        </button>

        <label className="text-text-secondary flex items-center gap-2 text-xs">
          <input type="checkbox" {...register('rememberMe')} />
          Remember me for up to 30 days on this device
        </label>
        {/* New Account Link */}
        <p className="mt-1 text-center text-xs text-text-muted">
          Don&apos;t have an account yet?{' '}
          <Link href="/register" className="font-semibold text-primary hover:underline">
            Create a DigiAbroad account
          </Link>
        </p>
      <p className="mt-2 text-center text-sm">
        Not sure where to start?{' '}
        <Link href="/talk-to-expert" className="font-semibold text-primary hover:underline">
          Talk to an expert
        </Link>
      </p>
      </form>

      {/* Divider */}
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-[#E5E7EB]" />
        <span className="text-xs font-medium uppercase tracking-wider text-text-muted">or</span>
        <div className="h-px flex-1 bg-[#E5E7EB]" />
      </div>

      {/* Google Sign In */}
      <a
        href={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1'}/auth/google`}
        className="shadow-xs flex w-full items-center justify-center gap-3 rounded-md border border-border-strong bg-white px-4 py-2.5 text-xs font-semibold text-text-secondary transition-colors hover:bg-bg-base"
      >
        <svg width="16" height="16" viewBox="0 0 48 48">
          <path
            fill="#EA4335"
            d="M24 9.5c3.14 0 5.95 1.08 8.17 2.85l6.08-6.08C34.46 3.05 29.52 1 24 1 14.82 1 7.07 6.48 3.82 14.24l7.08 5.5C12.6 13.63 17.85 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.98 24.5c0-1.6-.14-3.13-.4-4.61H24v8.73h12.93c-.56 2.99-2.24 5.52-4.77 7.22l7.32 5.69C43.84 37.5 46.98 31.48 46.98 24.5z"
          />
          <path
            fill="#FBBC05"
            d="M10.9 28.76A14.65 14.65 0 0 1 9.5 24c0-1.66.28-3.26.8-4.76l-7.08-5.5A23.94 23.94 0 0 0 0 24c0 3.88.93 7.55 2.58 10.8l8.32-6.04z"
          />
          <path
            fill="#34A853"
            d="M24 47c5.52 0 10.15-1.83 13.53-4.96l-7.32-5.69c-1.83 1.23-4.17 1.95-6.21 1.95-6.15 0-11.4-4.13-13.1-9.74l-8.32 6.04C7.07 41.52 14.82 47 24 47z"
          />
        </svg>
        Continue with Google
      </a>
    </div>
  )
}
