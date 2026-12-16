'use client'

import { useState, useEffect } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@/lib/zod-resolver'
import { z } from 'zod'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'

const COUNTRIES = [
  { value: 'CA', label: 'Canada' },
  { value: 'AU', label: 'Australia' },
  { value: 'IE', label: 'Ireland' },
  { value: 'AE', label: 'Dubai, UAE' },
  { value: 'GB', label: 'United Kingdom' },
]

const schema = z
  .object({
    firstName: z.string().trim().min(1, 'First name is required').max(50),
    lastName: z.string().trim().max(50),
    email: z.string().trim().email('Please enter a valid email address'),
    phone: z.string().regex(/^\+[1-9]\d{6,14}$/, 'Use international format, e.g. +919876543210'),
    targetCountry: z.enum(['CA', 'AU', 'IE', 'AE', 'GB', '']),
    password: z
      .string()
      .refine(value=>[...value].length>=15 && [...value].length<=128,'Use 15?128 characters')
      .refine(
        (value) => new TextEncoder().encode(value).length <= 512,
        'Use at most 512 UTF-8 bytes'
      ),
    termsAccepted: z.boolean().refine((v) => v, 'Accept the Terms of Service'),
    privacyAccepted: z.boolean().refine((v) => v, 'Acknowledge the Privacy Policy'),
    marketingConsent: z.boolean(),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

type FormData = z.infer<typeof schema>

function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: '15+ characters', ok: [...password].length >= 15 },
    { label: 'Longer passphrase', ok: [...password].length >= 20 },
    {
      label: 'Within size limit',
      ok: [...password].length <= 128 && new TextEncoder().encode(password).length <= 512,
    },
  ]
  if (!password) return null
  const score = checks.filter((c) => c.ok).length
  const color =
    score <= 1 ? '#DC2626' : score === 2 ? '#D97706' : score === 3 ? '#EAB308' : '#16A34A'

  return (
    <div className="mt-2 space-y-1">
      <div className="flex gap-1">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-1 flex-1 rounded-full transition-all"
            style={{ background: i <= score ? color : '#E5E7EB' }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
        {checks.map((c) => (
          <span
            key={c.label}
            className="flex items-center gap-1 text-[11px]"
            style={{ color: c.ok ? '#16A34A' : '#9CA3AF' }}
          >
            {c.ok ? (
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path
                  d="M2 6l3 3 5-5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            )}
            {c.label}
          </span>
        ))}
      </div>
    </div>
  )
}

export default function RegisterPage() {
  const router = useRouter()
  const [policies, setPolicies] = useState<{
    termsVersion: string
    privacyVersion: string
    registrationAllowed: boolean
  } | null>(null)
  const [policyError, setPolicyError] = useState('')
  useEffect(() => {
    api
      .get('/auth/policies')
      .then(({ data }) => setPolicies(data))
      .catch(() =>
        setPolicyError('Could not load current policies. Please reload before registering.')
      )
  }, [])
  const [showPw, setShowPw] = useState(false)
  const [showCpw, setShowCpw] = useState(false)

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      lastName: '',
      targetCountry: '',
      termsAccepted: false,
      privacyAccepted: false,
      marketingConsent: false,
    },
  })

  const password = useWatch({ control, name: 'password', defaultValue: '' })

  const onSubmit = async (data: FormData) => {
    if (!policies?.registrationAllowed) {
      toast.error('Registration is unavailable until current policies are ready.')
      return
    }
    try {
      await api.post('/auth/register', {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone || undefined,
        targetCountry: data.targetCountry || undefined,
        termsVersion: policies.termsVersion,
        privacyVersion: policies.privacyVersion,
        termsAccepted: data.termsAccepted,
        privacyAccepted: data.privacyAccepted,
        marketingConsent: data.marketingConsent,
        password: data.password,
      })
      toast.success('Registration submitted. Check your email for the 6-digit verification code.')
      router.push(`/verify-email?email=${encodeURIComponent(data.email)}`)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Registration failed'))
    }
  }

  const inputClass = (hasError?: boolean) =>
    `w-full px-3.5 py-2.5 rounded-md border text-sm outline-none transition-all bg-white text-text-primary placeholder:text-text-muted ${
      hasError
        ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]'
        : 'border-border-strong focus:border-[#1B3A6B] focus:ring-1 focus:ring-[#1B3A6B]'
    }`

  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-info">
          Student Onboarding
        </span>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-text-primary">
          Create your DigiAbroad account
        </h1>
        <p className="mt-1 text-xs text-text-muted">
          Begin your 2.5-year study abroad journey with zero commission bias.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {/* Name row */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="register-firstName"
              className="mb-1.5 block text-xs font-semibold text-text-secondary"
            >
              First Name *{' '}
              <span className="text-[10px] font-normal text-text-muted">(as on passport)</span>
            </label>
            <input
              {...register('firstName')}
              id="register-firstName"
              autoComplete="given-name"
              aria-invalid={!!errors.firstName}
              aria-describedby={errors.firstName ? 'register-firstName-error' : undefined}
              placeholder="e.g. Rohit"
              className={inputClass(!!errors.firstName)}
            />
            {errors.firstName && (
              <p id="register-firstName-error" role="alert" className="mt-1 text-xs text-error">
                {errors.firstName.message}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="register-lastName"
              className="mb-1.5 block text-xs font-semibold text-text-secondary"
            >
              Last Name (optional){' '}
              <span className="text-[10px] font-normal text-text-muted">(surname)</span>
            </label>
            <input
              {...register('lastName')}
              id="register-lastName"
              autoComplete="family-name"
              aria-invalid={!!errors.lastName}
              aria-describedby={errors.lastName ? 'register-lastName-error' : undefined}
              placeholder="e.g. Sharma"
              className={inputClass(!!errors.lastName)}
            />
            {errors.lastName && (
              <p id="register-lastName-error" role="alert" className="mt-1 text-xs text-error">
                {errors.lastName.message}
              </p>
            )}
          </div>
        </div>

        {/* Email */}
        <div>
          <label
            htmlFor="register-email"
            className="mb-1.5 block text-xs font-semibold text-text-secondary"
          >
            Email Address *{' '}
            <span className="text-[10px] font-normal text-text-muted">
              (for admission & visa reports)
            </span>
          </label>
          <input
            {...register('email')}
            id="register-email"
            autoComplete="email"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'register-email-error' : undefined}
            type="email"
            placeholder="e.g. rohit.sharma@gmail.com"
            className={inputClass(!!errors.email)}
          />
          {errors.email && (
            <p id="register-email-error" role="alert" className="mt-1 text-xs text-error">
              {errors.email.message}
            </p>
          )}
        </div>

        {/* Phone + Target Country */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="register-phone"
              className="mb-1.5 block text-xs font-semibold text-text-secondary"
            >
              Mobile number <span className="font-normal text-text-muted">(international)</span>
            </label>
            <div className="relative">
              <input
                {...register('phone')}
                id="register-phone"
                autoComplete="tel"
                aria-invalid={!!errors.phone}
                aria-describedby={errors.phone ? 'register-phone-error' : undefined}
                type="tel"
                placeholder="+919876543210"
                className={inputClass(!!errors.phone)}
              />
            </div>
            {errors.phone && (
              <p id="register-phone-error" role="alert" className="mt-1 text-xs text-error">
                {errors.phone.message}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="register-targetCountry"
              className="mb-1.5 block text-xs font-semibold text-text-secondary"
            >
              Preferred destination (optional)
            </label>
            <select
              {...register('targetCountry')}
              id="register-targetCountry"
              autoComplete="country"
              aria-invalid={!!errors.targetCountry}
              aria-describedby={errors.targetCountry ? 'register-targetCountry-error' : undefined}
              className={`${inputClass(!!errors.targetCountry)} cursor-pointer`}
            >
              <option value="">Not decided yet</option>
              {COUNTRIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            {errors.targetCountry && (
              <p
                id="register-targetCountry-error"
                role="alert"
                className="mt-1 text-xs text-error"
              >
                {errors.targetCountry.message}
              </p>
            )}
          </div>
        </div>

        {/* Password */}
        <div>
          <label
            htmlFor="register-password"
            className="mb-1.5 block text-xs font-semibold text-text-secondary"
          >
            Password *
          </label>
          <div className="relative">
            <input
              {...register('password')}
              id="register-password"
              autoComplete="new-password"
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? 'register-password-error' : undefined}
              type={showPw ? 'text' : 'password'}
              placeholder="Create a strong password"
              className={`${inputClass(!!errors.password)} pr-10`}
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
          <PasswordStrength password={password} />
          {errors.password && (
            <p id="register-password-error" role="alert" className="mt-1 text-xs text-error">
              {errors.password.message}
            </p>
          )}
        </div>

        {/* Confirm Password */}
        <div>
          <label
            htmlFor="register-confirmPassword"
            className="mb-1.5 block text-xs font-semibold text-text-secondary"
          >
            Confirm Password *
          </label>
          <div className="relative">
            <input
              {...register('confirmPassword')}
              id="register-confirmPassword"
              autoComplete="new-password"
              aria-invalid={!!errors.confirmPassword}
              aria-describedby={
                errors.confirmPassword ? 'register-confirmPassword-error' : undefined
              }
              type={showCpw ? 'text' : 'password'}
              placeholder="Confirm your password"
              className={`${inputClass(!!errors.confirmPassword)} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowCpw((v) => !v)}
              aria-label={showCpw ? "Hide password confirmation" : "Show password confirmation"}
              aria-pressed={showCpw}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-[#4B5563]"
              tabIndex={0}
            >
              {showCpw ? (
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
          {errors.confirmPassword && (
            <p
              id="register-confirmPassword-error"
              role="alert"
              className="mt-1 text-xs text-error"
            >
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        {policyError && (
          <p role="alert" className="text-error text-sm">
            {policyError}
          </p>
        )}
        {policies && !policies.registrationAllowed && (
          <p role="alert" className="text-error text-sm">
            Public registration is blocked until approved legal policies are available.
          </p>
        )}
        <div className="space-y-3 text-xs">
          <label className="flex items-start gap-2">
            <input type="checkbox" {...register('termsAccepted')} />I accept the{' '}
            <Link href="/terms" target="_blank" className="underline">
              draft Terms of Service
            </Link>{' '}
            (version {policies?.termsVersion || 'loading'}).
          </label>
          {errors.termsAccepted && (
            <p role="alert" className="text-error">
              {errors.termsAccepted.message}
            </p>
          )}
          <label className="flex items-start gap-2">
            <input type="checkbox" {...register('privacyAccepted')} />I acknowledge the{' '}
            <Link href="/privacy" target="_blank" className="underline">
              draft Privacy Policy
            </Link>{' '}
            (version {policies?.privacyVersion || 'loading'}).
          </label>
          {errors.privacyAccepted && (
            <p role="alert" className="text-error">
              {errors.privacyAccepted.message}
            </p>
          )}
          <label className="flex items-start gap-2">
            <input type="checkbox" {...register('marketingConsent')} />
            Send me optional product and marketing updates.
          </label>
        </div>
        <button
          type="submit"
          disabled={isSubmitting || !policies?.registrationAllowed}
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
              Creating account...
            </>
          ) : (
            'Create Account'
          )}
        </button>

        <p className="text-center text-xs text-text-muted">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  )
}
