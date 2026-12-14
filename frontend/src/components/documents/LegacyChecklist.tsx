'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { api } from '@/lib/axios';

interface DocumentItem {
  id: string;
  documentType: string;
  title: string;
  category: string;
  whyRequired: string;
  formatRequirements: string;
  whereToObtain: string;
  typicalProcessingTime: string;
  countryNotes: string;
  isMandatory: boolean;
  originalFileName?: string | null;
  status:
    | 'not_started'
    | 'in_progress'
    | 'collected'
    | 'uploaded'
    | 'verifying'
    | 'passed'
    | 'warning'
    | 'failed';
}

interface ChecklistData {
  targetCountry: string;
  visaType: string;
  totalDocuments: number;
  readinessPercentage: number;
  collectedCount: number;
  checklist: DocumentItem[];
  countryGuidance?: { version: string; checkedOn: string; freshness: string };
}

export default function DocumentChecklistPage() {
  const [data, setData] = useState<ChecklistData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const fetchChecklist = useCallback(
    () =>
      api
        .get<ChecklistData>('/checklist')
        .then((res) => {
          setData(res.data);
          setError('');
        })
        .catch(() =>
          setError('Could not load your document checklist. Please retry.'),
        )
        .finally(() => setLoading(false)),
    [],
  );
  useEffect(() => {
    void fetchChecklist();
  }, [fetchChecklist]);

  const handleStatusChange = async (docId: string, newStatus: string) => {
    setSavingId(docId);
    try {
      await api.patch(`/checklist/${docId}/status`, { status: newStatus });
      toast.success('Document status updated');
      await fetchChecklist();
    } catch {
      toast.error('Failed to update status');
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-xs text-[#6B7280]">
        Generating personalized visa checklist...
      </div>
    );
  }

  if (error)
    return (
      <div role="alert" className="bg-white border rounded p-6">
        <p>{error}</p>
        <button
          className="ws-button secondary"
          onClick={() => void fetchChecklist()}
        >
          Retry
        </button>
      </div>
    );

  const items: DocumentItem[] = data?.checklist || [];
  const filtered =
    selectedFilter === 'All'
      ? items
      : items.filter((item) => item.category === selectedFilter);

  const statusColors: Record<
    string,
    { bg: string; text: string; label: string }
  > = {
    not_started: { bg: '#F1F3F7', text: '#6B7280', label: 'Not Started' },
    in_progress: { bg: '#FEF3C7', text: '#D97706', label: 'In Progress' },
    collected: { bg: '#DCFCE7', text: '#16A34A', label: 'Collected' },
    uploaded: { bg: '#E0E7FF', text: '#2563EB', label: 'Uploaded' },
    verifying: { bg: '#E0E7FF', text: '#2563EB', label: 'Processing' },
    warning: {
      bg: '#FEF3C7',
      text: '#92400E',
      label: 'Review / action needed',
    },
    failed: { bg: '#FEE2E2', text: '#991B1B', label: 'Extraction failed' },
    passed: { bg: '#DCFCE7', text: '#16A34A', label: 'Reviewed' },
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-[#E5E7EB] rounded-md p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C9A84C]">
            Document preparation checklist
          </span>
          <h1 className="text-xl font-bold text-[#111827] mt-1">
            {data?.targetCountry} {data?.visaType}
          </h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Suggested preparation items based on your profile. Applicable
            exceptions and mandatory evidence require consultant review.{' '}
            {data?.totalDocuments} preparation items.
          </p>
          <p className="text-xs mt-2">
            <Link className="underline" href="/financial">
              Official country guidance and financial comparison
            </Link>
            {data?.countryGuidance && (
              <>
                {' '}
                · {data.countryGuidance.version} · checked{' '}
                {data.countryGuidance.checkedOn} ·{' '}
                {data.countryGuidance.freshness.replaceAll('_', ' ')}
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <span className="text-[11px] block font-medium text-[#6B7280]">
              Collection progress
            </span>
            <span className="text-sm font-bold text-[#1B3A6B]">
              {data?.readinessPercentage}% ({data?.collectedCount}/
              {data?.totalDocuments} Ready)
            </span>
          </div>
          <button
            onClick={() => window.print()}
            className="px-3.5 py-2 text-xs font-semibold rounded border border-[#E5E7EB] bg-white text-[#111827] hover:bg-gray-50 flex items-center gap-2 shadow-sm"
          >
            <svg
              aria-hidden="true"
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path d="M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6z" />
            </svg>{' '}
            Export PDF
          </button>
        </div>
      </div>

      <Link href="/documents" className="inline-block border rounded p-3">
        Upload documents & review OCR extraction
      </Link>
      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2 overflow-x-auto">
        {[
          'All',
          'Identity',
          'Visa Official',
          'Financial',
          'Academic',
          'Health & Legal',
        ].map((cat) => (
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
          const isExpanded = expandedId === item.id;
          const workflowManaged =
            !!item.originalFileName ||
            ['uploaded', 'verifying', 'passed', 'warning', 'failed'].includes(
              item.status,
            );
          const currentStatus =
            statusColors[item.status] || statusColors.not_started;

          return (
            <div
              key={item.id}
              className="bg-white border border-[#E5E7EB] rounded-md shadow-sm overflow-hidden"
            >
              {/* Main Item Row */}
              <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div
                  className="flex-1 min-w-0 cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-expanded={isExpanded}
                  aria-controls={`checklist-details-${item.id}`}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setExpandedId(isExpanded ? null : item.id);
                    }
                  }}
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#111827]">
                      {item.title}
                    </span>
                    {item.isMandatory && (
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-red-50 text-[#DC2626] border border-red-200">
                        Mandatory
                      </span>
                    )}
                    <span className="text-[10px] px-2 py-0.5 rounded bg-gray-100 text-[#6B7280]">
                      {item.category}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B7280] mt-1 line-clamp-1">
                    {item.whyRequired}
                  </p>
                </div>

                {/* Status Selector */}
                <div className="flex items-center gap-3 flex-shrink-0">
                  {workflowManaged ? (
                    <Link
                      href="/documents"
                      className="inline-flex items-center justify-center min-h-11 px-3 border rounded text-xs font-semibold"
                      style={{
                        backgroundColor: currentStatus.bg,
                        color: currentStatus.text,
                      }}
                    >
                      {currentStatus.label}
                    </Link>
                  ) : (
                    <select
                      aria-label={`Preparation status for ${item.title}`}
                      value={item.status}
                      disabled={savingId !== null}
                      onChange={(e) =>
                        void handleStatusChange(item.id, e.target.value)
                      }
                      className="text-xs min-h-11 min-w-44 px-3 border border-[#E5E7EB] rounded font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
                      style={{
                        backgroundColor: currentStatus.bg,
                        color: currentStatus.text,
                      }}
                    >
                      <option value="not_started">Not Started</option>
                      <option value="in_progress">In Progress</option>
                      <option value="collected">Collected</option>
                    </select>
                  )}
                  <button
                    type="button"
                    aria-label={`${isExpanded ? 'Hide' : 'Show'} details for ${item.title}`}
                    aria-expanded={isExpanded}
                    aria-controls={`checklist-details-${item.id}`}
                    onClick={() => setExpandedId(isExpanded ? null : item.id)}
                    className="inline-flex items-center justify-center w-11 h-11 shrink-0 rounded text-gray-500 hover:text-gray-700 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    <svg
                      aria-hidden="true"
                      className={`w-5 h-5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    >
                      <path
                        d="m6 9 6 6 6-6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Expanded Detail Accordion */}
              {isExpanded && (
                <div
                  id={`checklist-details-${item.id}`}
                  className="p-4 bg-[#F8F9FB] border-t border-[#E5E7EB] text-xs space-y-3"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="font-semibold text-[#111827]">
                        Format Requirements:
                      </p>
                      <p className="text-[#6B7280] mt-0.5">
                        {item.formatRequirements}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-[#111827]">
                        Where to Obtain & Processing Time:
                      </p>
                      <p className="text-[#6B7280] mt-0.5">
                        {item.whereToObtain} / ({item.typicalProcessingTime})
                      </p>
                    </div>
                  </div>
                  <div className="p-3 bg-white border border-[#E5E7EB] rounded">
                    <p className="font-semibold text-[#1B3A6B]">
                      Official Country Notes:
                    </p>
                    <p className="text-[#6B7280] mt-0.5">{item.countryNotes}</p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
