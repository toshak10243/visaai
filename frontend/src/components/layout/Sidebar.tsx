'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuthStore } from '@/store/auth.store'

interface NavItem {
  label: string
  href: string
  icon: string
  badge?: string
}

const navItems: NavItem[] = [
  { label: 'Overview', href: '/dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
  { label: 'Student Profile & Vault', href: '/profile', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
  { label: 'Onboarding Wizard', href: '/onboarding', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
  { label: 'Document Checklist', href: '/checklist', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' },
  { label: 'AI Document Verification', href: '/documents', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
  { label: 'Financial & GIC Calculator', href: '/financial', icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
  { label: 'SOP & LOR Studio', href: '/sop', icon: 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z' },
  { label: 'Mock Visa Interview', href: '/interview', icon: 'M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 100-6 3 3 0 000 6z' },
  { label: 'Refusal Risk Score', href: '/risk', icon: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z' },
  { label: 'Unbiased Universities', href: '/universities', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' },
  { label: 'Scholarships & Funding', href: '/scholarships', icon: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253' },
  { label: 'Timeline & VFS Tracker', href: '/timeline', icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
  { label: 'Membership & Plans', href: '/plans', icon: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z' },
  { label: 'Post-Landing & Academic', href: '/post-approval', icon: 'M5 13l4 4L19 7', badge: '2 Yrs' },
]

export function Sidebar() {
  const pathname = usePathname()
  const user = useAuthStore((s) => s.user)

  return (
    <aside
      className="w-64 min-w-[16rem] max-w-[16rem] bg-[#1B3A6B] text-[#E8EDF5] flex flex-col h-full border-r border-[#152D54] shrink-0 select-none"
      style={{ width: '256px', minWidth: '256px', maxWidth: '256px' }}
    >
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center border-b border-white/10 shrink-0">
        <Link href="/dashboard" className="flex items-center gap-3 w-full">
          <div className="w-9 h-9 rounded-md bg-[#C9A84C] text-[#0F2744] flex items-center justify-center font-extrabold text-base shadow-sm shrink-0">
            A
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-bold text-white text-base tracking-tight leading-tight">AbroadOS</span>
            <span className="text-[10px] text-[#C9A84C] font-semibold tracking-wider uppercase">AI Study Abroad OS</span>
          </div>
        </Link>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-xs transition-colors ${
                isActive
                  ? 'bg-white/15 text-[#C9A84C] font-semibold'
                  : 'text-[#E8EDF5] hover:bg-white/10 hover:text-white'
              }`}
            >
              <svg
                className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#C9A84C]' : 'text-[#94A8C7]'}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
              </svg>
              <span className="truncate">{item.label}</span>
              {item.badge && (
                <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-[#C9A84C] text-[#0F2744] font-bold">
                  {item.badge}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* Plan Badge & Settings */}
      <div className="p-3 border-t border-white/10 bg-[#0F2744]/70 shrink-0">
        <div className="bg-white/5 border border-white/10 rounded-md p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-white leading-tight truncate">
              {user?.plan === 'starter'
                ? 'Plan A · Standard'
                : user?.plan === 'pro' || user?.plan === 'premium'
                ? 'Plan B · Comprehensive'
                : 'AbroadOS Free Tier'}
            </p>
            <p className="text-[10px] text-[#C9A84C] mt-0.5 truncate">
              {user?.plan === 'starter'
                ? '₹999 Plan Active'
                : user?.plan === 'pro' || user?.plan === 'premium'
                ? '2.5-Yr Bond Active'
                : 'Free Account (Default)'}
            </p>
          </div>
          <Link
            href="/plans"
            className="text-[10px] px-2.5 py-1.5 rounded bg-[#C9A84C] text-[#0F2744] font-bold hover:bg-[#B8963E] transition-colors shrink-0"
          >
            {user?.plan && user.plan !== 'free' ? 'Manage' : 'Upgrade'}
          </Link>
        </div>
      </div>
    </aside>
  )
}

