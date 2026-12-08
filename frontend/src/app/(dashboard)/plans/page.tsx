'use client'

import { useState, Fragment } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/axios'
import { useAuthStore } from '@/store/auth.store'

interface PlanFeature {
  name: string
  free: boolean | string
  planA: boolean | string
  planB: boolean | string
}

const COMPARISON_FEATURES: { category: string; features: PlanFeature[] }[] = [
  {
    category: 'Visa Preparation & Document Audits',
    features: [
      { name: 'Student Profile & Dossier Setup', free: true, planA: true, planB: true },
      { name: 'Country-Specific Visa Checklists (CA, DE, IE)', free: true, planA: true, planB: true },
      { name: 'Document Vault Storage', free: '3 Documents', planA: 'Unlimited (8+ Docs)', planB: 'Unlimited (8+ Docs)' },
      { name: 'AI Document Verification (MRZ, TRF, Bank Statements)', free: false, planA: true, planB: true },
      { name: 'AI Visa Refusal Risk Assessment & Report', free: false, planA: true, planB: true },
      { name: 'Financial & GIC / Blocked Account Calculator', free: false, planA: true, planB: true },
      { name: 'VFS / Embassy Deadline Tracker & Alerts', free: false, planA: true, planB: true },
    ],
  },
  {
    category: 'Advanced AI Studios & Applications',
    features: [
      { name: 'AI SOP & LOR Studio (Drafts + Rewrites)', free: false, planA: 'Basic 1 Draft', planB: 'Unlimited Drafts' },
      { name: 'AI Mock Visa Interview Simulator (Voice + Anti-Cheat)', free: false, planA: false, planB: true },
      { name: 'Zero-Bias University & Scholarship Engine (5,000+ Inst)', free: false, planA: false, planB: true },
      { name: 'Pre-Departure Orientation & Forex Checklist', free: false, planA: true, planB: true },
    ],
  },
  {
    category: 'Post-Landing & Human Support',
    features: [
      { name: 'Platform Access Duration', free: 'Lifetime', planA: '6 Months', planB: '2.5 Years Bond' },
      { name: '2 Years Post-Landing Academic & Assignment Support', free: false, planA: false, planB: true },
      { name: 'Continuous GPA Defense & Syllabus Guidance', free: false, planA: false, planB: true },
      { name: 'Support Channel', free: 'Standard Email', freeSupport: true, planA: 'Priority Email', planB: '24/7 DigiChat + Calling' } as any,
    ],
  },
]

