'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'

type Report = {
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
  const [docs, setDocs] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [type, setType] = useState('passport')
  const [file, setFile] = useState<File | null>(null)
  const [selected, setSelected] = useState<Document | null>(null)
  const [fields, setFields] = useState<Record<string, string>>({})
  function load() {
    return api
      .get('/documents/my-docs')
      .then((r) => setDocs(r.data))
      .catch((e) => setError(message(e)))
      .finally(() => setLoading(false))
  }
  useEffect(() => {
    void load()
  }, [])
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
    setSelected(doc)
    setFields(
      doc.verificationReport?.confirmedFields ||
        doc.verificationReport?.fields ||
        {},
    )
  }
  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">DOCUMENT PREPARATION</p>
        <h1>Document extraction & review</h1>
        <p>
          Upload a clear scan, extract its text, then check the details. Every
          document requires consultant review. This prototype does not certify
          authenticity or visa eligibility.
        </p>
        <Link href="/checklist">View preparation checklist</Link>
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
                {doc.verificationReport?.stage?.replaceAll('_', ' ') ||
                  doc.status.replaceAll('_', ' ')}
              </p>
              {doc.verificationReport?.error && (
                <p role="alert">{doc.verificationReport.error}</p>
              )}
              <div className="flex flex-wrap gap-3">
                {doc.originalFileName && (
                  <>
                    <button
                      disabled={!!busy}
                      className="border p-3 rounded"
                      onClick={() =>
                        void action(doc.id, async () => {
                          await api.post(
                            `/documents/${doc.id}/verify`,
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
                        'Delete this document and its stored file?',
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
                  required={key === 'name'}
                  onChange={(e) =>
                    setFields({ ...fields, [key]: e.target.value })
                  }
                />
              </label>
            ))}
            <p>
              Confirm only information visible on the document. Corrections are
              stored separately from OCR output. Review is requested in the
              database; consultant assignment/notification is not yet enabled.
            </p>
            <button
              disabled={
                !!busy ||
                !['awaiting_confirmation', 'review_requested'].includes(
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
        </section>
      )}
    </div>
  )
}
