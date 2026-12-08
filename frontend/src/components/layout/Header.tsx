'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { api } from '@/lib/axios'
import { useAuthStore } from '@/store/auth.store'

export function Header() {
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)

  const [completionScore, setCompletionScore] = useState<number>(45)
  const [country, setCountry] = useState<string>('Canada')

  useEffect(() => {
    async function loadProfile() {
      try {
        const { data } = await api.get('/profiles/me')
        if (data) {
          setCompletionScore(data.profileCompletionPercentage || 45)
          setCountry(data.targetCountry || 'Canada')
        }
      } catch {
        // use defaults
      }
    }
    loadProfile()
  }, [])

  const handleLogout = async () => {
    try {
      await logout()
      router.replace('/login')
    } catch {
      toast.error('Could not sign out. Check your connection and retry.')
    }
  }

  const isReady = completionScore >= 80

  return (
    <header className="h-16 bg-[#FFFFFF] border-b border-[#E5E7EB] px-6 flex items-center justify-between shrink-0">
      {/* Left: Active Destination Badge */}
      <div className="flex items-center gap-3">
        <span className="text-xs font-medium text-[#6B7280]">Destination:</span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold bg-[#1B3A6B]/10 text-[#1B3A6B] border border-[#1B3A6B]/20">
          <span className="w-1.5 h-1.5 rounded-full bg-[#1B3A6B]" />
          {country} Student Visa
        </span>
      </div>

      {/* Right: Profile Meter + Account */}
      <div className="flex items-center gap-6">
        {/* Profile Completion Meter */}
        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-[11px] block font-medium text-[#6B7280]">Profile Completion</span>
            <div className="flex items-center gap-1.5 justify-end">
              <span className={`text-xs font-bold ${isReady ? 'text-[#16A34A]' : 'text-[#D97706]'}`}>
                {completionScore}%
              </span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                isReady ? 'bg-[#DCFCE7] text-[#16A34A]' : 'bg-[#FEF3C7] text-[#D97706]'
              }`}>
                {isReady ? 'Ready' : 'Action Required'}
              </span>
            </div>
          </div>
          <div className="w-24 h-2 bg-[#E5E7EB] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isReady ? 'bg-[#16A34A]' : 'bg-[#D97706]'
              }`}
              style={{ width: `${completionScore}%` }}
            />
          </div>
        </div>

        {/* User Info & Logout */}
        <div className="flex items-center gap-3 pl-4 border-l border-[#E5E7EB]">
          <Link
            href="/profile"
            className="flex items-center gap-3 hover:opacity-85 transition-all cursor-pointer group"
            title="Open Student Profile & Vault"
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl.startsWith('http') ? user.avatarUrl : `http://localhost:4000${user.avatarUrl}`}
                alt={user.firstName}
                className="w-8 h-8 rounded-full object-cover border border-[#1B3A6B]/20 group-hover:ring-2 group-hover:ring-[#1B3A6B] transition-all"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#1B3A6B] text-white flex items-center justify-center font-bold text-xs group-hover:ring-2 group-hover:ring-[#1B3A6B] transition-all">
                {user?.firstName?.[0] || 'T'}
              </div>
            )}
            <div className="hidden md:block text-left">
              <p className="text-xs font-semibold text-[#111827] leading-tight group-hover:text-[#1B3A6B] transition-colors">
                {user ? `${user.firstName} ${user.lastName}` : 'Toshak Sharma'}
              </p>
              <p className="text-[10px] text-[#6B7280]">
                {user?.email || 'toshak10243@gmail.com'}
              </p>
            </div>
          </Link>

          <button
            onClick={handleLogout}
            title="Log out"
            className="p-1.5 text-[#6B7280] hover:text-[#DC2626] rounded-md hover:bg-gray-100 transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  )
}

