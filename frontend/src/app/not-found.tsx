import Link from 'next/link';
import { Logo } from '@/components/logo';
export default function NotFound() {
  return (
    <main className="min-h-dvh flex items-center justify-center bg-bg-base p-6">
      <section className="max-w-lg w-full rounded-xl border border-border bg-bg-card p-8 space-y-5">
        <Logo size={32} />
        <p className="text-sm text-text-muted">PAGE NOT FOUND</p>
        <h1 className="text-3xl font-semibold text-balance">
          Let’s get you back on track.
        </h1>
        <p className="text-sm text-text-secondary leading-7">
          This page may have moved, or the address may be incomplete. Return to
          your overview to continue preparing.
        </p>
        <Link
          href="/dashboard"
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-5 py-3 text-sm font-semibold text-white"
        >
          Open your overview
        </Link>
      </section>
    </main>
  );
}
