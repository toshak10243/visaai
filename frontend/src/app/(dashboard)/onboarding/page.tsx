'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { api } from '@/lib/axios'
import { useAuthStore } from '@/store/auth.store'

const COUNTRIES = [
  { code: 'Canada', name: 'Canada', visa: 'Post-Secondary Study Permit & GIC ($20,635 CAD)' },
  { code: 'Germany', name: 'Germany', visa: 'National Student Visa (APS & Sperrkonto €11,208)' },
  { code: 'Ireland', name: 'Ireland', visa: 'Irish Student Visa (Stamp 2 & Proof of Funds)' },
]

export default function OnboardingWizardPage() {
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [formData, setFormData] = useState({
    avatarUrl: '',
    targetCountry: 'Canada',
    degreeName: 'Bachelor of Technology',
    major: 'Computer Science & Engineering',
    institutionName: 'Delhi Technological University',
    graduationYear: 2024,
    gpaOrPercentage: 8.4,
    gradingScale: '10_point',
    englishTestType: 'IELTS',
    englishScore: 7.5,
    englishSectionScores: {
      reading: 7.5,
      writing: 7.0,
      listening: 8.0,
      speaking: 7.5,
    },
    testDate: '2024-05-15',
    annualBudgetInr: 3200000,
    sourceOfFunds: 'loan',
    careerGoals: 'Lead enterprise cloud architecture projects in India post-graduation.',
    hasAcademicGap: false,
    academicGapMonths: 0,
    hasPriorRefusal: false,
    priorRefusalDetails: '',
    travelHistoryCount: 0,
  })

  useEffect(() => {
    async function fetchProfile() {
      try {
        const { data } = await api.get('/profiles/me')
        if (data) {
          const sanitized: any = {}
          for (const [k, v] of Object.entries(data)) {
            if (v !== null && v !== undefined) {
              sanitized[k] = v
            }
          }
          setFormData((prev) => ({
            ...prev,
            ...sanitized,
            englishSectionScores: {
              ...prev.englishSectionScores,
              ...(sanitized.englishSectionScores || {}),
            },
          }))
        }
      } catch (e) {
        console.error(e)
      } finally {
        setLoading(false)
      }
    }
    fetchProfile()
  }, [])

  const handleUpdate = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleSectionScoreUpdate = (section: 'reading' | 'writing' | 'listening' | 'speaking', value: number) => {
    setFormData((prev) => ({
      ...prev,
      englishSectionScores: {
        ...prev.englishSectionScores,
        [section]: value,
      },
    }))
  }

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB')
      return
    }

    setUploadingAvatar(true)
    const uploadPayload = new FormData()
    uploadPayload.append('file', file)

    try {
      const { data } = await api.post('/profiles/avatar', uploadPayload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      handleUpdate('avatarUrl', data.avatarUrl)
      if (user) {
        setUser({ ...user, avatarUrl: data.avatarUrl })
      }
      toast.success('Profile photo uploaded successfully!')
    } catch (err: any) {
      const msg = err?.response?.data?.message
      toast.error(Array.isArray(msg) ? msg[0] : (msg || 'Failed to upload photo'))
    } finally {
      setUploadingAvatar(false)
    }
  }

  const saveStepProgress = async (nextStep?: number) => {
    setSaving(true)
    try {
      await api.put('/profiles/me', formData)
      toast.success('Progress saved!')
      if (nextStep) {
        setStep(nextStep)
      } else {
        router.push('/dashboard')
      }
    } catch {
      toast.error('Failed to save profile progress')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-xs text-[#6B7280]">Loading student profile...</div>
  }

  const avatarDisplayUrl = formData.avatarUrl
    ? formData.avatarUrl.startsWith('http')
      ? formData.avatarUrl
      : `http://localhost:4000${formData.avatarUrl}`
    : user?.avatarUrl
    ? `http://localhost:4000${user.avatarUrl}`
    : null

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold text-[#111827]">Student Profile & Onboarding Wizard</h1>
        <p className="text-xs text-[#6B7280]">
          Step {step} of 5: Complete your academic, English, and financial background to auto-generate checklists and refusal risk reports.
        </p>
      </div>

      {/* Step Indicators */}
      <div className="grid grid-cols-5 gap-2">
        {['1. Profile & Country', '2. Academics', '3. English (IELTS)', '4. Financials', '5. Goals & Gaps'].map((name, i) => (
          <button
            key={i}
            onClick={() => setStep(i + 1)}
            className={`py-2 px-3 text-center rounded text-xs font-semibold border transition-all ${
              step === i + 1
                ? 'bg-[#1B3A6B] text-white border-[#1B3A6B]'
                : step > i + 1
                ? 'bg-[#DCFCE7] text-[#16A34A] border-[#BBF7D0]'
                : 'bg-white text-[#6B7280] border-[#E5E7EB]'
            }`}
          >
            {name}
          </button>
        ))}
      </div>

      {/* Step Form Box */}
      <div className="bg-white border border-[#E5E7EB] rounded-md p-6 shadow-sm space-y-5">
        {/* STEP 1: Country & Profile Photo */}
        {step === 1 && (
          <div className="space-y-6">
            {/* Avatar / Photo Upload Widget */}
            <div className="p-4 bg-[#F8F9FB] rounded-lg border border-[#E5E7EB] flex flex-col sm:flex-row items-center gap-5">
              <div className="relative group shrink-0">
                {avatarDisplayUrl ? (
                  <img
                    src={avatarDisplayUrl}
                    alt="Student Photo"
                    className="w-20 h-20 rounded-full object-cover border-2 border-[#1B3A6B] shadow-sm"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-[#1B3A6B]/10 border-2 border-dashed border-[#1B3A6B]/40 flex flex-col items-center justify-center text-[#1B3A6B]">
                    <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    <span className="text-[9px] font-semibold mt-0.5">Photo</span>
                  </div>
                )}
                {uploadingAvatar && (
                  <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center">
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  </div>
                )}
              </div>

              <div className="flex-1 text-center sm:text-left">
                <h4 className="text-xs font-bold text-[#111827]">Student Photo / Passport Size Avatar</h4>
                <p className="text-[11px] text-[#6B7280] mt-0.5">
                  Upload a clear, white-background passport photo (JPG or PNG, max 5MB). Used for visa document generation and profile badge.
                </p>
                <div className="mt-2.5 flex items-center gap-2 justify-center sm:justify-start">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleAvatarUpload}
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    className="px-3 py-1.5 bg-[#1B3A6B] hover:bg-[#152D54] text-white text-xs font-semibold rounded shadow-sm transition-colors cursor-pointer"
                  >
                    {uploadingAvatar ? 'Uploading...' : 'Upload Photo'}
                  </button>
                  {avatarDisplayUrl && (
                    <span className="text-[11px] font-medium text-[#16A34A] flex items-center gap-1">
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Uploaded
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-[#111827]">Select Target Country & Visa Stream</h3>
              <p className="text-xs text-[#6B7280]">
                AbroadOS supports Canada, Germany, and Ireland with custom immigration checklists and financial rules.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                {COUNTRIES.map((c) => (
                  <div
                    key={c.code}
                    onClick={() => handleUpdate('targetCountry', c.code)}
                    className={`p-4 rounded border cursor-pointer transition-all ${
                      formData.targetCountry === c.code
                        ? 'border-[#1B3A6B] bg-[#1B3A6B]/5 ring-1 ring-[#1B3A6B]'
                        : 'border-[#E5E7EB] hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#111827]">{c.name}</p>
                      {formData.targetCountry === c.code && (
                        <span className="w-2 h-2 rounded-full bg-[#1B3A6B]" />
                      )}
                    </div>
                    <p className="text-[11px] text-[#6B7280] mt-1">{c.visa}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Academic Background */}
        {step === 2 && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-[#111827]">Academic Qualifications</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Previous Qualification / Degree</label>
                <input
                  type="text"
                  value={formData.degreeName ?? ''}
                  onChange={(e) => handleUpdate('degreeName', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded outline-none focus:border-[#1B3A6B]"
                  placeholder="e.g. Bachelor of Technology"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Major / Discipline</label>
                <input
                  type="text"
                  value={formData.major ?? ''}
                  onChange={(e) => handleUpdate('major', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded outline-none focus:border-[#1B3A6B]"
                  placeholder="e.g. Computer Science"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Institution / University</label>
                <input
                  type="text"
                  value={formData.institutionName ?? ''}
                  onChange={(e) => handleUpdate('institutionName', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded outline-none focus:border-[#1B3A6B]"
                  placeholder="e.g. University of Delhi"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Graduation Year</label>
                <input
                  type="number"
                  value={formData.graduationYear ?? ''}
                  onChange={(e) => handleUpdate('graduationYear', parseInt(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded outline-none focus:border-[#1B3A6B]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">CGPA or Percentage</label>
                <input
                  type="number"
                  step="0.1"
                  value={formData.gpaOrPercentage ?? ''}
                  onChange={(e) => handleUpdate('gpaOrPercentage', parseFloat(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded outline-none focus:border-[#1B3A6B]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Grading Scale</label>
                <select
                  value={formData.gradingScale ?? '10_point'}
                  onChange={(e) => handleUpdate('gradingScale', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded outline-none focus:border-[#1B3A6B]"
                >
                  <option value="10_point">10 Point CGPA</option>
                  <option value="percentage">Percentage (out of 100)</option>
                  <option value="4_point">4 Point GPA</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: English Proficiency (IELTS Focused) */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#111827]">English Language Proficiency (IELTS & Tests)</h3>
                <p className="text-xs text-[#6B7280]">
                  Required for SDS Canada, German English-taught courses, and Irish HEI admissions.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded bg-[#1B3A6B]/10 text-[#1B3A6B] text-[11px] font-semibold">
                IELTS Module Ready
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Test Type</label>
                <select
                  value={formData.englishTestType ?? 'IELTS'}
                  onChange={(e) => handleUpdate('englishTestType', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded outline-none focus:border-[#1B3A6B]"
                >
                  <option value="IELTS">IELTS Academic</option>
                  <option value="PTE">PTE Academic</option>
                  <option value="TOEFL">TOEFL iBT</option>
                  <option value="Duolingo">Duolingo English Test</option>
                  <option value="Not_Taken">Not Taken Yet / Planning</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Overall Band / Score</label>
                <input
                  type="number"
                  step="0.5"
                  value={formData.englishScore ?? ''}
                  onChange={(e) => handleUpdate('englishScore', parseFloat(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded outline-none focus:border-[#1B3A6B]"
                  placeholder="e.g. 7.5"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Test Date</label>
                <input
                  type="date"
                  value={formData.testDate ?? ''}
                  onChange={(e) => handleUpdate('testDate', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded outline-none focus:border-[#1B3A6B]"
                />
              </div>
            </div>

            {/* Individual IELTS Section Bands */}
            <div className="p-4 bg-[#F8F9FB] rounded-lg border border-[#E5E7EB] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#111827]">Individual Section Scores (Band Breakdown)</span>
                <span className="text-[10px] text-[#C9A84C] font-semibold uppercase tracking-wider">
                  Powers Mock Assessment Engine
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#4B5563] mb-1">Reading</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="9"
                    value={formData.englishSectionScores?.reading ?? 7.0}
                    onChange={(e) => handleSectionScoreUpdate('reading', parseFloat(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs border border-[#D1D5DB] rounded bg-white outline-none focus:border-[#1B3A6B]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B5563] mb-1">Writing</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="9"
                    value={formData.englishSectionScores?.writing ?? 6.5}
                    onChange={(e) => handleSectionScoreUpdate('writing', parseFloat(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs border border-[#D1D5DB] rounded bg-white outline-none focus:border-[#1B3A6B]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B5563] mb-1">Listening</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="9"
                    value={formData.englishSectionScores?.listening ?? 7.5}
                    onChange={(e) => handleSectionScoreUpdate('listening', parseFloat(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs border border-[#D1D5DB] rounded bg-white outline-none focus:border-[#1B3A6B]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B5563] mb-1">Speaking</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="9"
                    value={formData.englishSectionScores?.speaking ?? 7.0}
                    onChange={(e) => handleSectionScoreUpdate('speaking', parseFloat(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs border border-[#D1D5DB] rounded bg-white outline-none focus:border-[#1B3A6B]"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Financial Plan */}
        {step === 4 && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-[#111827]">Financial Planning & Proof of Funds</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Annual Budget (INR)</label>
                <input
                  type="number"
                  step="50000"
                  value={formData.annualBudgetInr ?? ''}
                  onChange={(e) => handleUpdate('annualBudgetInr', parseFloat(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded outline-none focus:border-[#1B3A6B]"
                />
                <span className="text-[10px] text-[#6B7280] mt-0.5 block">
                  ≈ ₹{(formData.annualBudgetInr / 100000).toFixed(1)} Lakhs INR / year
                </span>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Primary Source of Funds</label>
                <select
                  value={formData.sourceOfFunds ?? 'loan'}
                  onChange={(e) => handleUpdate('sourceOfFunds', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded outline-none focus:border-[#1B3A6B]"
                >
                  <option value="parents">Parents / Family Savings</option>
                  <option value="loan">Education Loan (Secured/Unsecured)</option>
                  <option value="self_funded">Self-Funded (Personal Savings)</option>
                  <option value="scholarship">University Scholarship / Grant</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* STEP 5: Goals & History */}
        {step === 5 && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-[#111827]">Post-Study Career Goals & Travel History</h3>
            <div>
              <label className="block text-xs font-medium text-[#111827] mb-1">Post-Graduation Intent (SOP Core)</label>
              <textarea
                rows={3}
                value={formData.careerGoals ?? ''}
                onChange={(e) => handleUpdate('careerGoals', e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded outline-none focus:border-[#1B3A6B]"
                placeholder="Briefly state your intention to return to home country or long-term career vision..."
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="academicGap"
                  checked={formData.hasAcademicGap ?? false}
                  onChange={(e) => handleUpdate('hasAcademicGap', e.target.checked)}
                  className="rounded text-[#1B3A6B] focus:ring-[#1B3A6B]"
                />
                <label htmlFor="academicGap" className="text-xs text-[#111827] cursor-pointer">
                  I have an academic or employment gap
                </label>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="priorRefusal"
                  checked={formData.hasPriorRefusal ?? false}
                  onChange={(e) => handleUpdate('hasPriorRefusal', e.target.checked)}
                  className="rounded text-[#1B3A6B] focus:ring-[#1B3A6B]"
                />
                <label htmlFor="priorRefusal" className="text-xs text-[#111827] cursor-pointer">
                  I have a prior visa refusal for any country
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Wizard Controls */}
        <div className="flex items-center justify-between pt-4 border-t border-[#E5E7EB]">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="px-4 py-2 border border-[#E5E7EB] rounded text-xs font-semibold text-[#111827] hover:bg-[#F8F9FB] disabled:opacity-40 cursor-pointer"
          >
            Previous
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => saveStepProgress()}
              className="px-4 py-2 border border-[#E5E7EB] rounded text-xs font-semibold text-[#111827] hover:bg-[#F8F9FB] cursor-pointer"
            >
              Save & Exit to Dashboard
            </button>
            {step < 5 ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => saveStepProgress(step + 1)}
                className="px-4 py-2 bg-[#1B3A6B] hover:bg-[#152D54] text-white rounded text-xs font-semibold shadow-sm cursor-pointer"
              >
                Next Step
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => saveStepProgress()}
                className="px-4 py-2 bg-[#16A34A] hover:bg-[#15803D] text-white rounded text-xs font-semibold shadow-sm cursor-pointer"
              >
                Complete Profile (100%)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
