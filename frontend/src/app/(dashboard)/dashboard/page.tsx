'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { useAuthStore } from '@/store/auth.store'

export default function DashboardOverviewPage() {
  const user = useAuthStore((s) => s.user)
  const [profile, setProfile] = useState<any>(null)
  const [checklistStats, setChecklistStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadData() {
      try {
        const [profileRes, checklistRes] = await Promise.all([
          api.get('/profiles/me'),
          api.get('/checklist'),
        ])
        setProfile(profileRes.data)
        setChecklistStats(checklistRes.data)
      } catch (e) {
        console.error(e)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  const completion = profile?.profileCompletionPercentage || 25
  const country = profile?.targetCountry || 'Canada'

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 bg-white border border-[#E5E7EB] rounded-md p-6" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-44 bg-white border border-[#E5E7EB] rounded-md" />
          <div className="h-44 bg-white border border-[#E5E7EB] rounded-md" />
          <div className="h-44 bg-white border border-[#E5E7EB] rounded-md" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-white border border-[#E5E7EB] rounded-md p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#C9A84C]">
            Application Season 2026 / 2027
          </span>
          <h1 className="text-xl font-bold text-[#111827] mt-1">
            Welcome back, {user?.firstName || 'Rohit'}
          </h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Target Destination: <span className="font-semibold text-[#1B3A6B]">{country}</span>. Manage your document audit, visa risk analysis, and mock interviews below.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/onboarding"
            className="px-4 py-2 text-xs font-semibold rounded-md bg-[#1B3A6B] hover:bg-[#152D54] transition-colors shadow-sm inline-flex items-center gap-1.5 !text-white"
            style={{ color: '#FFFFFF', backgroundColor: '#1B3A6B' }}
          >
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2"
              viewBox="0 0 24 24"
              style={{ stroke: '#FFFFFF', color: '#FFFFFF' }}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            <span style={{ color: '#FFFFFF' }} className="text-white font-semibold">
              Edit Profile
            </span>
          </Link>
          <Link
            href="/checklist"
            className="px-4 py-2 text-xs font-semibold rounded-md border border-[#E5E7EB] bg-[#F8F9FB] text-[#111827] hover:bg-gray-100 transition-colors inline-flex items-center gap-1.5"
            style={{ color: '#111827' }}
          >
            <svg className="w-3.5 h-3.5 text-[#6B7280]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <span style={{ color: '#111827' }}>View Checklist</span>
          </Link>
        </div>
      </div>

      {/* 80% Profile Gate Warning (Clean SVG icon, no emojis) */}
      {completion < 80 && (
        <div className="bg-[#FFFBEB] border border-[#FCD34D] rounded-md p-4 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-full bg-[#D97706]/15 text-[#D97706] flex items-center justify-center shrink-0 mt-0.5">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <h3 className="text-xs font-bold text-[#92400E]">Profile Completion is {completion}% (Minimum 80% Required)</h3>
              <p className="text-[11px] text-[#B45309] mt-0.5">
                Complete your Academic details, English test scores, and Funding structure to unlock AI Document Verification and accurate Refusal Risk calculation.
              </p>
            </div>
          </div>
          <Link
            href="/onboarding"
            className="shrink-0 text-xs px-3.5 py-1.5 rounded-md bg-[#D97706] text-white font-semibold hover:bg-[#B45309] transition-colors shadow-sm"
          >
            Complete Profile
          </Link>
        </div>
      )}

      {/* Key Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Document Readiness Card */}
        <div className="bg-white border border-[#E5E7EB] rounded-md p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[#6B7280]">Document Readiness</span>
            <span className="text-xs font-bold text-[#1B3A6B] bg-[#1B3A6B]/5 px-2 py-0.5 rounded">
              {checklistStats?.collectedCount || 0} of {checklistStats?.totalDocuments || 8}
            </span>
          </div>
          <div className="text-2xl font-bold text-[#111827]">
            {checklistStats?.readinessPercentage || 0}%
          </div>
          <div className="w-full h-2 bg-[#E5E7EB] rounded-full mt-3 overflow-hidden">
            <div
              className="h-full bg-[#1B3A6B] rounded-full transition-all duration-300"
              style={{ width: `${checklistStats?.readinessPercentage || 0}%` }}
            />
          </div>
          <p className="text-[11px] text-[#6B7280] mt-3">
            {checklistStats?.collectedCount === checklistStats?.totalDocuments
              ? 'All required documents ready for submission.'
              : `${(checklistStats?.totalDocuments || 8) - (checklistStats?.collectedCount || 0)} documents pending collection.`}
          </p>
        </div>

        {/* Refusal Risk Status Card */}
        <div className="bg-white border border-[#E5E7EB] rounded-md p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[#6B7280]">Visa Refusal Risk</span>
            <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-[#DCFCE7] text-[#16A34A] border border-[#86EFAC]/50">
              Low Risk
            </span>
          </div>
          <div className="text-2xl font-bold text-[#16A34A]">
            92% Approval Odds
          </div>
          <p className="text-[11px] text-[#6B7280] mt-3">
            Clean travel record and strong funding structure. Address return ties in SOP to maximize success.
          </p>
          <Link href="/risk" className="text-xs font-semibold text-[#1B3A6B] hover:underline inline-flex items-center gap-1 mt-3">
            View Risk Breakdown
            <svg className="w-3 h-3 text-[#1B3A6B]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        </div>

        {/* SOP Status Card */}
        <div className="bg-white border border-[#E5E7EB] rounded-md p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[#6B7280]">Statement of Purpose (SOP)</span>
            <span className="text-[10px] font-bold text-[#7A5E1C] bg-[#FDF6E3] px-2 py-0.5 rounded border border-[#C9A84C]/30">
              AI Studio
            </span>
          </div>
          <div className="text-2xl font-bold text-[#111827]">
            85 / 100
          </div>
          <p className="text-[11px] text-[#6B7280] mt-3">
            Draft verified. Return intent and financial clarity scores satisfy consular expectations.
          </p>
          <Link href="/sop" className="text-xs font-semibold text-[#1B3A6B] hover:underline inline-flex items-center gap-1 mt-3">
            Open SOP Studio
            <svg className="w-3 h-3 text-[#1B3A6B]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        </div>
      </div>

      {/* Core Visa & Lifecycle Modules Grid */}
      <div className="bg-white border border-[#E5E7EB] rounded-md p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-bold text-[#111827]">Core AbroadOS Modules</h2>
            <p className="text-[11px] text-[#6B7280]">Full student journey from visa preparation to 2-year post-landing support</p>
          </div>
          <span className="text-[10px] px-2.5 py-1 rounded font-bold bg-[#1B3A6B]/10 text-[#1B3A6B] border border-[#1B3A6B]/20">
            Canada · Germany · Ireland
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {/* Module 1: Document Checklist */}
          <Link
            href="/checklist"
            className="p-4 rounded-md border border-[#E5E7EB] hover:border-[#1B3A6B] hover:bg-[#F8F9FB] transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="w-8 h-8 rounded-md bg-[#1B3A6B]/10 text-[#1B3A6B] flex items-center justify-center mb-2.5 group-hover:bg-[#1B3A6B] group-hover:text-white transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
              </div>
              <h4 className="text-xs font-bold text-[#111827]">Document Checklist</h4>
              <p className="text-[10px] text-[#6B7280] mt-1 line-clamp-2">Country specific document rules and format audits.</p>
            </div>
            <span className="text-[10px] font-semibold text-[#1B3A6B] mt-2 group-hover:underline">Explore</span>
          </Link>

          {/* Module 2: Financial & GIC */}
          <Link
            href="/financial"
            className="p-4 rounded-md border border-[#E5E7EB] hover:border-[#1B3A6B] hover:bg-[#F8F9FB] transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="w-8 h-8 rounded-md bg-[#1B3A6B]/10 text-[#1B3A6B] flex items-center justify-center mb-2.5 group-hover:bg-[#1B3A6B] group-hover:text-white transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h4 className="text-xs font-bold text-[#111827]">GIC & Blocked Accounts</h4>
              <p className="text-[10px] text-[#6B7280] mt-1 line-clamp-2">Canada GIC ($20,635 CAD) & Germany Sperrkonto verification.</p>
            </div>
            <span className="text-[10px] font-semibold text-[#1B3A6B] mt-2 group-hover:underline">Explore</span>
          </Link>

          {/* Module 3: SOP & LOR */}
          <Link
            href="/sop"
            className="p-4 rounded-md border border-[#E5E7EB] hover:border-[#1B3A6B] hover:bg-[#F8F9FB] transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="w-8 h-8 rounded-md bg-[#1B3A6B]/10 text-[#1B3A6B] flex items-center justify-center mb-2.5 group-hover:bg-[#1B3A6B] group-hover:text-white transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              </div>
              <h4 className="text-xs font-bold text-[#111827]">SOP & LOR Studio</h4>
              <p className="text-[10px] text-[#6B7280] mt-1 line-clamp-2">AI drafting with anti-rejection consular tone checks.</p>
            </div>
            <span className="text-[10px] font-semibold text-[#1B3A6B] mt-2 group-hover:underline">Explore</span>
          </Link>

          {/* Module 4: Mock Interview */}
          <Link
            href="/interview"
            className="p-4 rounded-md border border-[#E5E7EB] hover:border-[#1B3A6B] hover:bg-[#F8F9FB] transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="w-8 h-8 rounded-md bg-[#1B3A6B]/10 text-[#1B3A6B] flex items-center justify-center mb-2.5 group-hover:bg-[#1B3A6B] group-hover:text-white transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 100-6 3 3 0 000 6z" />
                </svg>
              </div>
              <h4 className="text-xs font-bold text-[#111827]">Mock Interview</h4>
              <p className="text-[10px] text-[#6B7280] mt-1 line-clamp-2">Real visa officer simulations with anti-cheat checks.</p>
            </div>
            <span className="text-[10px] font-semibold text-[#1B3A6B] mt-2 group-hover:underline">Explore</span>
          </Link>

          {/* Module 5: Unbiased Universities */}
          <Link
            href="/universities"
            className="p-4 rounded-md border border-[#E5E7EB] hover:border-[#1B3A6B] hover:bg-[#F8F9FB] transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="w-8 h-8 rounded-md bg-[#1B3A6B]/10 text-[#1B3A6B] flex items-center justify-center mb-2.5 group-hover:bg-[#1B3A6B] group-hover:text-white transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <h4 className="text-xs font-bold text-[#111827]">Zero-Bias Matcher</h4>
              <p className="text-[10px] text-[#6B7280] mt-1 line-clamp-2">100% algorithm matched. Zero commission conflict.</p>
            </div>
            <span className="text-[10px] font-semibold text-[#1B3A6B] mt-2 group-hover:underline">Explore</span>
          </Link>

          {/* Module 6: 2-Year Post Landing */}
          <Link
            href="/post-approval"
            className="p-4 rounded-md border border-[#E5E7EB] hover:border-[#1B3A6B] hover:bg-[#F8F9FB] transition-all group flex flex-col justify-between bg-[#FDF6E3]/30"
          >
            <div>
              <div className="w-8 h-8 rounded-md bg-[#C9A84C]/15 text-[#7A5E1C] flex items-center justify-center mb-2.5 group-hover:bg-[#C9A84C] group-hover:text-white transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h4 className="text-xs font-bold text-[#111827]">2-Year Support</h4>
              <p className="text-[10px] text-[#6B7280] mt-1 line-clamp-2">Academic & assignment support, housing, and SIM card.</p>
            </div>
            <span className="text-[10px] font-semibold text-[#7A5E1C] mt-2 group-hover:underline">Explore</span>
          </Link>
        </div>
      </div>
    </div>
  )
}

