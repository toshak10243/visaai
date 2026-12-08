import type { ReactNode } from 'react'
import { Logo } from '@/components/logo'

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="h-screen flex overflow-hidden">
      {/* ── Left panel: Minimalist clean Navy with simple prominent Logo ── */}
      <div
        className="hidden lg:flex lg:w-[38%] xl:w-[35%] flex-col items-center justify-center relative p-12 overflow-hidden"
        style={{ background: '#0F2744' }}
      >
        {/* Soft atmospheric glow */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(circle at center, rgba(27, 58, 107, 0.5) 0%, transparent 70%)',
          }}
        />

        {/* Clean Center Logo */}
        <div className="relative z-10 flex flex-col items-center text-center">
          <Logo size={52} textColor="white" />
          <span
            style={{
              color: '#C9A84C',
              fontSize: '0.72rem',
              fontWeight: 700,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              marginTop: '0.85rem',
            }}
          >
            AI Study Abroad Operating System
          </span>
        </div>
      </div>

      {/* ── Right panel ── */}
      <div className="flex-1 overflow-y-auto bg-[#F8F9FB]">
        <div className="min-h-full flex flex-col items-center justify-center px-6 sm:px-10 py-10">
          <div className="w-full max-w-lg">
            {/* Mobile logo */}
            <div className="lg:hidden mb-8 flex justify-center">
              <Logo size={36} />
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
