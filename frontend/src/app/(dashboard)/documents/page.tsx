'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'
import { PlanningChecklist } from '@/components/documents/PlanningChecklist'
import { DocumentOriginal } from '@/components/documents/DocumentOriginal'
type TypeInfo = { id: string; label: string; category: string }
type Version = {
  id: string
  version_number: number
  original_name: string
  mime: string
  bytes: number
  state: string
  scan_result: string | null
  error_code: string | null
  created_at: string
  page_count: number | null
  processing_status: string
  review_status: string
  purged_at: string | null
}
type Doc = {
  processingStatus?: string
  reviewStatus?: string
  id: string
  title: string
  documentType: string
  category: string
  fileRevision: number
  currentVersionId: string | null
  pendingVersionId: string | null
  storageState: string
  scanResult: string | null
  originalFileName: string | null
  bytes: number
  updatedAt: string
  versions?: Version[]
  versionNextCursor?: number | null
}
type Summary = {
  total: number
  ready: number
  checking: number
  attention: number
  storedBytes: number
  quotaBytes: number
  maxFileBytes: number
  maxBatchFiles: number
  scannerBypass: boolean
}
type Checklist = {
  label: string
  country: string
  items: { type: string; label: string; requirement: string; status: string; disposition: string }[]
}
type UploadItem = {
  id: string
  file: File
  type: string
  status: string
  progress: number
  error: string
  replaceId?: string
  revision?: number
}
const size = (n: number) =>
  n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB'
const stateLabel = (s: string) =>
  (
    ({
      QUARANTINED: 'Awaiting security checks',
      SCANNING: 'Security checks running',
      READY: 'Ready for use',
      REJECTED: 'File rejected',
      SCAN_FAILED: 'Security checks unavailable',
      LEGACY: 'Earlier upload - review security status',
    }) as Record<string, string>
  )[s] || s
const stateTone = (s: string) =>
  s === 'READY' ? 'success' : s === 'REJECTED' ? 'error' : ['SCAN_FAILED', 'LEGACY'].includes(s) ? 'warning' : 'info'