export default function PlansPage() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const [upgradingPlan, setUpgradingPlan] = useState<string | null>(null)

  // Current active plan from user state
  const currentPlan = user?.plan || 'free'

  const handleSelectPlan = async (targetPlan: 'starter' | 'pro' | 'free') => {
    if (targetPlan === currentPlan) {
      toast.info('You are already subscribed to this plan.')
      return
    }

    setUpgradingPlan(targetPlan)
    try {
      const { data } = await api.post('/payments/upgrade-plan', { plan: targetPlan })
      if (user) {
        setUser({ ...user, plan: data.plan })
      }
      toast.success(data.message || 'Plan updated successfully!')
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update plan')
    } finally {
      setUpgradingPlan(null)
    }
  }

  const isCurrentPlan = (planKey: string) => {
    if (planKey === 'free' && (!currentPlan || currentPlan === 'free')) return true
    if (planKey === 'starter' && currentPlan === 'starter') return true
    if (planKey === 'pro' && (currentPlan === 'pro' || currentPlan === 'premium')) return true
    return false
  }

  return (
    <div className="space-y-10 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto pt-4 space-y-2">
        <span className="text-[11px] font-bold text-[#C9A84C] tracking-wider uppercase px-3 py-1 bg-[#1B3A6B]/10 rounded-full border border-[#1B3A6B]/20">
          Transparent Membership Pricing
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] tracking-tight">
          Choose Your AbroadOS Study Abroad Journey
        </h1>
        <p className="text-xs sm:text-sm text-[#6B7280]">
          Every student starts on the <strong className="text-[#111827]">Free Tier by default</strong>. Upgrade anytime to unlock our AI forensic document audits, refusal risk scoring, or the full 2.5-year post-landing academic ecosystem.
        </p>
      </div>

      {/* Active Plan Indicator Bar */}
      <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#1B3A6B]/10 text-[#1B3A6B] flex items-center justify-center shrink-0">
            <svg className="w-5 h-5 text-[#1B3A6B]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#6B7280]">Active Account Status:</span>
              <span className="text-xs font-bold text-[#111827] uppercase">
                {currentPlan === 'starter'
                  ? 'Plan A — Standard Visa Prep (₹999)'
                  : currentPlan === 'pro' || currentPlan === 'premium'
                  ? 'Plan B — Comprehensive 2.5-Year (₹1,999)'
                  : 'Free Forever Tier (Default)'}
              </span>
            </div>
            <p className="text-[11px] text-[#6B7280] mt-0.5">
              Target Destination: <strong>{(user as any)?.targetCountry || 'Canada'}</strong> · All features are configured for Canadian (IRCC), German (APS), and Irish (Stamp 2) rules.
            </p>
          </div>
        </div>

        {currentPlan !== 'free' && (
          <button
            onClick={() => handleSelectPlan('free')}
            disabled={upgradingPlan !== null}
            className="text-xs text-[#6B7280] hover:text-[#DC2626] font-medium underline cursor-pointer"
          >
            Downgrade to Free Tier
          </button>
        )}
      </div>

      {/* 3 Pricing Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        {/* CARD 1: Free Tier */}
        <div className={`bg-[#FFFFFF] border rounded-2xl p-6 flex flex-col justify-between transition-all ${
          isCurrentPlan('free')
            ? 'border-[#1B3A6B] ring-2 ring-[#1B3A6B]/20 shadow-md'
            : 'border-[#E5E7EB] hover:border-gray-300 shadow-sm'
        }`}>
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">Free Account</span>
              {isCurrentPlan('free') && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#DCFCE7] text-[#16A34A] border border-[#BBF7D0]">
                  Active Plan
                </span>
              )}
            </div>

            <h3 className="text-lg font-bold text-[#111827] mt-2">Free Starter</h3>
            <p className="text-xs text-[#6B7280] mt-1">
              Default plan on registration. Perfect for students exploring destinations and basic document checklists.
            </p>

            <div className="mt-5 pb-5 border-b border-[#E5E7EB]">
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-extrabold text-[#111827]">₹0</span>
                <span className="text-xs text-[#6B7280] font-medium">/ Lifetime Free</span>
              </div>
              <span className="text-[11px] text-[#16A34A] font-semibold mt-1 block">
                No credit card required
              </span>
            </div>

            <ul className="mt-5 space-y-3 text-xs text-[#374151]">
              <li className="flex items-start gap-2.5">
                <svg className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span>Student Profile & Dossier Setup</span>
              </li>
              <li className="flex items-start gap-2.5">
                <svg className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span>Country Checklists (Canada, Germany, Ireland)</span>
              </li>
              <li className="flex items-start gap-2.5">
                <svg className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span>Document Vault (Up to 3 documents)</span>
              </li>
              <li className="flex items-start gap-2.5">
                <svg className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span>Profile Completion & Progress Meter</span>
              </li>
              <li className="flex items-start gap-2.5 text-[#9CA3AF]">
                <span className="w-4 h-4 shrink-0 mt-0.5 text-center font-bold">—</span>
                <span>AI Forensic Document Audits (Locked)</span>
              </li>
              <li className="flex items-start gap-2.5 text-[#9CA3AF]">
                <span className="w-4 h-4 shrink-0 mt-0.5 text-center font-bold">—</span>
                <span>Visa Refusal Risk Assessment (Locked)</span>
              </li>
            </ul>
          </div>

          <div className="mt-8">
            <button
              type="button"
              disabled={isCurrentPlan('free') || upgradingPlan !== null}
              onClick={() => handleSelectPlan('free')}
              className={`w-full py-2.5 rounded-lg text-xs font-semibold transition-all ${
                isCurrentPlan('free')
                  ? 'bg-gray-100 text-[#6B7280] cursor-default'
                  : 'border border-[#1B3A6B] text-[#1B3A6B] hover:bg-[#1B3A6B]/5 cursor-pointer'
              }`}
            >
              {isCurrentPlan('free') ? 'Active Free Plan' : 'Switch to Free'}
            </button>
          </div>
        </div>

        {/* CARD 2: Plan A — Standard Visa Prep (₹999) */}
        <div className={`bg-[#FFFFFF] border rounded-2xl p-6 flex flex-col justify-between transition-all relative ${
          isCurrentPlan('starter')
            ? 'border-[#1B3A6B] ring-2 ring-[#1B3A6B]/20 shadow-lg'
            : 'border-[#E5E7EB] hover:border-gray-300 shadow-sm'
        }`}>
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1B3A6B]">Plan A · Standard</span>
              {isCurrentPlan('starter') && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#DCFCE7] text-[#16A34A] border border-[#BBF7D0]">
                  Active Plan
                </span>
              )}
            </div>

            <h3 className="text-lg font-bold text-[#111827] mt-2">Visa Preparation</h3>
            <p className="text-xs text-[#6B7280] mt-1">
              Essential forensic document verification and refusal risk defense for your visa filing.
            </p>

            <div className="mt-5 pb-5 border-b border-[#E5E7EB]">
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-extrabold text-[#111827]">₹999</span>
                <span className="text-xs text-[#6B7280] font-medium">/ 6 Months Access</span>
              </div>
              <span className="text-[11px] text-[#C9A84C] font-semibold mt-1 block">
                One-time payment · Complete Visa Preparation
              </span>
            </div>

            <ul className="mt-5 space-y-3 text-xs text-[#374151]">
              <li className="flex items-start gap-2.5 font-medium text-[#111827]">
                <svg className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span>Everything included in Free Starter, plus:</span>
              </li>
              <li className="flex items-start gap-2.5">
                <svg className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span><strong>AI Document Verification:</strong> MRZ Passport checks, IELTS TRF validation & Bank statement balance analysis</span>
              </li>
              <li className="flex items-start gap-2.5">
                <svg className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span><strong>Visa Refusal Risk Assessment:</strong> Low/Medium/High score + factor mitigation breakdown</span>
              </li>
              <li className="flex items-start gap-2.5">
                <svg className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span><strong>Financial Calculator:</strong> GIC ($20,635 CAD) & Sperrkonto (€11,208) currency conversion</span>
              </li>
              <li className="flex items-start gap-2.5">
                <svg className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span><strong>Full 8-Document Master Vault:</strong> Embassy pre-screening reports</span>
              </li>
              <li className="flex items-start gap-2.5 text-[#9CA3AF]">
                <span className="w-4 h-4 shrink-0 mt-0.5 text-center font-bold">—</span>
                <span>2-Year Post-Landing Support (Plan B only)</span>
              </li>
            </ul>
          </div>

          <div className="mt-8">
            <button
              type="button"
              disabled={isCurrentPlan('starter') || upgradingPlan !== null}
              onClick={() => handleSelectPlan('starter')}
              className={`w-full py-2.5 rounded-lg text-xs font-semibold transition-all shadow-sm ${
                isCurrentPlan('starter')
                  ? 'bg-gray-100 text-[#6B7280] cursor-default'
                  : 'bg-[#1B3A6B] hover:bg-[#152D54] text-white cursor-pointer'
              }`}
            >
              {isCurrentPlan('starter')
                ? 'Active Plan'
                : upgradingPlan === 'starter'
                ? 'Activating...'
                : 'Select Plan A (₹999)'}
            </button>
          </div>
        </div>

        {/* CARD 3: Plan B — Comprehensive (₹1,999) [RECOMMENDED] */}
        <div className={`bg-[#FFFFFF] border-2 rounded-2xl p-6 flex flex-col justify-between transition-all relative ${
          isCurrentPlan('pro')
            ? 'border-[#C9A84C] ring-2 ring-[#C9A84C]/30 shadow-xl'
            : 'border-[#1B3A6B] shadow-lg'
        }`}>
          {/* Top Pill */}
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-[#C9A84C] text-[#0F2744] text-[10px] font-extrabold uppercase tracking-wider shadow">
            Best Value · 2.5 Years Bond
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#C9A84C]">Plan B · Comprehensive</span>
              {isCurrentPlan('pro') && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#DCFCE7] text-[#16A34A] border border-[#BBF7D0]">
                  Active Plan
                </span>
              )}
            </div>

            <h3 className="text-lg font-bold text-[#111827] mt-2">AbroadOS Complete</h3>
            <p className="text-xs text-[#6B7280] mt-1">
              6 Months visa prep + <strong>2 Full Years</strong> post-landing academic tutoring & continuous GPA defense.
            </p>

            <div className="mt-5 pb-5 border-b border-[#E5E7EB]">
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-extrabold text-[#111827]">₹1,999</span>
                <span className="text-xs text-[#6B7280] font-medium">/ 2.5 Years Total</span>
              </div>
              <span className="text-[11px] text-[#16A34A] font-semibold mt-1 block">
                Less than ₹70/month · Covers entire study abroad lifecycle
              </span>
            </div>

            <ul className="mt-5 space-y-3 text-xs text-[#374151]">
              <li className="flex items-start gap-2.5 font-medium text-[#111827]">
                <svg className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span><strong>All Plan A Features Included, plus:</strong></span>
              </li>
              <li className="flex items-start gap-2.5">
                <svg className="w-4 h-4 text-[#C9A84C] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span><strong>2 Years Post-Landing Academic Guidance:</strong> Continuous GPA defense, assignment review, and on-ground help</span>
              </li>
              <li className="flex items-start gap-2.5">
                <svg className="w-4 h-4 text-[#C9A84C] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span><strong>AI SOP & LOR Studio:</strong> Unlimited drafts, sentence rewrites, and embassy return-intent defense</span>
              </li>
              <li className="flex items-start gap-2.5">
                <svg className="w-4 h-4 text-[#C9A84C] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span><strong>AI Mock Visa Interview Simulator:</strong> 300+ questions, voice recognition, and anti-cheat tracking</span>
              </li>
              <li className="flex items-start gap-2.5">
                <svg className="w-4 h-4 text-[#C9A84C] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span><strong>Zero-Bias University & Scholarship Engine:</strong> 100% commission-free recommendations</span>
              </li>
              <li className="flex items-start gap-2.5">
                <svg className="w-4 h-4 text-[#C9A84C] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span><strong>24/7 Human Touch (DigiChat):</strong> Direct chat & calling with expert visa advisors</span>
              </li>
            </ul>
          </div>

          <div className="mt-8">
            <button
              type="button"
              disabled={isCurrentPlan('pro') || upgradingPlan !== null}
              onClick={() => handleSelectPlan('pro')}
              className={`w-full py-2.5 rounded-lg text-xs font-bold transition-all shadow-md ${
                isCurrentPlan('pro')
                  ? 'bg-gray-100 text-[#6B7280] cursor-default'
                  : 'bg-[#C9A84C] hover:bg-[#b08f39] text-[#0F2744] cursor-pointer'
              }`}
            >
              {isCurrentPlan('pro')
                ? 'Active Plan'
                : upgradingPlan === 'pro'
                ? 'Activating...'
                : 'Select Plan B (₹1,999)'}
            </button>
          </div>
        </div>
      </div>

      {/* Feature Comparison Matrix Table */}
      <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl overflow-hidden shadow-sm">
        <div className="p-6 border-b border-[#E5E7EB]">
          <h2 className="text-base font-bold text-[#111827]">Comprehensive Plan Comparison Matrix</h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Compare all features across Free, Plan A (₹999), and Plan B (₹1,999) side-by-side.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#F8F9FB] border-b border-[#E5E7EB] text-[#4B5563]">
                <th className="py-3 px-6 font-semibold w-1/2">Features & Capabilities</th>
                <th className="py-3 px-4 font-semibold text-center w-1/6">Free Forever</th>
                <th className="py-3 px-4 font-semibold text-center w-1/6 text-[#1B3A6B]">Plan A (₹999)</th>
                <th className="py-3 px-4 font-semibold text-center w-1/6 text-[#C9A84C]">Plan B (₹1,999)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {COMPARISON_FEATURES.map((section, sIdx) => (
                <Fragment key={sIdx}>
                  <tr className="bg-gray-50/60 font-bold text-[#111827]">
                    <td colSpan={4} className="py-2.5 px-6 text-[11px] uppercase tracking-wider text-[#1B3A6B]">
                      {section.category}
                    </td>
                  </tr>
                  {section.features.map((feat, fIdx) => (
                    <tr key={fIdx} className="hover:bg-gray-50/40 transition-colors">
                      <td className="py-3 px-6 text-[#111827] font-medium">{feat.name}</td>
                      
                      {/* Free Col */}
                      <td className="py-3 px-4 text-center">
                        {typeof feat.free === 'boolean' ? (
                          feat.free ? (
                            <svg className="w-4 h-4 text-[#16A34A] mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          ) : (
                            <span className="text-gray-300 font-bold">—</span>
                          )
                        ) : (
                          <span className="text-[#6B7280] font-medium">{feat.free}</span>
                        )}
                      </td>

                      {/* Plan A Col */}
                      <td className="py-3 px-4 text-center bg-[#1B3A6B]/2">
                        {typeof feat.planA === 'boolean' ? (
                          feat.planA ? (
                            <svg className="w-4 h-4 text-[#16A34A] mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          ) : (
                            <span className="text-gray-300 font-bold">—</span>
                          )
                        ) : (
                          <span className="text-[#1B3A6B] font-semibold">{feat.planA}</span>
                        )}
                      </td>

                      {/* Plan B Col */}
                      <td className="py-3 px-4 text-center bg-[#C9A84C]/5">
                        {typeof feat.planB === 'boolean' ? (
                          feat.planB ? (
                            <svg className="w-4 h-4 text-[#16A34A] mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          ) : (
                            <span className="text-gray-300 font-bold">—</span>
                          )
                        ) : (
                          <span className="text-[#0F2744] font-bold">{feat.planB}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
