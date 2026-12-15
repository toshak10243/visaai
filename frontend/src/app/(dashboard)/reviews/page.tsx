'use client'
import { IntelligenceExpertReview } from '@/components/documents/IntelligenceExpertReview'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'
import { DocumentOriginal } from '@/components/documents/DocumentOriginal'
import { EvidenceChecks } from '@/components/documents/EvidenceChecks'
import { ReviewHistory } from '@/components/documents/ReviewHistory'
import { reviewLabels } from '@/lib/document-review'
import type { ReviewDocument, ReviewDecision } from '@/lib/document-review'

type Queue = {
  items: {
    id: string
    title: string
    documentType: string
    stage: string
    updatedAt: string
    student: { name: string; email: string }
  }[]
  total: number
  page: number
  pageSize: number
}
export default function ReviewsPage() {
  const user = useAuthStore((s) => s.user)
  const allowed = user?.role === 'admin' || user?.role === 'consultant'
  const [queue, setQueue] = useState<Queue | null>(null),
    [stage, setStage] = useState('review_requested'),
    [page, setPage] = useState(1)
  const [selected, setSelected] = useState<ReviewDocument | null>(null),
    [decision, setDecision] = useState<ReviewDecision>('accepted'),
    [reason, setReason] = useState('')
  const [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true)
  const load = useCallback(
    () =>
      allowed
        ? api
            .get<Queue>('/document-reviews', { params: { stage, page } })
            .then((r) => {
              setQueue(r.data)
              setError('')
            })
            .catch((e) => setError(apiErrorMessage(e, 'Could not load the review queue.')))
            .finally(() => setLoading(false))
        : Promise.resolve(),
    [allowed, stage, page]
  )
  useEffect(() => {
    void load()
  }, [load])
  async function open(id: string) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      setSelected((await api.get<ReviewDocument>(`/document-reviews/${id}`)).data)
      setReason('')
      setDecision('accepted')
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not load this document.'))
    } finally {
      setBusy(false)
    }
  }
  async function submit() {
    if (!selected) return
    if (
      !window.confirm(
        `Record “${reviewLabels[decision]}” for ${selected.student.name}? This decision will be retained in review history.`
      )
    )
      return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const r = await api.post<ReviewDocument>(`/document-reviews/${selected.id}/decision`, {
        decision,
        reason: reason.trim(),
        expectedRevision: selected.reviewRevision,
      })
      setSelected(r.data)
      setReason('')
      await load()
      setNotice('Decision recorded. The student can see the outcome and your reason.')
    } catch (e) {
      setError(apiErrorMessage(e, 'Decision was not saved. Reload the document before retrying.'))
    } finally {
      setBusy(false)
    }
  }
  if (!allowed)
    return (
      <section className="workspace-panel">
        <h1>Consultant access required</h1>
        <p>
          This workspace is available only to provisioned consultants and administrators. Student
          accounts cannot review documents.
        </p>
      </section>
    )
  return (
    <div className="workspace-page review-workspace">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">CONSULTANT WORKSPACE</p>
          <h1>Document reviews</h1>
          <Link className="ws-button secondary" href="/consultants">
            Assigned student workspace
          </Link>
          <Link className="ws-button secondary" href="/eligibility/rules">
            Manage eligibility rules
          </Link>
          <p>
            Compare original evidence, OCR and student corrections. Acceptance covers preparation
            review; it does not guarantee authenticity, admission or a visa.
          </p>
        </div>
      </header>
      {error && (
        <div className="workspace-panel" role="alert">
          <p>{error}</p>
          <button
            className="ws-button secondary"
            disabled={busy}
            onClick={() => (selected ? void open(selected.id) : void load())}
          >
            Reload latest details
          </button>
        </div>
      )}
      {notice && (
        <p className="workspace-panel" role="status">
          {notice}
        </p>
      )}
      <section className="workspace-panel">
        <div className="section-row">
          <h2>Review queue</h2>
          <label>
            Status
            <select
              value={stage}
              disabled={busy}
              onChange={(e) => {
                setStage(e.target.value)
                setPage(1)
                setQueue(null)
                setLoading(true)
              }}
            >
              {['review_requested', 'correction_required', 'unreadable', 'accepted'].map((s) => (
                <option key={s} value={s}>
                  {reviewLabels[s]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {loading ? (
          <p role="status">Loading queue…</p>
        ) : !queue ? (
          <p>Queue unavailable. Retry above.</p>
        ) : (
          <>
            <p>
              {queue.total} documents · page {queue.page}
            </p>
            {queue.items.length ? (
              <ul className="review-queue">
                {queue.items.map((item) => (
                  <li key={item.id}>
                    <div>
                      <strong>{item.student.name}</strong>
                      <p>{item.student.email}</p>
                      <p>
                        {item.title} · {item.documentType.replaceAll('_', ' ')}
                      </p>
                      <small>Updated {new Date(item.updatedAt).toLocaleString()}</small>
                    </div>
                    <button
                      className="ws-button secondary"
                      disabled={busy}
                      onClick={() => void open(item.id)}
                    >
                      Review document
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No documents in this status.</p>
            )}
            <div className="button-row">
              <button
                className="ws-button secondary"
                disabled={busy || page === 1}
                onClick={() => {
                  setLoading(true)
                  setPage((p) => p - 1)
                }}
              >
                Previous
              </button>
              <button
                className="ws-button secondary"
                disabled={busy || page * queue.pageSize >= queue.total}
                onClick={() => {
                  setLoading(true)
                  setPage((p) => p + 1)
                }}
              >
                Next
              </button>
            </div>
          </>
        )}
      </section>
      {selected && (
        <section className="workspace-panel">
          <div className="section-row">
            <div>
              <h2>{selected.title}</h2>
              <p>
                {selected.student.name} · {selected.student.email}
              </p>
              <strong>
                {reviewLabels[selected.verificationReport?.stage || ''] ||
                  selected.verificationReport?.stage}
              </strong>
            </div>
            <button
              className="ws-button secondary"
              disabled={busy}
              onClick={() => setSelected(null)}
            >
              Close document
            </button>
          </div>
          <div className="review-comparison">
            <DocumentOriginal
              key={selected.id}
              endpoint={`/document-reviews/${selected.id}/file`}
              filename={selected.originalFileName}
              pdfPageEndpoint={selected.verificationReport?.intelligenceResultId ? `/documents/${selected.id}/extractions/${selected.verificationReport.intelligenceResultId}/page` : undefined}
            />
            <div>
              {selected.verificationReport?.intelligenceResultId && (
                <IntelligenceExpertReview
                  documentId={selected.id}
                  resultId={selected.verificationReport.intelligenceResultId}
                />
              )}
              <h3>Extracted text</h3>
              <pre className="ocr-text">
                {selected.verificationReport?.rawText || 'No text available'}
              </pre>
              <h3>Field comparison</h3>
              <div className="review-table-wrap">
                <table className="review-table">
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>OCR</th>
                      <th>Student confirmed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {['name', 'dateOfBirth', 'passportNumber', 'marks'].map((field) => (
                      <tr key={field}>
                        <th>{field.replace(/([A-Z])/g, ' $1')}</th>
                        <td>{selected.verificationReport?.fields?.[field] || 'Not identified'}</td>
                        <td>
                          {selected.verificationReport?.confirmedFields?.[field] || 'Not provided'}
                          {(selected.verificationReport?.confirmedFields?.[field] || '') !==
                            (selected.verificationReport?.fields?.[field] || '') && (
                            <small className="block font-semibold">
                              Changed by student — check original
                            </small>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3>Automated findings</h3>
              <EvidenceChecks checks={selected.verificationReport?.checks} />
              <ul>
                {selected.verificationReport?.findings?.map((finding, i) => (
                  <li key={i}>{finding}</li>
                ))}
              </ul>
            </div>
          </div>
          {selected.verificationReport?.latestDecision && (
            <div className="review-reason">
              <h3>Latest decision</h3>
              <p>{selected.verificationReport.latestDecision.reason}</p>
              <p>
                {selected.verificationReport.latestDecision.reviewerName} ·{' '}
                {new Date(selected.verificationReport.latestDecision.reviewedAt).toLocaleString()}
              </p>
            </div>
          )}
          {selected.verificationReport?.stage === 'review_requested' &&
            !selected.verificationReport.intelligenceResultId && (
              <form
                className="review-decision"
                onSubmit={(e) => {
                  e.preventDefault()
                  void submit()
                }}
              >
                <h3>Record your decision</h3>
                <label>
                  Outcome
                  <select
                    value={decision}
                    disabled={busy}
                    onChange={(e) => setDecision(e.target.value as ReviewDecision)}
                  >
                    {(['accepted', 'correction_required', 'unreadable'] as const).map((value) => (
                      <option key={value} value={value}>
                        {reviewLabels[value]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Reason and next action for the student
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    minLength={10}
                    maxLength={2000}
                    required
                    disabled={busy}
                    rows={4}
                  />
                </label>
                <p>
                  Check the original before accepting. Explain exactly what needs correction or why
                  the file cannot be read. Reasons are visible to the student and retained in
                  history.
                </p>
                <button className="ws-button" disabled={busy || reason.trim().length < 10}>
                  {busy ? 'Saving…' : 'Record decision'}
                </button>
              </form>
            )}
          <ReviewHistory events={selected.history} />
        </section>
      )}
    </div>
  )
}