const sentence = (value: string) => value.charAt(0) + value.slice(1).toLowerCase().replaceAll('_', ' ')
export default function DocumentsPage() {
  const user = useAuthStore((s) => s.user)
  const [types, setTypes] = useState<TypeInfo[]>([]),
    [items, setItems] = useState<Doc[]>([]),
    [summary, setSummary] = useState<Summary | null>(null),
    [checklist, setChecklist] = useState<Checklist | null>(null)
  const [search, setSearch] = useState(''),
    [query, setQuery] = useState(''),
    [filter, setFilter] = useState(''),
    [state, setState] = useState(''),
    [sort, setSort] = useState('newest'),
    [page, setPage] = useState(1),
    [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [chosenType, setChosenType] = useState(''),
    [uploads, setUploads] = useState<UploadItem[]>([]),
    [uploading, setUploading] = useState(false)
  const [autoExtract, setAutoExtract] = useState(true)
  const [selected, setSelected] = useState<Doc | null>(null),
    [detailError, setDetailError] = useState(''),
    [detailLoading, setDetailLoading] = useState(false),
    [preview, setPreview] = useState<Version | null>(null)
  const dialog = useRef<HTMLDialogElement>(null),
    input = useRef<HTMLInputElement>(null),
    replacementInput = useRef<HTMLInputElement>(null),
    controllers = useRef(new Map<string, AbortController>())
  const requestNumber = useRef(0)
  const [associations, setAssociations] = useState<{ kind: string; id: string; label: string }[]>(
      []
    ),
    [association, setAssociation] = useState('')
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    const active = controllers.current
    return () => {
      mounted.current = false
      for (const c of active.values()) c.abort()
    }
  }, [])
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search)
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [search])
  const load = useCallback(() => {
    const request = ++requestNumber.current
    return Promise.all([
      api.get<{ items: Doc[]; total: number }>('/documents/library', {
        params: {
          page,
          limit: 20,
          search: query || undefined,
          type: filter || undefined,
          state: state || undefined,
          sort,
        },
      }),
      api.get<Summary>('/documents/vault-summary'),
      api.get<Checklist>('/documents/planning-checklist'),
    ])
      .then(([library, stats, planning]) => {
        if (!mounted.current || request !== requestNumber.current) return
        setItems(library.data.items)
        setTotal(library.data.total)
        setSummary(stats.data)
        setChecklist(planning.data)
        setError('')
      })
      .catch((e) => {
        if (mounted.current)
          setError(apiErrorMessage(e, 'Could not load your vault. Retry when connected.'))
      })
      .finally(() => {
        if (mounted.current) setLoading(false)
      })
  }, [page, query, filter, state, sort])
  useEffect(() => {
    void load()
  }, [load])
  useEffect(() => {
    void api
      .get<TypeInfo[]>('/documents/types')
      .then((r) => setTypes(r.data))
      .catch(() => setError('Could not load document types. Refresh to retry.'))
  }, [])
  const pending = items.some((d) => ['QUARANTINED', 'SCANNING'].includes(d.storageState))
  useEffect(() => {
    if (!pending) return
    const timer = setInterval(() => void load(), 5000)
    return () => clearInterval(timer)
  }, [pending, load])
  const update = (id: string, patch: Partial<UploadItem>) => {
    if (mounted.current)
      setUploads((previous) =>
        previous.map((item) => (item.id === id ? { ...item, ...patch } : item))
      )
  }
  function addFiles(files: File[], replace?: Doc) {
    if (uploading) {
      setError('Wait for the current upload batch to finish or cancel it before adding files.')
      return
    }
    if (files.length + (replace ? 0 : uploads.length) > 10) {
      setError(
        'Choose up to 10 files per upload batch. Clear completed files before starting another batch.'
      )
      return
    }
    if (!replace && !chosenType) {
      setError('First choose what you are uploading, then add the file.')
      return
    }
    const limit = summary?.maxFileBytes || 25 * 1024 * 1024
    const next = files.map((file) => ({
      id: crypto.randomUUID(),
      file,
      type: replace?.documentType || chosenType,
      status: file.size > limit ? 'failed' : 'queued',
      progress: 0,
      error: file.size > limit ? 'File exceeds ' + size(limit) : '',
      ...(replace ? { replaceId: replace.id, revision: replace.fileRevision } : {}),
    }))
    setUploads((previous) =>
      replace
        ? [...previous.filter((u) => u.status === 'uploading'), ...next]
        : [...previous, ...next]
    )
    input.current?.focus()
  }
  async function upload() {
    if (uploading) return
    setUploading(true)
    try {
      for (const item of uploads.filter((u) =>
        ['queued', 'failed', 'cancelled'].includes(u.status)
      )) {
        const controller = new AbortController()
        controllers.current.set(item.id, controller)
        update(item.id, { status: 'uploading', error: '', progress: 0 })
        try {
          const body = new FormData()
          body.append('file', item.file)
          body.append('documentType', item.type)
          body.append('uploadId', item.id)
          body.append('autoExtract', String(autoExtract))
          if (association) {
            const [kind, id] = association.split(':')
            body.append('associationKind', kind)
            body.append('associationId', id)
          }
          if (item.replaceId) body.append('expectedRevision', String(item.revision))
          const response = await api.post<Doc & { duplicate?: boolean }>(
            item.replaceId ? '/documents/' + item.replaceId + '/replace' : '/documents/upload',
            body,
            {
              signal: controller.signal,
              timeout: 90000,
              onUploadProgress: (e) =>
                update(item.id, { progress: e.total ? Math.round((e.loaded / e.total) * 100) : 0 }),
            }
          )
          update(item.id, {
            status: response.data.duplicate ? 'already saved' : 'saved - security checks pending',
            progress: 100,
          })
          await load()
        } catch (cause) {
          update(item.id, {
            status: controller.signal.aborted ? 'cancelled' : 'failed',
            error: controller.signal.aborted
              ? 'Upload cancelled. If the server already saved it, retry will reuse that upload.'
              : apiErrorMessage(cause, 'Upload failed. Retry this file when connected.'),
          })
        } finally {
          controllers.current.delete(item.id)
        }
      }
    } finally {
      if (mounted.current) setUploading(false)
    }
  }
  async function open(doc: Doc) {
    setSelected(doc)
    setPreview(null)
    setDetailError('')
    setDetailLoading(true)
    dialog.current?.showModal()
    try {
      const r = await api.get<Doc>('/documents/' + doc.id + '/details')
      setSelected(r.data)
    } catch (e) {
      setDetailError(apiErrorMessage(e, 'Could not load document details.'))
    } finally {
      setDetailLoading(false)
    }
  }
  async function download(doc: Doc, v: Version) {
    try {
      const r = await api.get<Blob>('/documents/' + doc.id + '/versions/' + v.id + '/file', {
        responseType: 'blob',
      })
      const url = URL.createObjectURL(r.data)
      const a = document.createElement('a')
      a.href = url
      a.download = v.original_name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      setDetailError(
        apiErrorMessage(e, 'Download unavailable. Security checks must release the file first.')
      )
    }
  }
  async function remove(doc: Doc) {
    if (
      !window.confirm(
        'Delete this document and all its versions? Access will stop immediately; physical cleanup follows the configured retention period.'
      )
    )
      return
    try {
      await api.delete('/documents/' + doc.id + '/vault', { data: { revision: doc.fileRevision } })
      dialog.current?.close()
      setSelected(null)
      await load()
    } catch (e) {
      setDetailError(apiErrorMessage(e, 'Could not delete. Reload the document and retry.'))
    }
  }
  async function retry(doc: Doc, v: Version) {
    try {
      await api.post('/documents/' + doc.id + '/versions/' + v.id + '/retry')
      await open(doc)
      await load()
    } catch (e) {
      setDetailError(apiErrorMessage(e, 'Could not retry security checks.'))
    }
  }
  async function disposition(type: string, value: string) {
    try {
      const r = await api.post<Checklist>('/documents/planning-checklist/' + type, {
        disposition: value,
      })
      setChecklist(r.data)
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not save checklist preference.'))
    }
  }
  async function older(doc: Doc) {
    try {
      const r = await api.get<{ items: Version[]; nextCursor: number | null }>(
        '/documents/' + doc.id + '/versions',
        { params: { before: doc.versionNextCursor } }
      )
      setSelected((previous) =>
        previous?.id === doc.id && previous.versionNextCursor === doc.versionNextCursor
          ? {
              ...previous,
              versions: [...(previous.versions || []), ...r.data.items],
              versionNextCursor: r.data.nextCursor,
            }
          : previous
      )
    } catch (e) {
      setDetailError(apiErrorMessage(e, 'Could not load earlier versions.'))
    }
  }
  const categories = [...new Set(types.map((t) => t.category))]
  const options = categories.map((c) => (
    <optgroup key={c} label={c}>
      {types
        .filter((t) => t.category === c)
        .map((t) => (
          <option key={t.id} value={t.id}>
            {t.label}
          </option>
        ))}
    </optgroup>
  ))
  return (
    <div className="workspace-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">PRIVATE DOCUMENT VAULT</p>
          <h1>Your documents</h1>
          <p>
            Upload a document, let us read it, then check the details. A passed security check does
            not prove a document is genuine.
          </p>
        </div>
        <div className="button-row">
          <Link href="/documents/preparation" className="ws-button secondary">
            OCR & review workspace
          </Link>
          <button
            className="ws-button"
            onClick={() => input.current?.click()}
            disabled={user?.role !== 'student'}
          >
            Upload documents
          </button>
        </div>
      </header>
      {summary && (
        <>
          <section className="workspace-panel overview-strip" aria-label="Vault summary">
            {[
              ['Active documents', summary.total],
              ['Ready for use', summary.ready],
              ['Security checks', summary.checking],
              ['Need attention', summary.attention],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </section>
          <p className="ws-muted">
            Stored versions: {size(summary.storedBytes)} of {size(summary.quotaBytes)}. Engineering
            limits are separate from commercial plan allowances.
          </p>
          {summary.scannerBypass && (
            <div className="workspace-alert" role="alert">
              Development-only unscanned mode is explicitly enabled. Files released in this mode
              have not passed a live antivirus scan.
            </div>
          )}
        </>
      )}
      <ol className="doc-steps" aria-label="How it works">
        <li><span aria-hidden="true">1</span>Choose the type and upload</li>
        <li><span aria-hidden="true">2</span>We scan and read it</li>
        <li><span aria-hidden="true">3</span>You check and confirm</li>
      </ol>
      <section className="workspace-panel">
        <h2>Upload documents</h2>
        <p className="ws-muted">
          PDF, JPG/JPEG, PNG or DOCX. Up to {size(summary?.maxFileBytes || 25 * 1024 * 1024)} per
          file, 10 files per batch. Uploads are private and remain quarantined until configured
          security checks pass.
        </p>
        <div className="ws-field">
          <label htmlFor="vault-upload-type">What are you uploading?</label>
          <select
            id="vault-upload-type"
            value={chosenType}
            onChange={(e) => {
              setChosenType(e.target.value)
              setError('')
            }}
          >
            <option value="">Choose document type</option>
            {options}
          </select>
        </div>
        <div
          className="vault-drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            if (user?.role === 'student') addFiles(Array.from(e.dataTransfer.files))
          }}
        >
          <label htmlFor="vault-file-input">Drag files here, or choose them from your device</label>
          <p className="ws-muted">A flat, well-lit and complete page is read most accurately.</p>
          <input
            ref={input}
            id="vault-file-input"
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,.docx"
            disabled={uploading || user?.role !== 'student'}
            onChange={(e) => {
              addFiles(Array.from(e.target.files || []))
              e.target.value = ''
            }}
          />
        </div>
        <label className="ws-checkbox-row">
          <input type="checkbox" checked={autoExtract} disabled={uploading} onChange={event=>setAutoExtract(event.target.checked)} />
          Automatically extract information after the security scan. Local processing only; usage limits apply. You must review and confirm the results.
        </label>
        {uploads.length > 0 && (
          <div className="ws-field">
            <label htmlFor="vault-association">Optional profile association for queued files</label>
            <button
              className="ws-text-button"
              onClick={() =>
                void api
                  .get<typeof associations>('/documents/profile-associations')
                  .then((r) => setAssociations(r.data))
                  .catch((e) =>
                    setError(apiErrorMessage(e, 'Could not load profile associations.'))
                  )
              }
            >
              Load my education, language and experience records
            </button>
            <select
              id="vault-association"
              value={association}
              disabled={uploading}
              onChange={(e) => setAssociation(e.target.value)}
            >
              <option value="">No association</option>
              {associations.map((a) => (
                <option key={a.kind + ':' + a.id} value={a.kind + ':' + a.id}>
                  {a.kind} - {a.label}
                </option>
              ))}
            </select>
          </div>
        )}
        {uploads.length > 0 && (
          <div className="vault-upload-list">
            {uploads.map((item) => (
              <div className="vault-upload-row" key={item.id}>
                <div>
                  <strong>{item.file.name}</strong>
                  <p>
                    {size(item.file.size)} - {item.status}
                    {item.replaceId ? ' - replacement' : ''}
                  </p>
                  <label className="sr-only" htmlFor={'type-' + item.id}>
                    Type for {item.file.name}
                  </label>
                  <select
                    id={'type-' + item.id}
                    value={item.type}
                    disabled={uploading || Boolean(item.replaceId)}
                    onChange={(e) => update(item.id, { type: e.target.value })}
                  >
                    {options}
                  </select>
                  {item.error && (
                    <p className="field-error" role="alert">
                      {item.error}
                    </p>
                  )}
                </div>
                <div>
                  <progress
                    value={item.progress}
                    max={100}
                    aria-label={'Upload progress for ' + item.file.name}
                  />
                  {item.status === 'uploading' && (
                    <button
                      className="ws-text-button"
                      onClick={() => controllers.current.get(item.id)?.abort()}
                    >
                      Cancel upload
                    </button>
                  )}
                </div>
              </div>
            ))}
            <div className="button-row">
              <button
                className="ws-button"
                disabled={
                  uploading ||
                  !uploads.some((u) => ['queued', 'failed', 'cancelled'].includes(u.status))
                }
                onClick={() => void upload()}
              >
                {uploading ? 'Uploading...' : 'Upload files'}
              </button>
              <button
                className="ws-button secondary"
                disabled={uploading}
                onClick={() => setUploads([])}
              >
                Clear batch
              </button>
            </div>
          </div>
        )}
      </section>
      {error && (
        <div className="workspace-alert" role="alert">
          <p>{error}</p>
          <button className="ws-button secondary" onClick={() => void load()}>
            Retry library
          </button>
        </div>
      )}
      <section className="workspace-panel">
        <div className="section-row">
          <h2>Document library</h2>
          <span className="ws-muted">{total} active documents</span>
        </div>
        <div className="ws-form-grid vault-filters">
          <div className="ws-field">
            <label htmlFor="vault-search">Search titles</label>
            <input
              id="vault-search"
              type="search"
              value={search}
              maxLength={100}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="ws-field">
            <label htmlFor="vault-type">Document type</label>
            <select
              id="vault-type"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">All types</option>
              {options}
            </select>
          </div>
          <div className="ws-field">
            <label htmlFor="vault-state">Security status</label>
            <select
              id="vault-state"
              value={state}
              onChange={(e) => {
                setState(e.target.value)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              {['QUARANTINED', 'SCANNING', 'READY', 'REJECTED', 'SCAN_FAILED', 'LEGACY'].map(
                (s) => (
                  <option key={s} value={s}>
                    {stateLabel(s)}
                  </option>
                )
              )}
            </select>
          </div>
          <div className="ws-field">
            <label htmlFor="vault-sort">Sort by</label>
            <select
              id="vault-sort"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value)
                setPage(1)
              }}
            >
              <option value="newest">Recently updated</option>
              <option value="oldest">Oldest update first</option>
            </select>
          </div>
        </div>
        {loading ? (
          <p role="status">Loading your private library...</p>
        ) : items.length === 0 ? (
          <div className="workspace-empty">
            <h3>{query || filter || state ? 'No matching documents' : 'Your vault is ready'}</h3>
            <p>
              Upload only the documents relevant to your plans. You do not need every document type.
            </p>
          </div>
        ) : (
          <div className="vault-table-wrap" role="region" aria-label="Your document list" tabIndex={0}>
            <table className="vault-table">
              <caption className="sr-only">Your private document library</caption>
              <thead>
                <tr>
                  <th scope="col">Document</th>
                  <th scope="col">Category</th>
                  <th scope="col">Security status</th>
                  <th scope="col">Processing & review</th>
                  <th scope="col">Updated</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((doc) => (
                  <tr key={doc.id}>
                    <td>
                      <strong>{doc.title}</strong>
                      <small>
                        {doc.originalFileName || 'Earlier document'}{' '}
                        {doc.bytes ? ' - ' + size(Number(doc.bytes)) : ''}
                      </small>
                    </td>
                    <td>{doc.category}</td>
                    <td>
                      <span className={`doc-badge ${stateTone(doc.storageState)}`}>{stateLabel(doc.storageState)}</span>
                      {doc.scanResult === 'development_unscanned' && (
                        <small>Not antivirus scanned</small>
                      )}
                      {doc.currentVersionId && doc.pendingVersionId && (
                        <small>Previous released version retained</small>
                      )}
                    </td>
                    <td>
                      {sentence(doc.processingStatus || 'NOT_REQUESTED')}
                      <small>{sentence(doc.reviewStatus || 'NOT_REVIEWED')}</small>
                    </td>
                    <td>{new Date(doc.updatedAt).toLocaleDateString()}</td>
                    <td>
                      <div className="doc-row-actions">
                        <Link className="ws-button" href={`/documents/${doc.id}/review`}>
                          Check details
                        </Link>
                        <button
                          className="ws-button secondary"
                          onClick={() => void open(doc)}
                          aria-label={'Open file and versions for ' + doc.title}
                        >
                          File & versions
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <nav className="button-row vault-pagination" aria-label="Document pages">
          <button
            className="ws-button secondary"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </button>
          <span>
            Page {page} of {Math.max(1, Math.ceil(total / 20))}
          </span>
          <button
            className="ws-button secondary"
            disabled={page * 20 >= total}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </nav>
      </section>
      {checklist && (
        <PlanningChecklist
          data={checklist}
          onChange={(type, value) => void disposition(type, value)}
        />
      )}
      <dialog
        ref={dialog}
        className="vault-dialog"
        aria-labelledby="vault-details-title"
        onClose={() => {
          setPreview(null)
          setDetailError('')
        }}
      >
        <div className="section-row">
          <h2 id="vault-details-title">{selected?.title || 'Document details'}</h2>
          <button className="ws-button secondary" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
        {detailLoading ? (
          <p role="status">Loading document details...</p>
        ) : (
          selected && (
            <>
              <p className="ws-muted">
                {selected.category} - File revision {selected.fileRevision}. Readiness describes
                storage security only.
              </p>
              <div className="button-row">
                <button
                  className="ws-button secondary"
                  disabled={uploading}
                  onClick={() => replacementInput.current?.click()}
                >
                  Replace document
                </button>
                <button className="ws-text-button" onClick={() => void open(selected)}>
                  Refresh status
                </button>
                <button className="ws-text-button" onClick={() => void remove(selected)}>
                  Delete document
                </button>
              </div>
              <input
                ref={replacementInput}
                type="file"
                className="sr-only"
                accept=".pdf,.jpg,.jpeg,.png,.docx"
                aria-label="Choose replacement document"
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    addFiles([e.target.files[0]], selected)
                    dialog.current?.close()
                  }
                  e.target.value = ''
                }}
              />
              {detailError && (
                <p className="field-error" role="alert">
                  {detailError}
                </p>
              )}
              <h3>Version history</h3>
              {(selected.versions || []).length === 0 && (
                <p>
                  Earlier upload. Existing preparation and review tools are preserved in the OCR &
                  review workspace; security release may require a rescan.
                </p>
              )}
              {selected.versions?.map((v) => (
                <section className="vault-version" key={v.id}>
                  <h4>
                    Version {v.version_number}
                    {selected.currentVersionId === v.id ? ' - current' : ''}
                  </h4>
                  <p>
                    {v.original_name} - {size(Number(v.bytes))} - {stateLabel(v.state)}
                  </p>
                  <p className="ws-muted">
                    {new Date(v.created_at).toLocaleString()}
                    {v.scan_result === 'development_unscanned'
                      ? ' - Development only: not antivirus scanned'
                      : ''}
                  </p>
                  {v.error_code && (
                    <p className="field-error">
                      {v.state === 'REJECTED'
                        ? 'This file did not satisfy configured security checks. Upload a supported, readable original.'
                        : 'Security checks could not complete. The file remains inaccessible; retry when the service is available.'}
                    </p>
                  )}
                  <div className="button-row">
                    {v.state === 'READY' && !v.purged_at && (
                      <>
                        <button
                          className="ws-button secondary"
                          onClick={() => void download(selected, v)}
                        >
                          Download version {v.version_number}
                        </button>
                        {v.mime !==
                          'application/vnd.openxmlformats-officedocument.wordprocessingml.document' && (
                          <button className="ws-text-button" onClick={() => setPreview(v)}>
                            Preview
                          </button>
                        )}
                      </>
                    )}
                    {v.state === 'SCAN_FAILED' && !v.purged_at && (
                      <button
                        className="ws-button secondary"
                        onClick={() => void retry(selected, v)}
                      >
                        Retry security checks
                      </button>
                    )}
                  </div>
                </section>
              ))}
              {selected.versionNextCursor && (
                <button className="ws-button secondary" onClick={() => void older(selected)}>
                  Load earlier versions
                </button>
              )}
              {preview && (
                <DocumentOriginal
                  key={preview.id}
                  endpoint={'/documents/' + selected.id + '/versions/' + preview.id + '/preview'}
                  filename={preview.original_name}
                  pdfPageEndpoint={`/documents/${selected.id}/versions/${preview.id}/page`}
                />
              )}
            </>
          )
        )}
      </dialog>
    </div>
  )
}
