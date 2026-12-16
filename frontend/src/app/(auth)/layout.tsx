import type { ReactNode } from 'react'
import { Logo } from '@/components/logo'
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-shell flex h-dvh overflow-hidden">
      <aside className="bg-primary hidden flex-col justify-between p-12 text-white lg:flex lg:w-[38%] xl:w-[35%]">
        <Logo size={44} textColor="white" />
        <div>
          <p className="mb-5 text-sm text-white/70">
            CANADA / IRELAND / DUBAI (UAE) / AUSTRALIA / UK
          </p>
          <h2 className="text-balance text-3xl font-semibold leading-tight">
            Your next chapter starts with a clear plan.
          </h2>
          <p className="mt-5 max-w-sm text-sm leading-7 text-white/75">
            Keep your documents, study options and preparation together—with guidance at every step.
          </p>
          <ol className="mt-8 space-y-4 text-sm">
            <li className="flex gap-3">
              <span className="text-info-border">01</span> Build your study profile
            </li>
            <li className="flex gap-3">
              <span className="text-info-border">02</span> Prepare documents and funding
            </li>
            <li className="flex gap-3">
              <span className="text-info-border">03</span> Explore programmes and practise
            </li>
          </ol>
        </div>
        <p className="text-xs leading-6 text-white/60">
          DigiAbroad - digiabroad.com - Preparation support for your study journey. Admission and visa decisions remain with the
          relevant institutions and authorities.
        </p>
      </aside>
      <div className="bg-bg-base min-w-0 flex-1 overflow-y-auto">
        <div className="flex min-h-full flex-col items-center justify-center px-6 py-10 sm:px-10">
          <div className="auth-form-panel w-full max-w-lg">
            <div className="mb-8 flex justify-center lg:hidden">
              <Logo size={36} />
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
