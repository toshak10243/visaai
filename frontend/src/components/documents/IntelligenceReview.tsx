'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { DocumentOriginal } from './DocumentOriginal'
import { ResumeEditor } from './ResumeEditor'
import { KnowledgePanel, ExtractedContentSearch } from './KnowledgePanel'
import { selectedProcessingJob } from '@/lib/processing-selection'
import { ExternalOcrReview } from './ExternalOcrReview'
import type { OcrResult, OcrJob, OcrSource } from '@/lib/document-intelligence'

function hasStructuredExtraction(data: OcrResult['data']) {
  return data.fields.some(field => Boolean(field.normalized?.trim() || field.original?.trim())) ||
    data.tables.some(table => table.rows.some(row => row.cells.some(cell => String(cell ?? '').trim()))) ||
    Boolean(data.resume && ['education','employment','skills','projects','certifications','professionalLinks'].some(key => (data.resume as unknown as Record<string, unknown[]>)[key]?.length))
}

type Field = OcrResult['data']['fields'][number]
// Triage only: decides what the student should look at first, never whether a value is correct.
function fieldState(field: Field, corrections: Record<string, string | null>, conflict: boolean) {
  if (Object.hasOwn(corrections, field.key)) return { tone: 'info', label: 'Edited by you', check: false }
  if (field.origin === 'missing') return { tone: 'error', label: 'Not found', check: true }
  // Text taken directly from a digital PDF or Word file has no recognition score; that alone is not a warning.
  const lowScore = field.source?.confidence != null && field.source.confidence < 0.9
  if (conflict || lowScore || !field.source)
    return { tone: 'warning', label: 'Please check', check: true }
  return { tone: 'neutral', label: 'Read from document', check: false }
}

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
  pendingVersionId?: string | null
  versions: { id: string; state: string; scan_result: string | null; mime: string; processing_status?:string }[]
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
    [ocrLanguage, setOcrLanguage] = useState('auto'),
    [history, setHistory] = useState<History[]>([]),
    [jobs, setJobs] = useState<OcrJob[]>([]),
    [result, setResult] = useState<OcrResult | null>(null),
    [corrections, setCorrections] = useState<Record<string, string | null>>({}),
    [resumeCorrections, setResumeCorrections] = useState<Record<string,unknown>>({}),
    [tableCorrections, setTableCorrections] = useState<Record<string, string | null>>({}),
    [historyPage, setHistoryPage] = useState(1),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [documentClassification, setDocumentClassification] = useState(''),
    [selectedPage, setSelectedPage] = useState(1),
    [profile, setProfile] = useState<Profile | null>(null),
    [section, setSection] = useState('education'),
    [recordId, setRecordId] = useState(''),
    [fieldKey, setFieldKey] = useState(''),
    [selectedSource, setSelectedSource] = useState<string | null>(null),
    [alternativeSource, setAlternativeSource] = useState<OcrSource | null>(null),
    [onlyCheck, setOnlyCheck] = useState(false),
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
      setDocumentClassification(r.review.documentClassification || '')
      setAlternativeSource(null)
      setCorrections(r.review.corrections || {})
      setTableCorrections(r.review.tableCorrections || {})
      setResumeCorrections(r.review.resumeCorrections || {})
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
  const active =
    jobs.some((j) => ['pending', 'processing'].includes(j.status)) ||
    Boolean(doc?.versions.some(version=>version.id===doc.currentVersionId && version.processing_status==='AUTO_REQUESTED')) ||
    Boolean(doc?.versions.some((version) => ['QUARANTINED', 'SCANNING'].includes(version.state)))
  const selectedJob = selectedProcessingJob(jobs, result)
  const failedSecurityVersion = doc?.versions.find(version =>
    version.state === 'SCAN_FAILED' &&
    version.id === (doc.pendingVersionId || doc.currentVersionId || doc.versions[0]?.id)
  )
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
      setMessage(path.endsWith('/cancel') ? 'Cancellation requested. Previous extraction remains available.' : 'Saved.')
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
        ...(state === 'WITHDRAWN' ? {note:'Student withdrew a pending review request to correct extracted information.'} : {}),
        corrections,
        ...(documentClassification ? { documentClassification } : {}),
        tableCorrections,
        resumeCorrections:Object.fromEntries(Object.entries(resumeCorrections).map(([key,value])=>[key,Array.isArray(value)?value.map(item=>String(item).trim()).filter(Boolean):value])),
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
    source = alternativeSource || result?.data.fields.find((f) => f.key === selectedSource)?.source
  const states = new Map(
    (result?.data.fields || []).map((field) => [
      field.key,
      fieldState(field, corrections, Boolean(result?.data.multiEngine?.fields.some((item) => item.field === field.key && item.outcome === 'CONFLICT'))),
    ])
  )
  const toCheck = [...states.values()].filter((state) => state.check).length
  const confirmed = ['STUDENT_CONFIRMED', 'HUMAN_REVIEWED'].includes(result?.reviewStatus || '')
  const step = !eligible ? 1 : !result ? 2 : confirmed ? 4 : 3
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
      {message && <p role="status" className="doc-note success">{message}</p>}
      <ol className="doc-steps" aria-label="Document progress">
        {['Security check', 'Read the document', 'Check and confirm'].map((label, index) => (
          <li key={label} className={step > index + 1 ? 'done' : step === index + 1 ? 'current' : ''} aria-current={step === index + 1 ? 'step' : undefined}>
            <span aria-hidden="true">{step > index + 1 ? '✓' : index + 1}</span>
            {label}
          </li>
        ))}
      </ol>
      {failedSecurityVersion && <section className="workspace-panel" aria-label="Security scan recovery">
        <h2>Security scan could not complete</h2>
        <p>The document remains inaccessible. Retry the security scan when the scanning service is available; OCR and preview remain blocked until a clean result.</p>
        <button className="ws-button secondary" disabled={busy} onClick={() => void action(`versions/${failedSecurityVersion.id}/retry`)}>Retry security scan</button>
      </section>}
      {doc?.versions.some(version=>version.id===doc.currentVersionId && version.processing_status==='AUTO_REQUESTED') && <p role="status">Automatic local extraction is waiting for processing capacity.</p>}
      {doc?.versions.some(version=>version.id===doc.currentVersionId && version.processing_status==='AUTO_BLOCKED') && <p className="workspace-alert">Automatic extraction could not start. Use Extract information to review the current processing, quota or review restriction and retry.</p>}
      <section className="workspace-panel">
        <div className="button-row doc-toolbar">
          <span className={`doc-badge ${eligible ? 'success' : 'warning'}`}>
            {eligible ? 'Security scan passed' : 'Security approval required before extraction'}
          </span>
          <button
            className="ws-button"
            disabled={busy || active || !eligible}
            onClick={() =>
              void action(result ? 'reprocess' : 'extract-with-language', { language: ocrLanguage })
            }
          >
            {result ? 'Read document again' : 'Extract information'}
          </button>
          <label htmlFor="ocr-language">Printed document language</label>
          <select
            id="ocr-language"
            value={ocrLanguage}
            disabled={busy || active}
            onChange={(event) => setOcrLanguage(event.target.value)}
          >
            <option value="auto">Automatic / English</option>
            <option value="en">English</option>
            <option value="hi">Hindi / mixed Hindi-English</option>
          </select>
        </div>
        <p className="ws-muted">
          Extraction, validation and human review do not establish document authenticity. Issuer
          verification is not performed. Optional external processing is separately controlled and
          requires permission.
        </p>
        {result?.currentVersion && result.reviewStatus === 'REQUESTED' && <div className="workspace-panel">
          <p>Expert review is pending. Withdraw your request to make corrections or reprocess. The previous request and readings remain in audit history; withdrawal is not expert approval.</p>
          <button className="ws-button secondary" disabled={busy} onClick={()=>void review('WITHDRAWN')}>Withdraw pending review request</button>
        </div>}
        {(selectedJob ? [selectedJob] : []).map((j) => (
          <div key={j.id} className="section-row">
            <p role="status">
              {j.stage.charAt(0) + j.stage.slice(1).toLowerCase().replaceAll('_', ' ')}
              {j.total_pages ? ` — page ${j.progress_page} of ${j.total_pages}` : ''}
              {j.attempts > 1 ? ` · attempt ${j.attempts}` : ''}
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
                {new Date(h.created_at).toLocaleString()} · {h.review_status.toLowerCase().replaceAll('_', ' ')}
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
            <section id="ocr-original" tabIndex={-1} aria-label="Original document preview" className="workspace-panel ocr-original">
              <h2>Original document</h2>
              {result.mime.includes('wordprocessingml') ? (
                <p>
                  DOCX does not have rendered page coordinates. Download the original from document
                  details; extracted paragraphs and tables appear below.
                </p>
              ) : (
                <DocumentOriginal
                  key={documentId + result.versionId}
                  endpoint={`/documents/${documentId}/versions/${result.versionId}/preview`}
                  filename={doc?.title || 'document'}
                  pageNumber={selectedPage}
                  pdfPageEndpoint={`/documents/${documentId}/versions/${result.versionId}/page`}
                  imageRegion={
                    source?.bbox &&
                    page?.width &&
                    page?.height &&
                    (result.mime.startsWith('image/') || result.mime === 'application/pdf')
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
                      Detected source region available ({source.bbox.length} points). The
                      highlighted region maps to the original image or rendered PDF page.
                    </p>
                  )}
                </aside>
              )}
            </section>
            <div className="ocr-review-content">
            <section className="workspace-panel">
              <h2>Check your details</h2>
              <p className="section-description">Compare each value with your document, fix anything wrong, then confirm.</p>
              {result.data.fields.length > 0 && (
                <div className="doc-summary" role="status">
                  <strong>{toCheck > 0 ? `${toCheck} of ${result.data.fields.length} details need your attention` : `${result.data.fields.length} details read. Please verify them before confirming.`}</strong>
                  {toCheck > 0 && (
                    <label className="ws-checkbox-row">
                      <input type="checkbox" checked={onlyCheck} onChange={(event) => setOnlyCheck(event.target.checked)} />
                      Show only these
                    </label>
                  )}
                </div>
              )}
              <div className="ws-field">
                <label htmlFor="review-document-category">Review document category</label>
                <select
                  id="review-document-category"
                  value={documentClassification}
                  disabled={busy || !result.currentVersion}
                  onChange={(e) => setDocumentClassification(e.target.value)}
                >
                  <option value="">Keep machine classification</option>
                  {[
                    'passport',
                    'academic',
                    'degree',
                    'english',
                    'resume',
                    'employment',
                    'financial',
                    'university',
                    'immigration',
                    'UNKNOWN',
                  ].map((type) => (
                    <option key={type} value={type}>
                      {type === 'UNKNOWN' ? 'Unknown / mixed bundle' : type}
                    </option>
                  ))}
                </select>
                <p className="section-description">
                  Saved with your review. Original machine classification stays unchanged; this does
                  not rerun extraction or verify authenticity.
                </p>
              </div>
              <p>
                Detected: {result.data.detectedType} · {result.data.status.toLowerCase()} ·{' '}
                {result.reviewStatus.toLowerCase().replaceAll('_', ' ')}
              </p>
              {!result.currentVersion && (
                <p role="status">
                  Historical version. Review changes and profile updates are disabled.
                </p>
              )}
              {result.data.pageClassifications && result.data.pageClassifications.length > 1 && (
                <details>
                  <summary>Document categories by page or Word image block</summary>
                  <ul>
                    {result.data.pageClassifications.map((p) => (
                      <li key={p.page}>
                        Block {p.page}: {p.detectedType} — review required
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {result.data.understanding && <details className="ws-card">
                <summary>Document understanding and printed evidence</summary>
                <p>These are unconfirmed candidates. Script detection does not prove language accuracy or document authenticity.</p>
                <p>Language candidates: {result.data.understanding.languageCandidates.join(', ') || 'Undetermined'}</p>
                <ul>{result.data.understanding.classificationCandidates.map((candidate,index)=><li key={index}>Page {candidate.page}: {candidate.category} — review required</li>)}</ul>
                {result.data.understanding.keyValues.map((pair,index)=><div className="ocr-field" key={index}>
                  <strong>{pair.label}</strong><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{pair.value}</p>
                  <button className="ws-text-button" type="button" onClick={()=>{setSelectedSource(null);setAlternativeSource(pair.source);if(pair.source.page)setSelectedPage(pair.source.page)}}>Show printed evidence for {pair.label}</button>
                </div>)}
                <ul>{result.data.understanding.limitations.map((limitation,index)=><li key={index}>{limitation}</li>)}</ul>
              </details>}
              {result.data.fields.map((f) => {
                const FieldControl = /summary|Text$/.test(f.key) || (f.normalized?.length || 0) > 160 ? 'textarea' : 'input'
                const compared = (result.effective || result.data).profileComparisons.find((c) => c.field === f.key)
                const state = states.get(f.key)!
                // Edited fields stay visible so the filter never hides one while it is being typed in.
                if (onlyCheck && toCheck > 0 && !state.check && !Object.hasOwn(corrections, f.key)) return null
                return (
                  <div className={`ocr-field ${state.tone}`} key={f.key}>
                    <div className="ocr-field-head">
                      <label htmlFor={`ocr-${f.key}`}>{f.label}</label>
                      <span className={`doc-badge ${state.tone}`}>{state.label}</span>
                    </div>
                    <FieldControl
                      id={`ocr-${f.key}`}
                      value={
                        Object.hasOwn(corrections, f.key)
                          ? (corrections[f.key] ?? '')
                          : f.origin==='calculated' ? ((result.effective?.fields.find(field=>field.key===f.key) || f).normalized ?? '') : (f.normalized ?? f.original ?? '')
                      }
                      placeholder="Not detected"
                      maxLength={2000}
                      disabled={!result.currentVersion || busy || f.origin === 'calculated'}
                      onChange={(e) =>
                        setCorrections((c) => ({ ...c, [f.key]: e.target.value || null }))
                      }
                    />
                    <small>
                      {Object.hasOwn(corrections,f.key) && corrections[f.key] ? 'Student correction · original reading retained' : f.origin === 'missing'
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
                        {compared.outcome.charAt(0) + compared.outcome.slice(1).toLowerCase().replaceAll('_', ' ')}
                        {compared.profileValue != null
                          ? ` · Profile: ${compared.profileValue}`
                          : ''}
                      </p>
                    )}
                    {f.key === 'phone' && compared?.outcome === 'NORMALIZED_MATCH' && <small>National format compared using the explicit international calling code in the profile. The printed number is preserved; this is not phone ownership verification.</small>}
                    {result.data.multiEngine?.fields
                      .filter((item) => item.field === f.key)
                      .map((item) => (
                        <details key={item.field}>
                          <summary>
                            {item.outcome === 'CONFLICT'
                              ? 'Different readings — review the original'
                              : item.outcome === 'ALTERNATIVE_ONLY'
                                ? 'Another reading is available'
                                : 'Two readings agree — confirmation still required'}
                          </summary>
                          {item.candidates.map((candidate, index) => (
                            <div key={index}>
                              <p>
                                {candidate.engine}: {candidate.normalized ?? 'Not detected'}
                              </p>
                              <blockquote>{candidate.source?.text}</blockquote>
                              <small>
                                Source page: {candidate.source?.page ?? 'Logical document block'}
                              </small>
                              {candidate.source && (
                                <button
                                  type="button"
                                  className="ws-text-button"
                                  onClick={() => {
                                    setAlternativeSource(candidate.source)
                                    if (candidate.source?.page)
                                      setSelectedPage(candidate.source.page)
                                  }}
                                >
                                  Show this source
                                </button>
                              )}
                              <button
                                type="button"
                                className="ws-text-button"
                                disabled={
                                  !result.currentVersion ||
                                  busy ||
                                  !candidate.normalized ||
                                  f.origin === 'calculated'
                                }
                                onClick={() =>
                                  setCorrections((values) => ({
                                    ...values,
                                    [f.key]: candidate.normalized,
                                  }))
                                }
                              >
                                Use in my draft
                              </button>
                            </div>
                          ))}
                        </details>
                      ))}
                    <div className="button-row">
                      {f.source && (
                        <button
                          className="ws-text-button"
                          onClick={() => {
                            setSelectedSource(f.key)
                            setAlternativeSource(null)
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
              <div className="button-row doc-actions">
                <button
                  className="ws-button secondary"
                  disabled={busy || !result.currentVersion}
                  onClick={() => void review('DRAFT')}
                >
                  Save draft
                </button>
                {!hasStructuredExtraction(result.data) && (
                  <p role="status">No structured extraction is available. Inspect the original and raw text, then retry or request expert review.</p>
                )}
                <button
                  className="ws-button"
                  disabled={busy || !result.currentVersion || !hasStructuredExtraction(result.data)}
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
          <section className="workspace-panel">
            <h2>Validation and consistency findings</h2>
            <p>Checks and profile comparisons use the last saved review. Save your draft to refresh them; original machine findings remain in extraction history.</p>
            {result.data.multiEngine && (
              <p role="status">
                Additional local review:{' '}
                {result.data.multiEngine.status.replaceAll('_', ' ').toLowerCase()}. Agreement does
                not establish correctness.
              </p>
            )}
            {result.data.multiEngine?.secondaryType && (
              <p>
                Additional document-type candidate: {result.data.multiEngine.secondaryType}. Review
                the original if classifications differ.
              </p>
            )}
            {result.data.multiEngine?.scope?.kind === 'HEADER_REGION' && <p className="workspace-alert">Local second opinion covered the header region only. {result.data.multiEngine.scope.coverage} Compare uncertain values with the original before confirming.</p>}
            {result.data.multiEngine?.tables.map((item) => (
              <details key={item.secondaryIndex}>
                <summary>
                  Alternative table {item.secondaryIndex + 1}:{' '}
                  {item.outcome.replaceAll('_', ' ').toLowerCase()}
                </summary>
                <p>
                  Compare against the original. Cells are not automatically merged into your
                  confirmed table.
                </p>
                <div className="review-table-wrap" role="region" aria-label="Alternative extracted table" tabIndex={0}>
                  <table className="review-table">
                    <thead>
                      <tr>
                        {item.candidate.headers.map((header, index) => (
                          <th key={index} scope="col">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {item.candidate.rows.map((row, index) => (
                        <tr key={index}>
                          {row.cells.map((cell, column) => (
                            <td key={column}>{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            ))}
            {!!result.data.multiEngine?.rejectedTableCandidates?.length && <p>Additional generic table readings were withheld from academic subject rows because their alignment was unsupported. Original candidate evidence remains in the private extraction result; compare the source document.</p>}
            <ExternalOcrReview
              key={result.id}
              documentId={documentId}
              resultId={result.id}
              current={result.currentVersion}
              onCandidate={(key, value) =>
                setCorrections((values) => ({ ...values, [key]: value }))
              }
            />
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

            {(result.effective || result.data).findings.length === 0 ? (
              <p>No configured rule findings. This does not establish authenticity.</p>
            ) : (
              <ul>
                {(result.effective || result.data).findings.map((f, i) => (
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
          {result.data.resume && <ResumeEditor
            resume={result.effective?.resume || result.data.resume} patches={resumeCorrections}
            onChange={setResumeCorrections} disabled={busy || !result.currentVersion}
            onSave={()=>void review('DRAFT')} onConfirm={()=>void review('STUDENT_CONFIRMED')}
            onSource={source=>{setSelectedSource(null);setAlternativeSource(source);if(source.page)setSelectedPage(source.page);if(window.matchMedia('(max-width:900px)').matches)document.getElementById('ocr-original')?.scrollIntoView({behavior:'smooth'})}} />}
          {result.data.tables.map((t, i) => (
            <section className="workspace-panel vault-table-wrap" key={i} aria-label={`Extracted table ${i+1}`} tabIndex={0}>
              <h2>{t.tableType==='academic-subjects'?'Academic subject table':'Extracted table'} {i + 1}</h2>
              {t.calculation && <div className="ocr-source">
                <h3>Calculated academic totals</h3>
                <p>From the last saved review: obtained {(result.effective?.tables[i]?.calculation || t.calculation).obtained ?? 'Not established'}; supported maximum {(result.effective?.tables[i]?.calculation || t.calculation).maximum ?? 'Not established'}; percentage {(result.effective?.tables[i]?.calculation || t.calculation).percentage ?? 'Withheld: no supported calculation basis'}.</p>
                <p>{t.calculation.scope} Printed marks, calculated totals and student corrections are separate. Save corrections to refresh calculations and findings; no default maximum is assumed.</p>
              </div>}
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
                    {t.tableType==='academic-subjects' && <th scope="col">Evidence and checks</th>}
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
                      {t.tableType==='academic-subjects' && <td>
                        {r.source && <button className="ws-text-button" type="button" onClick={()=>{setSelectedSource(null);setAlternativeSource(r.source!);if(r.source?.page)setSelectedPage(r.source.page)}}>Show source for subject row {j+1}</button>}
                        {(result.effective?.tables[i]?.rows[j]?.academicChecks || r.academicChecks || []).map(check=><p key={check.rule}>{check.rule}: {check.outcome.replaceAll('_',' ')}</p>)}
                      </td>}
                    </tr>
                  ))}
                </tbody>
              </table>
              {t.tableType==='academic-subjects' && <div className="button-row"><button type="button" className="ws-button secondary" disabled={busy||!result.currentVersion} onClick={()=>void review('DRAFT')}>Save academic corrections</button><button type="button" className="ws-button" disabled={busy||!result.currentVersion} onClick={()=>void review('STUDENT_CONFIRMED')}>Confirm academic information</button><p>Verify each printed row and missing cell against the original. Student confirmation does not establish issuer authenticity.</p></div>}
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
              <div className="ws-form-grid">
                <label className="ws-field" htmlFor="reconcile-section">
                  Section
                  <select
                    id="reconcile-section"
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
                <label className="ws-field" htmlFor="reconcile-record">
                  Existing record
                  <select id="reconcile-record" value={recordId} onChange={(e) => setRecordId(e.target.value)}>
                    <option value="">Choose record</option>
                    {(profile.records[section] || []).map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.institution || r.organization || r.testType || r.id}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ws-field" htmlFor="reconcile-field">
                  Confirmed document field
                  <select id="reconcile-field" value={fieldKey} onChange={(e) => setFieldKey(e.target.value)}>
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
          <ExtractedContentSearch pages={result.data.pages} />
          <KnowledgePanel documentId={documentId} />
          {result.data.pages.some(p => p.quality.regionRecovery?.attemptedRegions) && (
            <section className="workspace-panel" aria-labelledby="region-recovery-heading">
              <h2 id="region-recovery-heading">Uncertain local readings</h2>
              <p>Compare these alternatives with the original. Primary values remain unchanged. A higher recognition score does not prove a value is correct.</p>
              {result.data.pages.map(page => page.quality.regionRecovery?.observations.map((item, index) => (
                <details key={`${page.number}-${index}`}>
                  <summary>Page {page.number} · Original reading: {item.original.text}</summary>
                  <p>Region {item.originalRegion.join(', ')} · Coordinates refer to the prepared image orientation, not the document preview.</p>
                  <ul>
                    {item.alternatives.map((alternative, ai) => (
                      <li key={ai}>{alternative.operation}: {alternative.tokens.map(t => t.text).join(' ') || 'No text detected'}</li>
                    ))}
                  </ul>
                  <p>Review required. Use the existing correction controls only after checking the original.</p>
                </details>
              )))}
            </section>
          )}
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
          </div></div>
        </>
      )}
    </div>
  )
}
