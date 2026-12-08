'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { api } from '@/lib/axios'

interface DocumentItem {
  id: string
  documentType: string
  title: string
  category: string
  whyRequired: string
  formatRequirements: string
  whereToObtain: string
  typicalProcessingTime: string
  countryNotes: string
  isMandatory: boolean
  status: 'not_started' | 'in_progress' | 'collected' | 'uploaded' | 'verifying' | 'passed' | 'warning' | 'failed'
}

export default function DocumentChecklistPage() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [selectedFilter, setSelectedFilter] = useState('All')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  async function fetchChecklist() {
    try {
      const res = await api.get('/checklist')
      setData(res.data)
    } catch {
      toast.error('Failed to load document checklist')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchChecklist()
  }, [])

  const handleStatusChange = async (docId: string, newStatus: string) => {
    try {
      await api.patch(`/checklist/${docId}/status`, { status: newStatus })
      toast.success('Document status updated')
      fetchChecklist()
    } catch {
      toast.error('Failed to update status')
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-xs text-[#6B7280]">Generating personalized visa checklist...</div>
  }

  const items: DocumentItem[] = data?.checklist || []
  const filtered = selectedFilter === 'All'
    ? items
    : items.filter((item) => item.category === selectedFilter)

  const statusColors: Record<string, { bg: string; text: string; label: string }> = {
    not_started: { bg: '#F1F3F7', text: '#6B7280', label: 'Not Started' },
    in_progress: { bg: '#FEF3C7', text: '#D97706', label: 'In Progress' },
    collected: { bg: '#DCFCE7', text: '#16A34A', label: 'Collected' },
    uploaded: { bg: '#E0E7FF', text: '#2563EB', label: 'Uploaded' },
    passed: { bg: '#DCFCE7', text: '#16A34A', label: 'Reviewed' },
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-[#E5E7EB] rounded-md p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C9A84C]">
            Official Visa Requirement Checklist
          </span>
          <h1 className="text-xl font-bold text-[#111827] mt-1">
            {data?.targetCountry} {data?.visaType}
          </h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Auto-generated based on your funding method and academic background. Total {data?.totalDocuments} documents required.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <span className="text-[11px] block font-medium text-[#6B7280]">Readiness Progress</span>
            <span className="text-sm font-bold text-[#1B3A6B]">
              {data?.readinessPercentage}% ({data?.collectedCount}/{data?.totalDocuments} Ready)
            </span>
          </div>
          <button
            onClick={() => window.print()}
            className="px-3.5 py-2 text-xs font-semibold rounded border border-[#E5E7EB] bg-white text-[#111827] hover:bg-gray-50 flex items-center gap-2 shadow-sm"
          >
            <span>ðŸ–¨ï¸</span> Export PDF
          </button>
        </div>
      </div>

      <Link href="/documents" className="inline-block border rounded p-3">Upload documents & review OCR extraction</Link>{/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2 overflow-x-auto">
        {['All', 'Identity', 'Visa Official', 'Financial', 'Academic', 'Health & Legal'].map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedFilter(cat)}
            className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
              selectedFilter === cat
                ? 'bg-[#1B3A6B] text-white'
                : 'text-[#6B7280] hover:text-[#111827] hover:bg-gray-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Checklist List */}
      <div className="space-y-3">
        {filtered.map((item) => {
          const isExpanded = expandedId === item.id
          const currentStatus = statusColors[item.status] || statusColors.not_started

          return (
            <div key={item.id} className="bg-white border border-[#E5E7EB] rounded-md shadow-sm overflow-hidden">
              {/* Main Item Row */}
              <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div
                  className="flex-1 cursor-pointer"
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#111827]">{item.title}</span>
                    {item.isMandatory && (
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-red-50 text-[#DC2626] border border-red-200">
                        Mandatory
                      </span>
                    )}
                    <span className="text-[10px] px-2 py-0.5 rounded bg-gray-100 text-[#6B7280]">
                      {item.category}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B7280] mt-1 line-clamp-1">{item.whyRequired}</p>
                </div>

                {/* Status Selector */}
                <div className="flex items-center gap-3 flex-shrink-0">
                  <select
                    value={item.status}
                    onChange={(e) => handleStatusChange(item.id, e.target.value)}
                    className="text-xs px-2.5 py-1.5 border border-[#E5E7EB] rounded font-semibold outline-none"
                    style={{ backgroundColor: currentStatus.bg, color: currentStatus.text }}
                  >
                    <option value="not_started">âšª Not Started</option>
                    <option value="in_progress">ðŸŸ¡ In Progress</option>
                    <option value="collected">ðŸŸ¢ Collected</option>
                    <option value="uploaded">ðŸ”µ Uploaded</option>
                  </select>

                  <button
                    onClick={() => setExpandedId(isExpanded ? null : item.id)}
                    className="p-1.5 text-gray-400 hover:text-gray-700"
                  >
                    {isExpanded ? 'â–²' : 'â–¼'}
                  </button>
                </div>
              </div>

              {/* Expanded Detail Accordion */}
              {isExpanded && (
                <div className="p-4 bg-[#F8F9FB] border-t border-[#E5E7EB] text-xs space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="font-semibold text-[#111827]">Format Requirements:</p>
                      <p className="text-[#6B7280] mt-0.5">{item.formatRequirements}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-[#111827]">Where to Obtain & Processing Time:</p>
                      <p className="text-[#6B7280] mt-0.5">{item.whereToObtain} â€¢ ({item.typicalProcessingTime})</p>
                    </div>
                  </div>
                  <div className="p-3 bg-white border border-[#E5E7EB] rounded">
                    <p className="font-semibold text-[#1B3A6B]">Official Country Notes:</p>
                    <p className="text-[#6B7280] mt-0.5">{item.countryNotes}</p>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
