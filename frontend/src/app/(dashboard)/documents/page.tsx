'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { useAuthStore } from '@/store/auth.store'
import { DocumentOriginal } from '@/components/documents/DocumentOriginal'
import { ReviewHistory } from '@/components/documents/ReviewHistory'
import { EvidenceChecks } from '@/components/documents/EvidenceChecks'
import { DocumentUsage } from '@/components/documents/DocumentUsage'
import { reviewLabels, documentNextAction } from '@/lib/document-review'
import type { ReviewEvent, ReviewReport } from '@/lib/document-review'

type Report = ReviewReport & {
  stage?: string
  rawText?: string
  fields?: Record<string, string>
  confirmedFields?: Record<string, string>
  findings?: string[]
  error?: string
  pageCount?: number
  provider?: string
}
type Document = {
  id: string
  title: string
  documentType: string
  status: string
  originalFileName: string
  reviewRevision: number
  verificationReport: Report | null
}
const categories = [
  'passport',
  'marksheet_10',
  'marksheet_12',
  'transcript',
  'degree',
  'ielts_trf',
  'bank_statement',
  'loan_letter',
  'resume',
  'gap_letter',
  'pcc',
]
const message = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data
    ?.message || 'Request failed. Please retry.'
export default function DocumentsPage() {
  const user = useAuthStore(s => s.user)
  const [docs, setDocs] = useState<Document[]>([])
  const [jobs,setJobs]=useState<{id:string;documentId:string;status:string;attempts:number;errorCode:string|null}[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [type, setType] = useState('passport')
  const [file, setFile] = useState<File | null>(null)
  const [selected, setSelected] = useState<Document | null>(null)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [history, setHistory] = useState<ReviewEvent[]>([])
  const [historyError, setHistoryError] = useState('')
  useEffect(() => {
    if (!selected) return
    let active = true
    api.get<ReviewEvent[]>(`/documents/${selected.id}/history`).then(r => { if (active) setHistory(r.data) })
      .catch(() => { if (active) setHistoryError('Could not load review history. Close and reopen this document to retry.') })
    return () => { active = false }
  }, [selected])
  const load=useCallback(() => {
    return Promise.all([api.get<Document[]>('/documents/my-docs'),api.get<typeof jobs>('/documents/extraction-jobs')])
      .then(([r,j]) => {setDocs(r.data);setJobs(j.data)})
      .catch((e) => setError(message(e)))
      .finally(() => setLoading(false))
  },[])
  useEffect(() => {
    void load()
  }, [load])
  const hasActiveJobs=jobs.some(j=>['pending','processing'].includes(j.status))
  useEffect(()=>{
    if(!hasActiveJobs)return
    const timer=setInterval(()=>{void Promise.all([api.get<Document[]>('/documents/my-docs'),api.get<typeof jobs>('/documents/extraction-jobs')]).then(([d,j])=>{setDocs(d.data);setJobs(j.data)}).catch(e=>setError(message(e)))},5000)
    return()=>clearInterval(timer)
  },[hasActiveJobs])
  async function action(key: string, run: () => Promise<unknown>) {
    setBusy(key)
    setError('')
    try {
      await run()
      await load()
    } catch (e) {
      setError(message(e))
      await load()
    } finally {
      setBusy('')
    }
  }
  function review(doc: Document) {
    setHistory([])
    setHistoryError('')
    setSelected(doc)
    setFields(
      doc.verificationReport?.confirmedFields ||
        doc.verificationReport?.fields ||
        {},
    )
  }
  return (
    <div className="space-y-6">
      <DocumentUsage/>
      <div>
        <p className="eyebrow">DOCUMENT PREPARATION</p>
        <h1>Document extraction & review</h1>
        <p>
          Upload a clear scan, extract its text, then check the details. Every
          document requires consultant review. This prototype does not certify
          authenticity or visa eligibility.
        </p>
        <Link href="/checklist">View preparation checklist</Link>
        {['admin', 'consultant'].includes(user?.role || '') && <Link className="ws-button secondary" href="/reviews">Open consultant review queue</Link>}
      </div>
      {error && (
        <div role="alert" className="p-4 border border-red-300 text-red-800">
          {error}
        </div>
      )}
      <form
        className="bg-white border rounded-md p-5 space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!file) return
          const uploadForm = e.currentTarget
          void action('upload', async () => {
            const body = new FormData()
            body.append('documentType', type)
            body.append('file', file)
            await api.post('/documents/upload', body, {
              headers: { 'Content-Type': 'multipart/form-data' },
            })
            setFile(null)
            uploadForm.reset()
          })
        }}
      >
        <h2>Upload a document</h2>
        <p>
          PDF, JPG or PNG. Maximum 10 MB; PDF maximum 5 pages. Use separate
          uploads for separate documents. English printed documents are the
          first prototype target.
        </p>
        <label className="block">
          Document category
          <select
            className="block border p-3 w-full"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          Scanned file
          <input
            className="block border p-3 w-full"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            required
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </label>
        <button
          className="border rounded p-3 bg-slate-900 text-white"
          disabled={!!busy || !file || file.size > 10 * 1024 * 1024}
        >
          {busy === 'upload' ? 'Uploading…' : 'Upload privately'}
        </button>
        {file && file.size > 10 * 1024 * 1024 && (
          <p role="alert">Choose a file smaller than 10 MB.</p>
        )}
      </form>
      <section className="space-y-3" aria-busy={loading || !!busy}>
        <h2>Your documents</h2>
        {loading ? (
          <p>Loading documents…</p>
        ) : docs.length === 0 ? (
          <p>No documents uploaded yet.</p>
        ) : (
          docs.map((doc) => (
            <article
              key={doc.id}
              className="bg-white border rounded-md p-5 space-y-3"
            >
              <h3>{doc.title}</h3>
              <p>
                {doc.originalFileName ||
                  'Checklist item — upload a file to begin'}
              </p>
              <p>
                Status:{' '}
                {reviewLabels[doc.verificationReport?.stage || ''] || doc.verificationReport?.stage?.replaceAll('_', ' ') ||
                  doc.status.replaceAll('_', ' ')}
              </p>
              <p>{documentNextAction(doc.verificationReport?.stage)}</p>
              {jobs.filter(j=>j.documentId===doc.id).slice(0,1).map(j=><p key={j.id} role="status">Extraction job: {j.status} · attempts {j.attempts}{j.errorCode?` · ${j.errorCode}`:''}. {j.status==='pending'?'Your file is saved. Processing will continue in the background.':''}</p>)}
              {doc.verificationReport?.latestDecision && <div className="review-reason"><strong>Consultant feedback</strong><p>{doc.verificationReport.latestDecision.reason}</p><small>{doc.verificationReport.latestDecision.reviewerName} · {new Date(doc.verificationReport.latestDecision.reviewedAt).toLocaleString()}</small></div>}
              {doc.verificationReport?.error && (
                <p role="alert">{doc.verificationReport.error}</p>
              )}
              <div className="flex flex-wrap gap-3">
                {doc.originalFileName && (
                  <>
                    <button
                      disabled={!!busy || jobs.some(j=>j.documentId===doc.id&&['pending','processing'].includes(j.status)) || ['review_requested','accepted','processing'].includes(doc.verificationReport?.stage || '')}
                      className="border p-3 rounded"
                      onClick={() =>
                        void action(doc.id, async () => {
                          await api.post(
                            `/documents/${doc.id}/extract`,
                            {},
                            { timeout: 140000 },
                          )
                          setSelected(null)
                        })
                      }
                    >
                      {busy === doc.id ? 'Processing…' : 'Extract / retry'}
                    </button>
                    <button
                      disabled={!!busy}
                      className="border p-3 rounded"
                      onClick={() =>
                        void action('download', async () => {
                          const response = await api.get(
                            `/documents/${doc.id}/file`,
                            { responseType: 'blob' },
                          )
                          const url = URL.createObjectURL(response.data)
                          const a = document.createElement('a')
                          a.href = url
                          a.download = doc.originalFileName
                          a.click()
                          setTimeout(() => URL.revokeObjectURL(url), 1000)
                        })
                      }
                    >
                      Download original
                    </button>
                    <button className="border p-3 rounded" disabled={!!busy} onClick={()=>void action('report',async()=>{
                      const response=await api.get(`/documents/${doc.id}/report`,{responseType:'blob'})
                      const url=URL.createObjectURL(response.data)
                      const anchor=document.createElement('a');anchor.href=url;anchor.download=`AbroadOS-report-${doc.id}.html`;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
                    })}>Download preparation report</button>
                  </>
                )}
                {doc.verificationReport?.rawText !== undefined && (
                  <button
                    className="border p-3 rounded"
                    onClick={() => review(doc)}
                  >
                    Review extraction
                  </button>
                )}
                <button
                  disabled={!!busy}
                  className="border p-3 rounded"
                  onClick={() => {
                    if (
                      window.confirm(
                        'Remove this document and delete its stored file? Review history is retained for audit.',
                      )
                    )
                      void action('delete', async () => {
                        await api.delete(`/documents/${doc.id}`)
                        if (selected?.id === doc.id) setSelected(null)
                      })
                  }}
                >
                  Delete
                </button>
              </div>
            </article>
          ))
        )}
      </section>
      {selected && (
        <section className="bg-white border rounded-md p-5 space-y-4">
          <h2>Review: {selected.title}</h2>
          <p>{documentNextAction(selected.verificationReport?.stage)}</p>
          <EvidenceChecks checks={selected.verificationReport?.checks}/>
          {selected.originalFileName && <DocumentOriginal key={selected.id} endpoint={`/documents/${selected.id}/file`} filename={selected.originalFileName}/>}
          <p>
            Provider: {selected.verificationReport?.provider}; pages:{' '}
            {selected.verificationReport?.pageCount}. OCR confidence is
            text-recognition confidence, not authenticity.
          </p>
          <ul>
            {selected.verificationReport?.findings?.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
          <details>
            <summary>Read extracted text</summary>
            <pre className="whitespace-pre-wrap max-h-96 overflow-auto p-3">
              {selected.verificationReport?.rawText || 'No readable text'}
            </pre>
          </details>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              void action('confirm', async () => {
                const response = await api.post(
                  `/documents/${selected.id}/confirm`,
                  { fields },
                )
                review(response.data)
              })
            }}
          >
            {['name', 'dateOfBirth', 'passportNumber', 'marks'].map((key) => (
              <label key={key} className="block">
                {key.replace(/([A-Z])/g, ' $1')}
                <input
                  className="block border p-3 w-full"
                  value={fields[key] || ''}
                  maxLength={150}
                  readOnly={!['awaiting_confirmation','correction_required'].includes(selected.verificationReport?.stage || '')}
                  required={key === 'name'}
                  onChange={(e) =>
                    setFields({ ...fields, [key]: e.target.value })
                  }
                />
              </label>
            ))}
            <p>
              Confirm only information visible on the document. Corrections are
              stored separately from OCR output. Once submitted, these details are locked until a consultant requests corrections. Review outcomes appear here; email notifications are not yet enabled.
            </p>
            <button
              disabled={
                !!busy ||
                !['awaiting_confirmation', 'correction_required'].includes(
                  selected.verificationReport?.stage || '',
                )
              }
              className="border p-3 rounded"
            >
              Confirm details & request review
            </button>
            <button
              type="button"
              className="border p-3 ml-3 rounded"
              onClick={() => setSelected(null)}
            >
              Close
            </button>
          </form>
          {historyError ? <p role="alert">{historyError}</p> : <ReviewHistory events={history}/>}
        </section>
      )}
    </div>
  )
}
