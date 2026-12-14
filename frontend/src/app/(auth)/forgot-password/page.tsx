'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@/lib/zod-resolver';
import { z } from 'zod';
import Link from 'next/link';
import { toast } from 'sonner';
import { api } from '@/lib/axios';
import { apiErrorMessage } from '@/lib/api-error';

const schema = z.object({
  email: z.string().email('Invalid email address'),
});
type FormData = z.infer<typeof schema>;

export default function ForgotPage() {
  const [type, setType] = useState<'password' | 'username'>('password');
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    try {
      if (type === 'password') {
        await api.post('/auth/forgot-password', { email: data.email });
      } else {
        await api.post('/auth/forgot-username', { email: data.email });
      }
      setSent(true);
    } catch (err: unknown) {
      toast.error(
        apiErrorMessage(err, 'Could not complete this request. Please retry.'),
      );
    }
  };

  const inputCls = (err?: { message?: string }) =>
    `w-full px-4 py-2.5 rounded-lg border text-sm outline-none transition-all bg-white
     text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]
     focus:ring-4 focus:ring-[var(--color-primary)]/10
     ${err ? 'border-red-400 focus:border-red-400' : 'border-[var(--color-border)] focus:border-[var(--color-primary)]'}`;

  /* ── Success state ── */
  if (sent) {
    return (
      <div className="w-full flex flex-col items-center gap-5 text-center py-4">
        <div className="w-14 h-14 rounded-full bg-green-50 flex items-center justify-center">
          <svg
            width="28"
            height="28"
            fill="none"
            stroke="#22c55e"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path
              d="M20 6 9 17l-5-5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <div>
          <h2 className="text-xl font-bold text-[var(--color-text-primary)] mb-1">
            Check your email
          </h2>
          <p className="text-sm text-[var(--color-text-secondary)] max-w-xs">
            {type === 'password'
              ? 'If an eligible account exists for this email address, you will receive password reset instructions.'
              : 'If an account exists for this email address, you will receive your username.'}
          </p>
        </div>
        <Link
          href="/login"
          className="text-sm text-[var(--color-primary)] font-medium hover:underline"
        >
          Back to sign in
        </Link>
      </div>
    );
  }

  /* ── Main form ── */
  return (
    <div className="w-full flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-text-primary)] mb-1">
          Account recovery
        </h1>
        <p className="text-sm text-[var(--color-text-secondary)]">
          Tell us what you need help with and we will send it to your email.
        </p>
      </div>

      {/* Radio selector */}
      <div className="flex flex-col gap-2.5">
        {(
          [
            {
              value: 'password',
              label: 'I forgot my password',
              sub: 'We will send a reset link to your email',
            },
            {
              value: 'username',
              label: 'I forgot my username',
              sub: 'We will send your username to your email',
            },
          ] as const
        ).map((opt) => (
          <label
            key={opt.value}
            onClick={() => setType(opt.value)}
            className="flex items-center gap-3.5 p-3.5 rounded-xl border cursor-pointer transition-all"
            style={{
              borderColor:
                type === opt.value
                  ? 'var(--color-primary)'
                  : 'var(--color-border)',
              background:
                type === opt.value
                  ? 'var(--color-primary-subtle, #eef2ff)'
                  : 'white',
            }}
          >
            {/* Custom radio */}
            <div
              className="w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-all"
              style={{
                borderColor:
                  type === opt.value ? 'var(--color-primary)' : '#d1d5db',
              }}
            >
              {type === opt.value && (
                <div
                  className="w-2 h-2 rounded-full"
                  style={{ background: 'var(--color-primary)' }}
                />
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-[var(--color-text-primary)]">
                {opt.label}
              </p>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                {opt.sub}
              </p>
            </div>
          </label>
        ))}
      </div>

      {/* Email form */}
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="flex flex-col gap-4"
      >
        <div>
          <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
            Email Address
          </label>
          <input
            {...register('email')}
            type="email"
            placeholder="you@email.com"
            className={inputCls(errors.email)}
          />
          {errors.email && (
            <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-2.5 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {isSubmitting ? (
            <>
              <svg
                className="animate-spin h-4 w-4"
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
              Sending...
            </>
          ) : type === 'password' ? (
            'Send reset link'
          ) : (
            'Send my username'
          )}
        </button>
      </form>

      <p className="text-center text-sm text-[var(--color-text-secondary)]">
        Remembered it?{' '}
        <Link
          href="/login"
          className="text-[var(--color-primary)] font-medium hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
