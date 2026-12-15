'use client'
import { useEffect, useState } from 'react'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import type { OcrResult } from '@/lib/document-intelligence'
export function IntelligenceExpertReview({
  documentId,
  resultId,
}: {
  documentId: string
  resultId: string
}) {
  const [result, setResult] = useState<OcrResult | null>(null),
    [note, setNote] = useState(''),
    [decision, setDecision] = useState('HUMAN_REVIEWED'),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    void api
      .get<OcrResult>(`/documents/${documentId}/extractions/${resultId}`)
      .then((r) => {
        if (active) setResult(r.data)
      })
      .catch((e) => {
        if (active) setError(apiErrorMessage(e, 'Assigned extraction could not be loaded.'))
      })
    return () => {
      active = false
    }
  }, [documentId, resultId])
  async function save() {
    if (!result) return
    setBusy(true)
    try {
      await api.post(`/documents/${documentId}/extractions/${resultId}/review`, {
        revision: result.revision,
        action: decision,
        corrections: result.review.corrections,
        tableCorrections: result.review.tableCorrections || {},
        note,
      })
      setResult((await api.get<OcrResult>(`/documents/${documentId}/extractions/${resultId}`)).data)
      setError('')
    } catch (e) {
      setError(apiErrorMessage(e, 'Review could not be saved.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section>
      <h3>Structured extraction review</h3>
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <p>{result.reviewStatus.replaceAll('_', ' ')} · Issuer verification not performed</p>
          <table className="vault-table">
            <thead>
              <tr>
                <th>Field</th>
                <th>Machine extraction</th>
                <th>Student confirmation</th>
              </tr>
            </thead>
            <tbody>
              {result.data.fields.map((f) => (
                <tr key={f.key}>
                  <th>{f.label}</th>
                  <td>{f.original ?? 'Not detected'}</td>
                  <td>
                    {Object.hasOwn(result.review.corrections, f.key)
                      ? (result.review.corrections[f.key] ?? 'Unavailable')
                      : (f.normalized ?? 'Unavailable')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {result.data.tables.map((t, i) => (
            <div className="vault-table-wrap" key={i}>
              <h4>
                Table {i + 1} ? {t.page ? `page ${t.page}` : 'DOCX'}
              </h4>
              <table className="vault-table">
                <thead>
                  <tr>
                    {t.headers.map((h, j) => (
                      <th key={j}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {t.rows.map((r, j) => (
                    <tr key={j}>
                      {r.cells.map((value, k) => (
                        <td key={k}>
                          {Object.hasOwn(result.review.tableCorrections || {}, `${i}:${j}:${k}`)
                            ? (result.review.tableCorrections?.[`${i}:${j}:${k}`] ?? 'Unavailable')
                            : value}
                          <small>Machine: {value}</small>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          <details>
            <summary>Extraction source text and findings</summary>
            <pre className="ocr-source-text">{result.data.rawText}</pre>
            {result.data.findings.map((f, i) => (
              <p key={i}>
                {f.severity} · {f.message}
              </p>
            ))}
          </details>
          <label>
            Decision
            <select value={decision} onChange={(e) => setDecision(e.target.value)}>
              <option value="HUMAN_REVIEWED">Reviewed for preparation</option>
              <option value="CORRECTION_REQUIRED">Correction or clearer document required</option>
            </select>
          </label>
          <label>
            Review reason
            <textarea maxLength={3000} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button
            className="ws-button"
            disabled={busy || !note.trim() || !result.currentVersion}
            onClick={() => void save()}
          >
            Save expert review
          </button>
        </>
      )}
    </section>
  )
}
