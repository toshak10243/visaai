'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { DocumentOriginal } from './DocumentOriginal'
import type { OcrResult, OcrJob } from '@/lib/document-intelligence'

type History = {
  id: string
  version_id: string
  review_revision: number
  review_status: string
  created_at: string
}
type Doc = {
  title: string
  currentVersionId: string | null
  versions: { id: string; state: string; scan_result: string | null; mime: string }[]
}
type Profile = {
  revision: number
  records: Record<
    string,
    { id: string; institution?: string; organization?: string; testType?: string }[]
  >
}
export function IntelligenceReview({ documentId }: { documentId: string }) {
  const [doc, setDoc] = useState<Doc | null>(null),
    [history, setHistory] = useState<History[]>([]),
    [jobs, setJobs] = useState<OcrJob[]>([]),
    [result, setResult] = useState<OcrResult | null>(null),
    [corrections, setCorrections] = useState<Record<string, string | null>>({}),
    [tableCorrections, setTableCorrections] = useState<Record<string, string | null>>({}),
    [historyPage, setHistoryPage] = useState(1),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [selectedPage, setSelectedPage] = useState(1),
    [profile, setProfile] = useState<Profile | null>(null),
    [section, setSection] = useState('education'),
    [recordId, setRecordId] = useState(''),
    [fieldKey, setFieldKey] = useState(''),
    [selectedSource, setSelectedSource] = useState<string | null>(null),
    [reviewHistory, setReviewHistory] = useState<
      {
        revision: number
        action: string
        actorRole: string
        createdAt: string
        review: { note?: string }
      }[]
    >([])
  const loadResult = useCallback(
    async (id: string) => {
      const r = (await api.get<OcrResult>(`/documents/${documentId}/extractions/${id}`)).data
      setResult(r)
      setCorrections(r.review.corrections || {})
      setTableCorrections(r.review.tableCorrections || {})
      setSelectedPage(1)
      setReviewHistory([])
    },
    [documentId]
  )
  const load = useCallback(async () => {
    try {
      const [d, h, j] = await Promise.all([
        api.get<Doc>(`/documents/${documentId}/details`),
        api.get<History[]>(`/documents/${documentId}/extractions`),
        api.get<OcrJob[]>(`/documents/${documentId}/processing`),
      ])
      setDoc(d.data)
      setHistory(h.data)
      setJobs(j.data)
      setError('')
      return h.data
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not load document processing.'))
      return []
    }
  }, [documentId])
  useEffect(() => {
    let active = true
    const initial = setTimeout(() => {
      void load().then((h) => {
        if (active && h[0])
          void loadResult(h[0].id).catch((e) =>
            setError(apiErrorMessage(e, 'Could not load extraction.'))
          )
      })
    }, 0)
    return () => {
      clearTimeout(initial)
      active = false
    }
  }, [load, loadResult])
  const active = jobs.some((j) => ['pending', 'processing'].includes(j.status))
  useEffect(() => {
    if (!active) return
    let disposed = false
    let timer: ReturnType<typeof setTimeout>
    let polls = 0
    const poll = async () => {
      const h = await load()
      if (disposed) return
      if (h[0] && h[0].id !== result?.id) {
        try {
          await loadResult(h[0].id)
        } catch (e) {
          setError(apiErrorMessage(e, 'Could not refresh extraction.'))
        }
      }
      if (++polls < 120) timer = setTimeout(() => void poll(), Math.min(10000, 2000 + polls * 250))
    }
    timer = setTimeout(() => void poll(), 2000)
    return () => {
      disposed = true
      clearTimeout(timer)
    }
  }, [active, load, loadResult, result?.id])
  async function action(path: string, body?: unknown) {
    setBusy(true)
    setError('')
    try {
      await api.post(`/documents/${documentId}/${path}`, body)
      setMessage('Saved.')
      await load()
      if (result) await loadResult(result.id)
    } catch (e) {
      setError(apiErrorMessage(e, 'The action could not be completed.'))
    } finally {
      setBusy(false)
    }
  }
  async function review(state: string) {
    if (result)
      await action(`extractions/${result.id}/review`, {
        revision: result.revision,
        action: state,
        corrections,
        tableCorrections,
      })
  }
  async function openProfile() {
    try {
      setProfile((await api.get<Profile>('/profiles/portfolio')).data)
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not load profile records.'))
    }
  }
  const version = doc?.versions.find((v) => v.id === doc.currentVersionId),
    eligible = version?.state === 'READY' && version.scan_result === 'clean'
  const page = result?.data.pages.find((p) => p.number === selectedPage),
    source = result?.data.fields.find((f) => f.key === selectedSource)?.source
  return (
    <div className="workspace-page">
      <header className="workspace-title">
        <div>
          <Link href="/documents" className="ws-text-button">
            Documents
          </Link>
          <h1>Document review</h1>
          <p>{doc?.title || 'Private document'} — extraction and review</p>
        </div>
        <button className="ws-button secondary" onClick={() => void load()}>
          Refresh
        </button>
      </header>
      {error && (
        <p role="alert" className="workspace-alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <section className="workspace-panel">
        <div className="button-row">
          <span>
            {eligible ? 'Security scan passed' : 'Security approval required before extraction'}
          </span>
          <button
            className="ws-button"
            disabled={busy || active || !eligible}
            onClick={() => void action(result ? 'reprocess' : 'extract')}
          >
            {result ? 'Reprocess document' : 'Extract information'}
          </button>
        </div>
        <p className="ws-muted">
          Extraction, validation and human review do not establish document authenticity. Issuer
          verification is not performed. External AI fallback is disabled.
        </p>
        {jobs.slice(0, 5).map((j) => (
          <div key={j.id} className="section-row">
            <p role="status">
              {j.stage.replaceAll('_', ' ')}
              {j.total_pages ? ` — page ${j.progress_page} of ${j.total_pages}` : ''} · attempt{' '}
              {j.attempts}
              {j.errorCode ? ` · ${j.errorCode}` : ''}
            </p>
            {['pending', 'processing'].includes(j.status) && (
              <button
                disabled={busy}
                className="ws-text-button"
                onClick={() => void action(`processing/${j.id}/cancel`)}
              >
                Cancel processing
              </button>
            )}
          </div>
        ))}
      </section>
      {history.length > 0 && (
        <label className="ocr-history">
          Extraction history
          <select
            value={result?.id || ''}
            onChange={(e) =>
              void loadResult(e.target.value).catch((c) =>
                setError(apiErrorMessage(c, 'Could not load history.'))
              )
            }
          >
            {history.map((h) => (
              <option value={h.id} key={h.id}>
                {new Date(h.created_at).toLocaleString()} · {h.review_status.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </label>
      )}
      {history.length >= 20 && (
        <button
          className="ws-button secondary"
          onClick={() =>
            void api
              .get<History[]>(`/documents/${documentId}/extractions?page=${historyPage + 1}`)
              .then((r) => {
                setHistory((old) => [...old, ...r.data])
                setHistoryPage((p) => p + 1)
              })
              .catch((e) => setError(apiErrorMessage(e, 'Could not load older extractions.')))
          }
        >
          Load older extraction history
        </button>
      )}
      {!result ? (
        <section className="workspace-panel">
          <h2>No extraction result yet</h2>
          <p>
            Request extraction after the document passes security checks. Missing information will
            remain unavailable.
          </p>
        </section>
      ) : (
        <>
          <div className="ocr-review-grid">
            <section className="workspace-panel ocr-original">
              <h2>Original document</h2>
              {result.mime.includes('wordprocessingml') ? (
                <p>
                  DOCX does not have rendered page coordinates. Download the original from document
                  details; extracted paragraphs and tables appear below.
                </p>
              ) : (
                <DocumentOriginal
                  endpoint={`/documents/${documentId}/versions/${result.versionId}/preview`}
                  filename={doc?.title || 'document'}
                  pageNumber={selectedPage}
                  imageRegion={
                    source?.bbox && page?.width && page?.height && result.mime.startsWith('image/')
                      ? { width: page.width, height: page.height, bbox: source.bbox }
                      : null
                  }
                />
              )}
              <div className="button-row">
                <button
                  className="ws-button secondary"
                  disabled={selectedPage <= 1}
                  onClick={() => setSelectedPage((p) => p - 1)}
                >
                  Previous page
                </button>
                <span>
                  {result.data.pageCount
                    ? `Page ${selectedPage} of ${result.data.pageCount}`
                    : 'DOCX logical text blocks'}
                </span>
                <button
                  className="ws-button secondary"
                  disabled={selectedPage >= result.data.pages.length}
                  onClick={() => setSelectedPage((p) => p + 1)}
                >
                  Next page
                </button>
              </div>
              {page && (
                <details>
                  <summary>Source text · {page.method}</summary>
                  <pre className="ocr-source-text">{page.text}</pre>
                </details>
              )}
              {source && (
                <aside className="ocr-source">
                  <h3>Selected source</h3>
                  <p>
                    {source.page ? `Page ${source.page}` : 'DOCX logical block'} · {source.method}
                  </p>
                  <blockquote>{source.text}</blockquote>
                  {source.bbox && (
                    <p>
                      Detected source region available ({source.bbox.length} points). Images support
                      a source overlay; native PDF zoom cannot reliably align an overlay.
                    </p>
                  )}
                </aside>
              )}
            </section>
            <section className="workspace-panel">
              <h2>Extracted information</h2>
              <p>
                Detected: {result.data.detectedType} · {result.data.status} ·{' '}
                {result.reviewStatus.replaceAll('_', ' ')}
              </p>
              {!result.currentVersion && (
                <p role="status">
                  Historical version. Review changes and profile updates are disabled.
                </p>
              )}
              {result.data.fields.map((f) => {
                const compared = result.data.profileComparisons.find((c) => c.field === f.key)
                return (
                  <div className="ocr-field" key={f.key}>
                    <label htmlFor={`ocr-${f.key}`}>{f.label}</label>
                    <input
                      id={`ocr-${f.key}`}
                      value={
                        Object.hasOwn(corrections, f.key)
                          ? (corrections[f.key] ?? '')
                          : (f.normalized ?? f.original ?? '')
                      }
                      placeholder="Not detected"
                      maxLength={2000}
                      disabled={!result.currentVersion || busy || f.origin === 'calculated'}
                      onChange={(e) =>
                        setCorrections((c) => ({ ...c, [f.key]: e.target.value || null }))
                      }
                    />
                    <small>
                      {f.origin === 'missing'
                        ? 'Missing · review required'
                        : f.origin === 'calculated'
                          ? 'Calculated · check printed source'
                          : 'Extracted · confirmation required'}
                      {f.source?.confidence != null
                        ? ` · OCR recognition ${(f.source.confidence * 100).toFixed(1)}% (uncalibrated)`
                        : ' · recognition confidence unavailable'}
                    </small>
                    {compared && (
                      <p>
                        {compared.outcome.replaceAll('_', ' ')}
                        {compared.profileValue != null
                          ? ` · Profile: ${compared.profileValue}`
                          : ''}
                      </p>
                    )}
                    <div className="button-row">
                      {f.source && (
                        <button
                          className="ws-text-button"
                          onClick={() => {
                            setSelectedSource(f.key)
                            if (f.source?.page) setSelectedPage(f.source.page)
                          }}
                        >
                          Show source
                        </button>
                      )}
                      <button
                        className="ws-text-button"
                        disabled={!result.currentVersion || f.origin === 'calculated'}
                        onClick={() => setCorrections((c) => ({ ...c, [f.key]: null }))}
                      >
                        Mark unavailable
                      </button>
                    </div>
                    {Object.hasOwn(corrections, f.key) && (
                      <small>Original machine value: {f.original ?? 'Not detected'}</small>
                    )}
                  </div>
                )
              })}
              <div className="button-row">
                <button
                  className="ws-button secondary"
                  disabled={busy || !result.currentVersion}
                  onClick={() => void review('DRAFT')}
                >
                  Save draft
                </button>
                <button
                  className="ws-button"
                  disabled={busy || !result.currentVersion}
                  onClick={() => void review('STUDENT_CONFIRMED')}
                >
                  Confirm information
                </button>
                <button
                  className="ws-text-button"
                  disabled={busy || !result.currentVersion}
                  onClick={() => void review('REQUESTED')}
                >
                  Request human review
                </button>
              </div>
            </section>
          </div>
          <section className="workspace-panel">
            <h2>Validation and consistency findings</h2>
            {result.review.note && (
              <aside>
                <h3>Expert feedback</h3>
                <blockquote>{result.review.note}</blockquote>
              </aside>
            )}
            <button
              className="ws-text-button"
              onClick={() =>
                void api
                  .get(`/documents/${documentId}/extractions/${result.id}/reviews`)
                  .then((r) => setReviewHistory(r.data))
                  .catch((e) => setError(apiErrorMessage(e, 'Could not load review revisions.')))
              }
            >
              View review revision history
            </button>
            {reviewHistory.map((r) => (
              <p key={r.revision}>
                Revision {r.revision} - {r.action.replaceAll('_', ' ')} - {r.actorRole} -{' '}
                {new Date(r.createdAt).toLocaleString()}
                {r.review.note ? ` - ${r.review.note}` : ''}
              </p>
            ))}

            {result.data.findings.length === 0 ? (
              <p>No configured rule findings. This does not establish authenticity.</p>
            ) : (
              <ul>
                {result.data.findings.map((f, i) => (
                  <li key={i}>
                    <strong>
                      {f.severity.replaceAll('_', ' ')} · {f.field || 'Document'}
                    </strong>
                    <p>
                      {f.message}
                      {f.expected ? ` Expected: ${f.expected}` : ''}
                    </p>
                    <small>
                      {f.ruleId} · rule {f.ruleVersion}
                    </small>
                  </li>
                ))}
              </ul>
            )}
            {result.data.crossDocumentComparisons.map((c, i) => (
              <p key={i}>
                {c.field} across documents: {c.outcome.replaceAll('_', ' ')}
              </p>
            ))}
          </section>
          {result.data.resume && (
            <section className="workspace-panel">
              <h2>Structured resume — review required</h2>
              <p>
                Records are extracted candidates. Confirm relationships against the original before
                using them in your profile or a future interview.
              </p>
              <h3>Education</h3>
              {result.data.resume.education.map((record, index) => (
                <div className="ocr-field" key={index}>
                  <strong>{record.qualification || 'Qualification not detected'}</strong>
                  <p>
                    {record.organization || 'Institution not detected'} ·{' '}
                    {record.startMonth || 'Start not detected'} —{' '}
                    {record.endMonth || 'End not detected'}
                  </p>
                  <details>
                    <summary>Source evidence</summary>
                    <pre className="ocr-source-text">{record.source.text}</pre>
                  </details>
                </div>
              ))}
              <h3>Employment</h3>
              {result.data.resume.employment.map((record, index) => (
                <div className="ocr-field" key={index}>
                  <strong>{record.title || 'Role not detected'}</strong>
                  <p>
                    {record.organization || 'Company not detected'} ·{' '}
                    {record.startMonth || 'Start not detected'} —{' '}
                    {record.current ? 'Present' : record.endMonth || 'End not detected'}
                  </p>
                  <ul>
                    {record.responsibilities.map((text, i) => (
                      <li key={i}>{text}</li>
                    ))}
                  </ul>
                  <details>
                    <summary>Source evidence</summary>
                    <pre className="ocr-source-text">{record.source.text}</pre>
                  </details>
                </div>
              ))}
              <p>
                Estimated non-overlapping month coverage:{' '}
                {result.data.resume.experienceMonths == null
                  ? 'Not established'
                  : `${result.data.resume.experienceMonths} months`}{' '}
                · as of {result.data.resume.experienceAsOf}
              </p>
              <small>{result.data.resume.experienceMethod}</small>
              {(['skills', 'projects', 'certifications', 'awards', 'languages'] as const).map(
                (section) => (
                  <div key={section}>
                    <h3>{section.charAt(0).toUpperCase() + section.slice(1)}</h3>
                    <ul>
                      {result.data.resume![section].map((text, i) => (
                        <li key={i}>{text}</li>
                      ))}
                    </ul>
                  </div>
                )
              )}
              {result.data.resume.limitations.map((text, i) => (
                <p key={i}>{text}</p>
              ))}
              <Link href="/profile" className="ws-text-button">
                Review and edit profile records
              </Link>
            </section>
          )}
          {result.data.tables.map((t, i) => (
            <section className="workspace-panel vault-table-wrap" key={i}>
              <h2>Extracted table {i + 1}</h2>
              {t.semester && <p>Printed semester: {t.semester}</p>}
              {t.continuationOf && (
                <p>Possible continuation of {t.continuationOf}; verify repeated headers.</p>
              )}
              {!!t.mergedCells?.length && (
                <p role="status">
                  Merged cells detected. Column associations require manual review; no automatic
                  total was inferred.
                </p>
              )}
              <p>
                Source: {t.page ? `page ${t.page}` : 'DOCX table'} · {t.method}. Check cell
                alignment against the original.
              </p>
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
                      {r.cells.map((c, k) => (
                        <td key={k}>
                          <input
                            aria-label={`Table ${i + 1}, row ${j + 1}, ${t.headers[k] || 'column ' + (k + 1)}`}
                            value={
                              Object.hasOwn(tableCorrections, `${i}:${j}:${k}`)
                                ? (tableCorrections[`${i}:${j}:${k}`] ?? '')
                                : c
                            }
                            disabled={busy || !result.currentVersion}
                            maxLength={2000}
                            onChange={(e) =>
                              setTableCorrections((old) => ({
                                ...old,
                                [`${i}:${j}:${k}`]: e.target.value || null,
                              }))
                            }
                          />
                          <small>Machine: {c}</small>
                          {r.uncertainColumns?.includes(k) && (
                            <small>Cell association or number requires review</small>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
          <section className="workspace-panel">
            <h2>Controlled profile update</h2>
            <p>
              Choose an existing record and a supported confirmed field. Account name, email, phone
              and identity settings cannot be updated here.
            </p>
            <button className="ws-button secondary" onClick={() => void openProfile()}>
              Choose profile record
            </button>
            {profile && (
              <div className="form-grid">
                <label>
                  Section
                  <select
                    value={section}
                    onChange={(e) => {
                      setSection(e.target.value)
                      setRecordId('')
                    }}
                  >
                    <option value="education">Education</option>
                    <option value="language">English test</option>
                    <option value="experience">Experience</option>
                  </select>
                </label>
                <label>
                  Existing record
                  <select value={recordId} onChange={(e) => setRecordId(e.target.value)}>
                    <option value="">Choose record</option>
                    {(profile.records[section] || []).map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.institution || r.organization || r.testType || r.id}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Confirmed document field
                  <select value={fieldKey} onChange={(e) => setFieldKey(e.target.value)}>
                    <option value="">Choose field</option>
                    {result.data.fields
                      .filter((f) => (corrections[f.key] ?? f.normalized) != null)
                      .map((f) => (
                        <option value={f.key} key={f.key}>
                          {f.label}
                        </option>
                      ))}
                  </select>
                </label>
                <button
                  className="ws-button"
                  disabled={
                    busy ||
                    !recordId ||
                    !fieldKey ||
                    !result.currentVersion ||
                    !['STUDENT_CONFIRMED', 'REQUESTED', 'HUMAN_REVIEWED'].includes(
                      result.reviewStatus
                    )
                  }
                  onClick={() =>
                    void action(`extractions/${result.id}/reconcile`, {
                      profileRevision: profile.revision,
                      reviewRevision: result.revision,
                      section,
                      recordId,
                      fieldKey,
                    }).then(() => void openProfile())
                  }
                >
                  Apply this field to selected record
                </button>
              </div>
            )}
          </section>
          <section className="workspace-panel">
            <h2>Processing limitations</h2>
            <ul>
              {result.data.limitations.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
            {result.data.pages.flatMap((p) =>
              (p.quality.messages || []).map((m, i) => (
                <p key={`${p.number}-${i}`}>
                  Page {p.number}: {m}
                </p>
              ))
            )}
          </section>
        </>
      )}
    </div>
  )
}
