import Link from 'next/link';
import { GoBack } from '@/components/layout/GoBack';
import { Logo } from '@/components/logo';
export default function NotFound() {
  return (
    <main className="min-h-dvh flex items-center justify-center bg-bg-base p-6">
      <section className="max-w-lg w-full rounded-xl border border-border bg-bg-card p-8 space-y-5">
        <Logo size={32} />
        <svg viewBox="0 0 320 130" className="w-full max-w-xs" role="img" aria-label="A boarding pass and a route leading back home"><path d="M30 90C90 10 180 140 290 30" fill="none" stroke="#C9A84C" strokeWidth="2" strokeDasharray="5 7"/><rect x="45" y="20" width="95" height="90" rx="8" fill="#1B3A6B"/><circle cx="92" cy="55" r="18" fill="none" stroke="white" strokeWidth="2"/><path d="M74 55h36M92 37v36M68 88h48" stroke="white" strokeWidth="2"/><rect x="165" y="50" width="120" height="60" rx="8" fill="#F1F3F7" stroke="#D1D5DB"/><path d="M180 68h65M180 82h40M258 56v48" stroke="#1B3A6B" strokeWidth="3"/><circle cx="290" cy="30" r="5" fill="#C9A84C"/></svg><p className="text-sm text-text-muted">404 - A little off course</p>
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
        <nav className="flex gap-5 text-sm" aria-label="Recovery navigation"><GoBack/><Link href="/">Home</Link><Link href="/login">Sign in</Link></nav>
      </section>
    </main>
  );
}
