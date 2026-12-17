'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
export function DocumentPendencySummary() {
  const [data, setData] = useState<{ pending: number; review: number; missing: number } | null>(
      null
    ),
    [error, setError] = useState(false)
  useEffect(() => {
    let active = true
    api
      .get('/document-workflow/requests')
      .then((r) => {
        if (!active) return
        const items = r.data.checklist.items as {
          type: string
          requirement: string
          workflowStatus?: string
          status: string
          disposition: string
        }[]
        setData({
          pending: r.data.pending,
          review: items.filter((i) =>
            ['awaiting_student_review', 'requires_expert_review'].includes(i.workflowStatus || '')
          ).length,
          missing: items.filter(
            (i) =>
              ['mandatory', 'required'].includes(i.requirement) &&
              i.disposition !== 'not_applicable' &&
              ['missing', 'rejected', 'scan_failed', 'expired'].includes(
                i.workflowStatus || i.status
              )
          ).length,
        })
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [])
  return (
    <section className="workspace-panel" aria-label="Document next steps">
      <div className="section-row">
        <h2>Document next steps</h2>
        <Link href="/checklist">Open checklist</Link>
      </div>
      {error ? (
        <p>Document status unavailable. Open the checklist to retry.</p>
      ) : !data ? (
        <p role="status">Loading document requests...</p>
      ) : (
        <>
          <p>
            {data.pending} pending collection requests · {data.review} document types awaiting
            review · {data.missing} required checklist entries missing.
          </p>
          <p className="ws-muted">
            Planning recommendations are separate from required evidence. Confirmed documents can
            still require professional review.
          </p>
        </>
      )}
      <div className="button-row">
        <Link className="ws-button secondary" href="/support">
          Document requests and expert support
        </Link>
        <Link className="ws-button secondary" href="/visa-preparation">
          Review visa and funding preparation
        </Link>
      </div>
    </section>
  )
}
