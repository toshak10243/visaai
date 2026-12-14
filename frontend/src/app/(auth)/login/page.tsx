'use client';

import { useState, Suspense } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@/lib/zod-resolver';
import { z } from 'zod';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/auth.store';
import { apiErrorMessage } from '@/lib/api-error';

const schema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean(),
});
type FormData = z.infer<typeof schema>;

function OAuthNotice(){const query=useSearchParams();return query.get('oauth')==='failed'?<p role="alert" className="rounded border border-error-border bg-error-bg p-3 text-sm text-error">Google sign-in was cancelled, expired or could not complete. Sign in with your existing method or retry after Google setup is configured.</p>:null}

export default function LoginPage() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const [showPw, setShowPw] = useState(false);
  const [loginError, setLoginError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: false,
    },
  });

  const onSubmit = async (data: FormData) => {
    setLoginError('');
    try {
      const cleanEmail = data.email.trim().toLowerCase();
      await login(cleanEmail, data.password, data.rememberMe);
      toast.success('Welcome back!');
      router.push('/dashboard');
    } catch (err: unknown) {
      const errorText = apiErrorMessage(
        err,
        'Could not sign in. Check your details and connection, then retry.',
      );
      toast.error(errorText);
      setLoginError(errorText);

      if (
        typeof errorText === 'string' &&
        (errorText.toLowerCase().includes('verify') ||
          errorText.toLowerCase().includes('otp'))
      ) {
        router.push(
          `/verify-email?email=${encodeURIComponent(data.email.trim().toLowerCase())}`,
        );
      }
    }
  };

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Title Header */}
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#C9A84C]">
          Student Portal
        </span>
        <h1 className="text-2xl font-bold text-[#111827] mt-1 tracking-tight">
          Sign in to AbroadOS
        </h1>
        <p className="text-xs text-[#6B7280] mt-1">
          Access your document audits, university matches, and mock visa
          sessions.
        </p>
      </div>

      <Suspense fallback={null}><OAuthNotice/></Suspense>
      {loginError && (
        <p
          role="alert"
          className="rounded-md border border-error-border bg-error-bg p-3 text-sm text-error"
        >
          {loginError}
        </p>
      )}
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="flex flex-col gap-4"
      >
        {/* Email */}
        <div>
          <label
            htmlFor="login-email"
            className="block text-xs font-semibold text-[#374151] mb-1.5"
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
            className={`w-full px-3.5 py-2.5 rounded-md border text-sm outline-none transition-all bg-white text-[#111827] placeholder:text-[#9CA3AF] ${
              errors.email
                ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]'
                : 'border-[#D1D5DB] focus:border-[#1B3A6B] focus:ring-1 focus:ring-[#1B3A6B]'
            }`}
          />
          {errors.email && (
            <p
              id="login-email-error"
              role="alert"
              className="mt-1 text-xs text-[#DC2626] font-medium"
            >
              {errors.email.message}
            </p>
          )}
        </div>

        {/* Password */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-[#374151]"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs text-[#1B3A6B] font-medium hover:underline"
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
              aria-describedby={
                errors.password ? 'login-password-error' : undefined
              }
              type={showPw ? 'text' : 'password'}
              placeholder="Enter your password"
              className={`w-full px-3.5 py-2.5 pr-10 rounded-md border text-sm outline-none transition-all bg-white text-[#111827] placeholder:text-[#9CA3AF] ${
                errors.password
                  ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]'
                  : 'border-[#D1D5DB] focus:border-[#1B3A6B] focus:ring-1 focus:ring-[#1B3A6B]'
              }`}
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
          {errors.password && (
            <p
              id="login-password-error"
              role="alert"
              className="mt-1 text-xs text-[#DC2626] font-medium"
            >
              {errors.password.message}
            </p>
          )}
        </div>

        {/* Submit Button */}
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
              Signing in...
            </>
          ) : (
            'Sign In to Dashboard'
          )}
        </button>

        <label className="flex items-center gap-2 text-xs text-text-secondary"><input type="checkbox" {...register('rememberMe')} />Remember me for up to 30 days on this device</label>
        {/* New Account Link */}
        <p className="text-center text-xs text-[#6B7280] mt-1">
          Don&apos;t have an account yet?{' '}
          <Link
            href="/register"
            className="text-[#1B3A6B] font-semibold hover:underline"
          >
            Create an AbroadOS account
          </Link>
        </p>
      </form>

      {/* Divider */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-px bg-[#E5E7EB]" />
        <span className="text-xs text-[#9CA3AF] uppercase tracking-wider font-medium">
          or
        </span>
        <div className="flex-1 h-px bg-[#E5E7EB]" />
      </div>

      {/* Google Sign In */}
      <a
        href={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1'}/auth/google`}
        className="flex items-center justify-center gap-3 w-full py-2.5 px-4 rounded-md border border-[#D1D5DB] bg-white hover:bg-[#F8F9FB] text-xs font-semibold text-[#374151] transition-colors shadow-xs"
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
  );
}
