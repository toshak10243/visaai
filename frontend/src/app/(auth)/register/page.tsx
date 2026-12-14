'use client';

import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@/lib/zod-resolver';
import { z } from 'zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { api } from '@/lib/axios';
import { apiErrorMessage } from '@/lib/api-error';

const COUNTRIES = [
  { value: 'CA', label: 'Canada' },
  { value: 'AU', label: 'Australia' },
  { value: 'DE', label: 'Germany' },
];

const schema = z
  .object({
    firstName: z.string().trim().min(2, 'Min 2 characters').max(50),
    lastName: z.string().trim().min(2, 'Min 2 characters').max(50),
    email: z.string().trim().email('Please enter a valid email address'),
    phone: z
      .string()
      .regex(/^(\+91)?[6-9]\d{9}$/, 'Invalid Indian mobile number (10 digits)')
      .optional()
      .or(z.literal('')),
    targetCountry: z.enum(['CA', 'AU', 'DE']).refine((v) => v !== undefined, {
      message: 'Please select your target country',
    }),
    password: z
      .string()
      .min(8, 'Minimum 8 characters')
      .refine(
        (value) => new TextEncoder().encode(value).length <= 72,
        'Password is too long (maximum 72 UTF-8 bytes)',
      )
      .regex(/[A-Z]/, 'Must include an uppercase letter')
      .regex(/[0-9]/, 'Must include a number')
      .regex(/[^A-Za-z0-9]/, 'Must include a special character'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type FormData = z.infer<typeof schema>;

function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: '8+ chars', ok: password.length >= 8 },
    { label: 'Uppercase', ok: /[A-Z]/.test(password) },
    { label: 'Number', ok: /[0-9]/.test(password) },
    { label: 'Special', ok: /[^A-Za-z0-9]/.test(password) },
  ];
  if (!password) return null;
  const score = checks.filter((c) => c.ok).length;
  const color =
    score <= 1
      ? '#DC2626'
      : score === 2
        ? '#D97706'
        : score === 3
          ? '#EAB308'
          : '#16A34A';

  return (
    <div className="mt-2 space-y-1">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((i) => (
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
                <circle
                  cx="6"
                  cy="6"
                  r="4.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>
            )}
            {c.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const [showPw, setShowPw] = useState(false);
  const [showCpw, setShowCpw] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const password = useWatch({ control, name: 'password', defaultValue: '' });

  const onSubmit = async (data: FormData) => {
    try {
      await api.post('/auth/register', {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone || undefined,
        targetCountry: data.targetCountry,
        password: data.password,
      });
      toast.success(
        'Registration submitted. Check your email for the 4-digit verification code.',
      );
      router.push(`/verify-email?email=${encodeURIComponent(data.email)}`);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Registration failed'));
    }
  };

  const inputClass = (hasError?: boolean) =>
    `w-full px-3.5 py-2.5 rounded-md border text-sm outline-none transition-all bg-white text-[#111827] placeholder:text-[#9CA3AF] ${
      hasError
        ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]'
        : 'border-[#D1D5DB] focus:border-[#1B3A6B] focus:ring-1 focus:ring-[#1B3A6B]'
    }`;

  return (
    <div className="w-full flex flex-col gap-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#C9A84C]">
          Student Onboarding
        </span>
        <h1 className="text-2xl font-bold text-[#111827] mt-1 tracking-tight">
          Create your AbroadOS account
        </h1>
        <p className="text-xs text-[#6B7280] mt-1">
          Begin your 2.5-year study abroad journey with zero commission bias.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {/* Name row */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="register-firstName"
              className="block text-xs font-semibold text-[#374151] mb-1.5"
            >
              First Name *{' '}
              <span className="text-[10px] text-[#6B7280] font-normal">
                (as on passport)
              </span>
            </label>
            <input
              {...register('firstName')}
              id="register-firstName"
              autoComplete="given-name"
              aria-invalid={!!errors.firstName}
              aria-describedby={
                errors.firstName ? 'register-firstName-error' : undefined
              }
              placeholder="e.g. Rohit"
              className={inputClass(!!errors.firstName)}
            />
            {errors.firstName && (
              <p
                id="register-firstName-error"
                role="alert"
                className="mt-1 text-xs text-[#DC2626]"
              >
                {errors.firstName.message}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="register-lastName"
              className="block text-xs font-semibold text-[#374151] mb-1.5"
            >
              Last Name *{' '}
              <span className="text-[10px] text-[#6B7280] font-normal">
                (surname)
              </span>
            </label>
            <input
              {...register('lastName')}
              id="register-lastName"
              autoComplete="family-name"
              aria-invalid={!!errors.lastName}
              aria-describedby={
                errors.lastName ? 'register-lastName-error' : undefined
              }
              placeholder="e.g. Sharma"
              className={inputClass(!!errors.lastName)}
            />
            {errors.lastName && (
              <p
                id="register-lastName-error"
                role="alert"
                className="mt-1 text-xs text-[#DC2626]"
              >
                {errors.lastName.message}
              </p>
            )}
          </div>
        </div>

        {/* Email */}
        <div>
          <label
            htmlFor="register-email"
            className="block text-xs font-semibold text-[#374151] mb-1.5"
          >
            Email Address *{' '}
            <span className="text-[10px] text-[#6B7280] font-normal">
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
            <p
              id="register-email-error"
              role="alert"
              className="mt-1 text-xs text-[#DC2626]"
            >
              {errors.email.message}
            </p>
          )}
        </div>

        {/* Phone + Target Country */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="register-phone"
              className="block text-xs font-semibold text-[#374151] mb-1.5"
            >
              Mobile number{' '}
              <span className="text-[#9CA3AF] font-normal">(optional)</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#9CA3AF] select-none font-medium">
                +91
              </span>
              <input
                {...register('phone')}
                id="register-phone"
                autoComplete="tel-national"
                aria-invalid={!!errors.phone}
                aria-describedby={
                  errors.phone ? 'register-phone-error' : undefined
                }
                type="tel"
                placeholder="9876543210"
                className={`${inputClass(!!errors.phone)} pl-10`}
              />
            </div>
            {errors.phone && (
              <p
                id="register-phone-error"
                role="alert"
                className="mt-1 text-xs text-[#DC2626]"
              >
                {errors.phone.message}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="register-targetCountry"
              className="block text-xs font-semibold text-[#374151] mb-1.5"
            >
              Target Destination *
            </label>
            <select
              {...register('targetCountry')}
              id="register-targetCountry"
              autoComplete="country"
              aria-invalid={!!errors.targetCountry}
              aria-describedby={
                errors.targetCountry
                  ? 'register-targetCountry-error'
                  : undefined
              }
              className={`${inputClass(!!errors.targetCountry)} cursor-pointer`}
            >
              <option value="">Select country</option>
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
                className="mt-1 text-xs text-[#DC2626]"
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
            className="block text-xs font-semibold text-[#374151] mb-1.5"
          >
            Password *
          </label>
          <div className="relative">
            <input
              {...register('password')}
              id="register-password"
              autoComplete="new-password"
              aria-invalid={!!errors.password}
              aria-describedby={
                errors.password ? 'register-password-error' : undefined
              }
              type={showPw ? 'text' : 'password'}
              placeholder="Create a strong password"
              className={`${inputClass(!!errors.password)} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#4B5563]"
              tabIndex={-1}
            >
              {showPw ? (
                <svg
                  className="w-4 h-4"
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
                  className="w-4 h-4"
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
            <p
              id="register-password-error"
              role="alert"
              className="mt-1 text-xs text-[#DC2626]"
            >
              {errors.password.message}
            </p>
          )}
        </div>

        {/* Confirm Password */}
        <div>
          <label
            htmlFor="register-confirmPassword"
            className="block text-xs font-semibold text-[#374151] mb-1.5"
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
                errors.confirmPassword
                  ? 'register-confirmPassword-error'
                  : undefined
              }
              type={showCpw ? 'text' : 'password'}
              placeholder="Confirm your password"
              className={`${inputClass(!!errors.confirmPassword)} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowCpw((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#4B5563]"
              tabIndex={-1}
            >
              {showCpw ? (
                <svg
                  className="w-4 h-4"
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
                  className="w-4 h-4"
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
              className="mt-1 text-xs text-[#DC2626]"
            >
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-2.5 px-4 bg-[#1B3A6B] hover:bg-[#152D54] text-white text-sm font-semibold rounded-md shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
        >
          {isSubmitting ? (
            <>
              <svg
                className="animate-spin h-4 w-4 text-white"
                fill="none"
                viewBox="0 0 24 24"
              >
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

        <p className="text-center text-xs text-[#6B7280]">
          Already have an account?{' '}
          <Link
            href="/login"
            className="text-[#1B3A6B] font-semibold hover:underline"
          >
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
