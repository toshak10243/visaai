import type { ReactNode } from 'react';
import { Logo } from '@/components/logo';
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="h-dvh flex overflow-hidden">
      <aside className="hidden lg:flex lg:w-[38%] xl:w-[35%] flex-col justify-between p-12 bg-primary text-white">
        <Logo size={44} textColor="white" />
        <div>
          <p className="text-sm text-white/70 mb-5">
            CANADA · AUSTRALIA · GERMANY
          </p>
          <h2 className="text-3xl font-semibold text-balance leading-tight">
            Your next chapter starts with a clear plan.
          </h2>
          <p className="text-sm text-white/75 leading-7 mt-5 max-w-sm">
            Keep your documents, study options and preparation together—with
            guidance at every step.
          </p>
          <ol className="mt-8 space-y-4 text-sm">
            <li className="flex gap-3">
              <span className="text-accent">01</span> Build your study profile
            </li>
            <li className="flex gap-3">
              <span className="text-accent">02</span> Prepare documents and
              funding
            </li>
            <li className="flex gap-3">
              <span className="text-accent">03</span> Explore programmes and
              practise
            </li>
          </ol>
        </div>
        <p className="text-xs text-white/60 leading-6">
          Preparation support for your study journey. Admission and visa
          decisions remain with the relevant institutions and authorities.
        </p>
      </aside>
      <div className="flex-1 min-w-0 overflow-y-auto bg-bg-base">
        <div className="min-h-full flex flex-col items-center justify-center px-6 sm:px-10 py-10">
          <div className="w-full max-w-lg">
            <div className="lg:hidden mb-8 flex justify-center">
              <Logo size={36} />
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
