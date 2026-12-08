'use client'

import { useState } from 'react'
import { toast } from 'sonner'

interface UploadedDoc {
  id: string
  title: string
  type: string
  fileSize: string
  uploadDate: string
  status: 'verified' | 'analyzing' | 'warning' | 'needs_reupload'
  confidence: number
  findings: string[]
}

const initialDocs: UploadedDoc[] = [
  {
    id: 'doc-1',
    title: 'Valid Passport (Front & Back Pages)',
    type: 'Identity',
    fileSize: '2.4 MB PDF',
    uploadDate: 'Today at 2:15 PM',
    status: 'verified',
    confidence: 98,
    findings: [
      'Machine Readable Zone (MRZ) parsed successfully',
      'Validity exceeds 6 months requirement for study permit',
      'Zero glare or edge truncation detected',
    ],
  },
  {
    id: 'doc-2',
    title: 'IELTS Official Test Report Form (TRF)',
    type: 'Language',
    fileSize: '1.1 MB PDF',
    uploadDate: 'Today at 2:20 PM',
    status: 'verified',
    confidence: 96,
    findings: [
      'TRF Number format matches British Council/IDP registry pattern',
      'All 4 bands meet direct university entry criteria (no band under 6.0)',
      'Candidate name matches passport identity exact string',
    ],
  },
  {
    id: 'doc-3',
    title: 'Bank Statement & Funds Proof (6 Months)',
    type: 'Financial',
    fileSize: '4.8 MB PDF',
    uploadDate: 'Yesterday',
    status: 'warning',
    confidence: 84,
    findings: [
      'Closing balance satisfies minimum 1-year living cost + tuition fee',
      'Notice: Large single deposit detected 14 days ago. Add source of funds explanation letter to avoid visa officer scrutiny.',
      'Bank branch stamp and signature verified on final page',
    ],
  },
]

export default function DocumentsPage() {
  const [docs, setDocs] = useState<UploadedDoc[]>(initialDocs)
  const [uploading, setUploading] = useState(false)
  const [selectedType, setSelectedType] = useState('Academic Transcript')

  const handleSimulatedUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    const newDocId = 'doc-' + Date.now()

    // Add in analyzing state
    const newDoc: UploadedDoc = {
      id: newDocId,
      title: `${selectedType} - ${file.name}`,
      type: selectedType,
      fileSize: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
      uploadDate: 'Just now',
      status: 'analyzing',
      confidence: 0,
      findings: ['Running AI optical character recognition (OCR)...', 'Validating forensic security features...'],
    }

    setDocs((prev) => [newDoc, ...prev])

    setTimeout(() => {
      setDocs((prev) =>
        prev.map((d) =>
          d.id === newDocId
            ? {
                ...d,
                status: 'verified',
                confidence: 97,
                findings: [
                  'Document structure authentic and unaltered',
                  'Student name & academic issuer verified',
                  'Ready for visa application package submission',
                ],
              }
            : d,
        ),
      )
      setUploading(false)
      toast.success('Document uploaded and AI audit completed successfully!')
    }, 2000)
  }

  const getStatusBadge = (status: UploadedDoc['status']) => {
    switch (status) {
      case 'verified':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#DCFCE7] text-[#16A34A] border border-[#BBF7D0]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
            AI Verified
          </span>
        )
      case 'analyzing':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#E0E7FF] text-[#2563EB] border border-[#C7D2FE] animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
            Auditing...
          </span>
        )
      case 'warning':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FEF3C7] text-[#D97706] border border-[#FDE68A]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
            Advisory Flag
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
            Needs Re-upload
          </span>
        )
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-xl font-bold text-[#111827] tracking-tight">AI Document Verification & Forensic Audit</h1>
          <p className="text-xs text-[#6B7280] mt-1">
            Pre-screen visa documents against Canadian (IRCC), German (APS/VFS), and Irish (DFA) embassy guidelines to eliminate refusal risks.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 rounded-md bg-[#1B3A6B]/10 text-[#1B3A6B] text-xs font-semibold border border-[#1B3A6B]/20">
            Audit Accuracy: 99.2%
          </span>
        </div>
      </div>

      {/* Upload Box */}
      <div className="bg-[#FFFFFF] rounded-xl border border-[#E5E7EB] p-6 shadow-sm">
        <h2 className="text-sm font-bold text-[#111827] mb-3">Upload Document for Instant AI Audit</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-xs font-medium text-[#4B5563] mb-1">Document Category</label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-full px-3 py-2 border border-[#D1D5DB] rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-[#1B3A6B] bg-[#F8F9FB]"
            >
              <option value="Academic Transcript">Academic Transcript / Degree</option>
              <option value="Passport Identity">Passport (Front & Back)</option>
              <option value="IELTS / English Scorecard">IELTS / English Proficiency Scorecard</option>
              <option value="Bank Statement & Financial Proof">Bank Statement & Financial Proof</option>
              <option value="SOP & Motivation Letter">Statement of Purpose (SOP)</option>
              <option value="Police Clearance Certificate">Police Clearance Certificate (PCC)</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#4B5563] mb-1">Select File (PDF, PNG, JPG up to 10MB)</label>
            <label className="flex items-center justify-center border-2 border-dashed border-[#D1D5DB] hover:border-[#1B3A6B] rounded-lg p-3 cursor-pointer transition-colors bg-[#F8F9FB] group">
              <input
                type="file"
                className="hidden"
                accept=".pdf,.png,.jpg,.jpeg"
                disabled={uploading}
                onChange={handleSimulatedUpload}
              />
              <div className="flex items-center gap-3 text-xs text-[#4B5563] group-hover:text-[#1B3A6B]">
                <svg className="w-5 h-5 text-[#C9A84C]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <span className="font-medium">
                  {uploading ? 'Auditing document with AbroadOS AI Engine...' : 'Click to select document or drop file here'}
                </span>
              </div>
            </label>
          </div>
        </div>
      </div>

      {/* Uploaded Documents List */}
      <div className="bg-[#FFFFFF] rounded-xl border border-[#E5E7EB] overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#111827]">Audited Documents & Forensic Reports</h2>
          <span className="text-xs text-[#6B7280] font-medium">{docs.length} Documents Scanned</span>
        </div>

        <div className="divide-y divide-[#E5E7EB]">
          {docs.map((doc) => (
            <div key={doc.id} className="p-6 hover:bg-[#F8F9FB]/50 transition-colors">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#1B3A6B]/10 text-[#1B3A6B] flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5 text-[#1B3A6B]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#111827]">{doc.title}</h3>
                    <div className="flex items-center gap-3 text-xs text-[#6B7280] mt-1">
                      <span>{doc.type}</span>
                      <span>·</span>
                      <span>{doc.fileSize}</span>
                      <span>·</span>
                      <span>Uploaded {doc.uploadDate}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  {doc.confidence > 0 && (
                    <div className="text-right">
                      <div className="text-xs text-[#6B7280]">AI Confidence</div>
                      <div className="text-sm font-bold text-[#1B3A6B]">{doc.confidence}%</div>
                    </div>
                  )}
                  {getStatusBadge(doc.status)}
                </div>
              </div>

              {/* Findings */}
              {doc.findings.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[#F1F3F7]">
                  <div className="text-[11px] font-semibold text-[#4B5563] uppercase tracking-wider mb-2">
                    AI Forensic Audit Insights:
                  </div>
                  <ul className="space-y-1.5">
                    {doc.findings.map((finding, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-[#374151]">
                        <svg className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        <span>{finding}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
