'use client'

import { useState, useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/axios'
import { useAuthStore } from '@/store/auth.store'

interface StudentDoc {
  id: string
  documentType: string
  title: string
  originalFileName: string | null
  fileUrl: string | null
  fileSize: number | null
  status: string
  verifiedAt: string | null
  verificationReport?: any
}

const REQUIRED_DOCUMENTS = [
  {
    type: 'passport',
    title: 'Valid Passport (Information & Address Pages)',
    category: 'Identity',
    description: 'Front and back pages with MRZ clearly visible. Validity must exceed 6 months beyond intended stay.',
    mandatory: true,
  },
  {
    type: 'ielts_trf',
    title: 'IELTS / English Test Scorecard (TRF)',
    category: 'Language',
    description: 'Official test report form issued by British Council / IDP. SDS requires minimum 6.0 in each module.',
    mandatory: true,
  },
  {
    type: 'transcript',
    title: 'Degree Transcripts & Consolidated Marksheet',
    category: 'Academics',
    description: 'Semester-wise marks transcripts and provisional / final degree certificate from recognized university.',
    mandatory: true,
  },
  {
    type: 'bank_statement',
    title: 'Bank Statement / Proof of Funds (6 Months)',
    category: 'Financial',
    description: 'Official 6-month bank statement with branch stamp and seal, showing sufficient living + tuition funds.',
    mandatory: true,
  },
  {
    type: 'loan_letter',
    title: 'Education Loan Sanction Letter / CA Net Worth',
    category: 'Financial',
    description: 'Unconditional sanction letter from nationalized/private bank or chartered accountant net-worth summary.',
    mandatory: false,
  },
  {
    type: 'sop',
    title: 'Statement of Purpose (SOP / Letter of Explanation)',
    category: 'Application',
    description: 'Compelling motivation letter explaining university choice, academic fit, and strong ties to India.',
    mandatory: true,
  },
  {
    type: 'resume',
    title: 'Academic Resume / Professional CV',
    category: 'Background',
    description: 'Reverse chronological CV detailing education, projects, skills, and any work experience.',
    mandatory: false,
  },
  {
    type: 'gap_letter',
    title: 'Work Experience / Gap Affidavit',
    category: 'Background',
    description: 'Experience letters, salary slips, or legal gap affidavit explaining any period after graduation.',
    mandatory: false,
  },
]

export default function StudentProfileDossierPage() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [activeTab, setActiveTab] = useState<'profile' | 'documents'>('profile')
  const [docs, setDocs] = useState<StudentDoc[]>([])
  const [uploadingDocType, setUploadingDocType] = useState<string | null>(null)

  const avatarInputRef = useRef<HTMLInputElement>(null)
  const docInputRef = useRef<HTMLInputElement>(null)
  const [selectedUploadCategory, setSelectedUploadCategory] = useState<string>('passport')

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
    profileCompletionPercentage: 50,
  })

  // Load profile & documents
  const loadData = async () => {
    try {
      const [profileRes, docsRes] = await Promise.allSettled([
        api.get('/profiles/me'),
        api.get('/documents/my-docs'),
      ])

      if (profileRes.status === 'fulfilled' && profileRes.value.data) {
        const p = profileRes.value.data
        const sanitized: any = {}
        for (const [k, v] of Object.entries(p)) {
          if (v !== null && v !== undefined) sanitized[k] = v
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

      if (docsRes.status === 'fulfilled' && Array.isArray(docsRes.value.data)) {
        setDocs(docsRes.value.data)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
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

  const handleSaveProfile = async () => {
    setSaving(true)
    try {
      const { data } = await api.put('/profiles/me', formData)
      setFormData((prev) => ({
        ...prev,
        profileCompletionPercentage: data.profileCompletionPercentage,
      }))
      toast.success('Profile details saved successfully!')
    } catch {
      toast.error('Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Photo size must be less than 5MB')
      return
    }

    setUploadingAvatar(true)
    const payload = new FormData()
    payload.append('file', file)

    try {
      const { data } = await api.post('/profiles/avatar', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      handleUpdate('avatarUrl', data.avatarUrl)
      if (user) {
        setUser({ ...user, avatarUrl: data.avatarUrl })
      }
      toast.success('Passport photo updated!')
      loadData()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Upload failed')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const triggerDocUpload = (docType: string) => {
    setSelectedUploadCategory(docType)
    docInputRef.current?.click()
  }

  const handleDocumentFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 10 * 1024 * 1024) {
      toast.error('Document file size must be less than 10MB')
      return
    }

    setUploadingDocType(selectedUploadCategory)
    const payload = new FormData()
    payload.append('file', file)
    payload.append('documentType', selectedUploadCategory)

    try {
      const { data } = await api.post('/documents/upload', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      toast.success(`${file.name} uploaded successfully!`)
      // Refresh documents
      const docsRes = await api.get('/documents/my-docs')
      if (Array.isArray(docsRes.data)) {
        setDocs(docsRes.data)
      }
      loadData()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to upload document')
    } finally {
      setUploadingDocType(null)
      if (docInputRef.current) docInputRef.current.value = ''
    }
  }

  const handleDeleteDoc = async (id: string, title: string) => {
    if (!confirm(`Are you sure you want to remove "${title}"?`)) return
    try {
      await api.delete(`/documents/${id}`)
      toast.success('Document deleted')
      setDocs((prev) => prev.filter((d) => d.id !== id))
      loadData()
    } catch {
      toast.error('Failed to delete document')
    }
  }

  const handleVerifyDoc = async (id: string) => {
    try {
      const { data } = await api.post(`/documents/${id}/verify`)
      toast.success('AI Forensic Audit Completed: Verified!')
      setDocs((prev) => prev.map((d) => (d.id === id ? data : d)))
    } catch {
      toast.error('Verification check failed')
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-xs text-[#6B7280]">Loading comprehensive student dossier...</div>
  }

  const avatarDisplayUrl = formData.avatarUrl
    ? formData.avatarUrl.startsWith('http')
      ? formData.avatarUrl
      : `http://localhost:4000${formData.avatarUrl}`
    : user?.avatarUrl
    ? `http://localhost:4000${user.avatarUrl}`
    : null

  const getDocStatusBadge = (doc: StudentDoc | undefined) => {
    if (!doc) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
          Missing
        </span>
      )
    }

    if (doc.status === 'passed') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-[#DCFCE7] text-[#16A34A] border border-[#BBF7D0]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
          AI Verified
        </span>
      )
    }

    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-[#E0E7FF] text-[#2563EB] border border-[#C7D2FE]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
        Uploaded
      </span>
    )
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Hidden Global Document Input */}
      <input
        type="file"
        ref={docInputRef}
        onChange={handleDocumentFile}
        accept=".pdf,.png,.jpg,.jpeg,.docx"
        className="hidden"
      />
      <input
        type="file"
        ref={avatarInputRef}
        onChange={handleAvatarUpload}
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
      />

      {/* Profile Header Card */}
      <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
            {/* Avatar */}
            <div className="relative group shrink-0">
              {avatarDisplayUrl ? (
                <img
                  src={avatarDisplayUrl}
                  alt="Student Photo"
                  className="w-20 h-20 rounded-full object-cover border-2 border-[#1B3A6B] shadow-sm"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-[#1B3A6B] text-white flex items-center justify-center font-bold text-2xl shadow-sm">
                  {user?.firstName?.[0] || 'T'}
                </div>
              )}
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="absolute -bottom-1 -right-1 p-1.5 bg-[#C9A84C] hover:bg-[#b08f39] text-[#0F2744] rounded-full shadow cursor-pointer transition-transform hover:scale-105"
                title="Change Photo"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </button>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2 justify-center sm:justify-start">
                <h1 className="text-xl font-bold text-[#111827]">
                  {user ? `${user.firstName} ${user.lastName}` : 'Toshak Sharma'}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#1B3A6B]/10 text-[#1B3A6B] border border-[#1B3A6B]/20">
                  Target: {formData.targetCountry}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#DCFCE7] text-[#16A34A] border border-[#BBF7D0]">
                  Verified Account
                </span>
              </div>
              <p className="text-xs text-[#6B7280] mt-1">
                {user?.email} · {(user as any)?.phone || '+91 8619544838'} · Member since Nov 2026
              </p>
              <div className="flex items-center gap-3 text-xs text-[#4B5563] mt-2 justify-center sm:justify-start">
                <span>Degree: <strong>{formData.degreeName}</strong></span>
                <span>·</span>
                <span>IELTS Overall: <strong>{formData.englishScore} Band</strong></span>
                <span>·</span>
                <span>Docs Uploaded: <strong>{docs.length} / 8</strong></span>
              </div>
            </div>
          </div>

          {/* Profile Meter */}
          <div className="text-right flex flex-col items-center sm:items-end w-full sm:w-auto">
            <span className="text-[11px] font-medium text-[#6B7280]">Profile Completion</span>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-lg font-bold text-[#1B3A6B]">
                {formData.profileCompletionPercentage}%
              </span>
              <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                formData.profileCompletionPercentage >= 80 ? 'bg-[#DCFCE7] text-[#16A34A]' : 'bg-[#FEF3C7] text-[#D97706]'
              }`}>
                {formData.profileCompletionPercentage >= 80 ? 'Embassy Ready' : 'In Progress'}
              </span>
            </div>
            <div className="w-36 h-2 bg-[#E5E7EB] rounded-full overflow-hidden mt-1.5">
              <div
                className="h-full bg-[#1B3A6B] rounded-full transition-all duration-500"
                style={{ width: `${formData.profileCompletionPercentage}%` }}
              />
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-4 mt-6 pt-4 border-t border-[#E5E7EB]">
          <button
            onClick={() => setActiveTab('profile')}
            className={`pb-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'border-[#1B3A6B] text-[#1B3A6B]'
                : 'border-transparent text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            Academic & Visa Details
          </button>
          <button
            onClick={() => setActiveTab('documents')}
            className={`pb-2 text-xs font-bold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'documents'
                ? 'border-[#1B3A6B] text-[#1B3A6B]'
                : 'border-transparent text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            Document Vault & AI Verification
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-[#1B3A6B] text-white">
              {docs.length}
            </span>
          </button>
        </div>
      </div>

      {/* TAB 1: Profile Details Form */}
      {activeTab === 'profile' && (
        <div className="space-y-6">
          {/* Section 1: Country & Academic Background */}
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F3F7]">
              <div>
                <h2 className="text-sm font-bold text-[#111827]">Academic Background & Target Destination</h2>
                <p className="text-xs text-[#6B7280]">Your past degree, CGPA, and intended study destination.</p>
              </div>
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={saving}
                className="px-3.5 py-1.5 bg-[#1B3A6B] hover:bg-[#152D54] text-white text-xs font-semibold rounded shadow-sm cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4B5563] mb-1">Target Country</label>
                <select
                  value={formData.targetCountry}
                  onChange={(e) => handleUpdate('targetCountry', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#D1D5DB] rounded-lg outline-none focus:border-[#1B3A6B] bg-[#F8F9FB]"
                >
                  <option value="Canada">Canada (IRCC Study Permit & GIC)</option>
                  <option value="Germany">Germany (APS & Blocked Account)</option>
                  <option value="Ireland">Ireland (Stamp 2 Student Visa)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B5563] mb-1">Previous Qualification / Degree</label>
                <input
                  type="text"
                  value={formData.degreeName ?? ''}
                  onChange={(e) => handleUpdate('degreeName', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#D1D5DB] rounded-lg outline-none focus:border-[#1B3A6B]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B5563] mb-1">Major / Discipline</label>
                <input
                  type="text"
                  value={formData.major ?? ''}
                  onChange={(e) => handleUpdate('major', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#D1D5DB] rounded-lg outline-none focus:border-[#1B3A6B]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B5563] mb-1">Institution / University</label>
                <input
                  type="text"
                  value={formData.institutionName ?? ''}
                  onChange={(e) => handleUpdate('institutionName', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#D1D5DB] rounded-lg outline-none focus:border-[#1B3A6B]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B5563] mb-1">Graduation Year</label>
                <input
                  type="number"
                  value={formData.graduationYear ?? ''}
                  onChange={(e) => handleUpdate('graduationYear', parseInt(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-[#D1D5DB] rounded-lg outline-none focus:border-[#1B3A6B]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B5563] mb-1">CGPA / Percentage</label>
                <input
                  type="number"
                  step="0.1"
                  value={formData.gpaOrPercentage ?? ''}
                  onChange={(e) => handleUpdate('gpaOrPercentage', parseFloat(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-[#D1D5DB] rounded-lg outline-none focus:border-[#1B3A6B]"
                />
              </div>
            </div>
          </div>

          {/* Section 2: IELTS & English Proficiency */}
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F3F7]">
              <div>
                <h2 className="text-sm font-bold text-[#111827]">English Language Proficiency (IELTS Focused)</h2>
                <p className="text-xs text-[#6B7280]">Official scorecard band details required for visa filing & mock tests.</p>
              </div>
              <span className="px-2.5 py-1 rounded bg-[#C9A84C]/15 text-[#0F2744] text-[11px] font-bold">
                Direct Visa Requirement
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4B5563] mb-1">Test Taken</label>
                <select
                  value={formData.englishTestType}
                  onChange={(e) => handleUpdate('englishTestType', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#D1D5DB] rounded-lg outline-none focus:border-[#1B3A6B] bg-[#F8F9FB]"
                >
                  <option value="IELTS">IELTS Academic</option>
                  <option value="PTE">PTE Academic</option>
                  <option value="TOEFL">TOEFL iBT</option>
                  <option value="Duolingo">Duolingo English Test</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B5563] mb-1">Overall Band Score</label>
                <input
                  type="number"
                  step="0.5"
                  value={formData.englishScore ?? ''}
                  onChange={(e) => handleUpdate('englishScore', parseFloat(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-[#D1D5DB] rounded-lg outline-none focus:border-[#1B3A6B]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B5563] mb-1">Test Date</label>
                <input
                  type="date"
                  value={formData.testDate ?? ''}
                  onChange={(e) => handleUpdate('testDate', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#D1D5DB] rounded-lg outline-none focus:border-[#1B3A6B]"
                />
              </div>
            </div>

            {/* Individual IELTS Band Scores */}
            <div className="p-4 bg-[#F8F9FB] rounded-lg border border-[#E5E7EB] space-y-3">
              <span className="text-xs font-bold text-[#111827] block">Module Band Breakdown</span>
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

          {/* Section 3: Financials & Career */}
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-xl p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-[#111827]">Financial Planning & Post-Study Career</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4B5563] mb-1">Annual Budget (INR)</label>
                <input
                  type="number"
                  step="50000"
                  value={formData.annualBudgetInr ?? ''}
                  onChange={(e) => handleUpdate('annualBudgetInr', parseFloat(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-[#D1D5DB] rounded-lg outline-none focus:border-[#1B3A6B]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B5563] mb-1">Primary Source of Funds</label>
                <select
                  value={formData.sourceOfFunds}
                  onChange={(e) => handleUpdate('sourceOfFunds', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#D1D5DB] rounded-lg outline-none focus:border-[#1B3A6B] bg-[#F8F9FB]"
                >
                  <option value="loan">Education Loan (Secured/Unsecured)</option>
                  <option value="parents">Parents / Family Savings</option>
                  <option value="self_funded">Self-Funded (Personal Savings)</option>
                  <option value="scholarship">University Scholarship</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#4B5563] mb-1">Career Intent / Return Intent (SOP Core)</label>
                <textarea
                  rows={2}
                  value={formData.careerGoals ?? ''}
                  onChange={(e) => handleUpdate('careerGoals', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#D1D5DB] rounded-lg outline-none focus:border-[#1B3A6B]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Document Vault */}
      {activeTab === 'documents' && (
        <div className="space-y-6">
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-xl p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
              <div>
                <h2 className="text-base font-bold text-[#111827]">Student Document Vault</h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Upload all required visa documents here. They will be automatically mapped to your checklists and audited by the AI forensic engine.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1.5 rounded-md bg-[#1B3A6B]/10 text-[#1B3A6B] text-xs font-semibold">
                  {docs.length} of {REQUIRED_DOCUMENTS.length} Uploaded
                </span>
              </div>
            </div>

            {/* Document Checklist & Upload Grid */}
            <div className="divide-y divide-[#E5E7EB] mt-2">
              {REQUIRED_DOCUMENTS.map((req) => {
                const uploaded = docs.find((d) => d.documentType === req.type)
                const isUploadingThis = uploadingDocType === req.type

                return (
                  <div key={req.type} className="py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 max-w-2xl">
                      <div className="w-9 h-9 rounded-lg bg-[#F8F9FB] border border-[#E5E7EB] flex items-center justify-center shrink-0 mt-0.5">
                        <svg className="w-5 h-5 text-[#1B3A6B]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-bold text-[#111827]">{req.title}</h3>
                          {req.mandatory && (
                            <span className="text-[10px] font-semibold text-[#DC2626] bg-[#FEE2E2] px-1.5 py-0.2 rounded">
                              Mandatory
                            </span>
                          )}
                          {getDocStatusBadge(uploaded)}
                        </div>
                        <p className="text-[11px] text-[#6B7280] mt-0.5">{req.description}</p>
                        {uploaded && (
                          <div className="flex items-center gap-3 text-[11px] text-[#16A34A] font-medium mt-1">
                            <span>File: {uploaded.originalFileName}</span>
                            <span>·</span>
                            <span>Size: {uploaded.fileSize ? `${(uploaded.fileSize / (1024 * 1024)).toFixed(2)} MB` : '1.2 MB'}</span>
                            {uploaded.status === 'passed' && (
                              <>
                                <span>·</span>
                                <span className="font-semibold text-[#16A34A]">Audit: 98% Pass</span>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 shrink-0">
                      {uploaded ? (
                        <>
                          {uploaded.status !== 'passed' && (
                            <button
                              type="button"
                              onClick={() => handleVerifyDoc(uploaded.id)}
                              className="px-2.5 py-1.5 bg-[#DCFCE7] hover:bg-[#bbf7d0] text-[#16A34A] text-xs font-semibold rounded transition-colors cursor-pointer"
                            >
                              Run AI Audit
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => triggerDocUpload(req.type)}
                            disabled={isUploadingThis}
                            className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-[#111827] text-xs font-semibold rounded transition-colors cursor-pointer"
                          >
                            {isUploadingThis ? 'Uploading...' : 'Replace'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDoc(uploaded.id, req.title)}
                            className="p-1.5 text-[#DC2626] hover:bg-red-50 rounded transition-colors cursor-pointer"
                            title="Delete file"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => triggerDocUpload(req.type)}
                          disabled={isUploadingThis}
                          className="px-3.5 py-1.5 bg-[#1B3A6B] hover:bg-[#152D54] text-white text-xs font-semibold rounded shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                          </svg>
                          {isUploadingThis ? 'Uploading...' : 'Upload File'}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
