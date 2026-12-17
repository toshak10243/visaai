'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Logo } from '@/components/logo'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'
export default function DocumentUploadPage() {
  const { user, isInitialized, fetchMe } = useAuthStore(),
    [token, setToken] = useState(''),
    [request, setRequest] = useState<{
      label: string
      instructions: string
      expiresAt: string
    } | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(0),
    [document, setDocument] = useState('')
  useEffect(() => {
    const t = window.location.hash.slice(1)
    window.history.replaceState(null, '', '/document-upload')
    if (t) queueMicrotask(() => setToken(t))
  }, [])
  useEffect(() => {
    if (user && token)
      void api
        .post('/document-workflow/links/inspect', { token })
        .then((r) => setRequest(r.data))
        .catch((e) => setError(apiErrorMessage(e, 'This upload link is unavailable.')))
  }, [user, token])
  return (
    <main className="private-upload-page">
      <Logo size={36} />
      <h1>Private document upload</h1>
      <p>
        Only the intended signed-in student can use this expiring link. Files enter the existing
        security scan and encrypted vault.
      </p>
      {!isInitialized ? (
        <p role="status">Loading your account...</p>
      ) : !user ? (
        <section>
          <p>
            Sign in with the intended account in another tab, then return here and refresh your
            account status.
          </p>
          <Link className="ws-button" href="/login" target="_blank" rel="noopener noreferrer">
            Sign in
          </Link>
          <button className="ws-button secondary" type="button" onClick={() => void fetchMe()}>
            Refresh account status
          </button>
        </section>
      ) : !token && !document ? (
        <p role="alert">
          Reopen the private link from your email or request a new link in Support.
        </p>
      ) : null}
      {error && <p role="alert">{error}</p>}
      {request && !document && (
        <section>
          <h2>{request.label}</h2>
          <p>{request.instructions}</p>
          <p>Link expires: {new Date(request.expiresAt).toLocaleString()}</p>
          <form
            className="support-form"
            onSubmit={async (e) => {
              e.preventDefault()
              const body = new FormData(e.currentTarget)
              body.append('token', token)
              setBusy(true)
              setError('')
              try {
                const r = await api.post('/document-workflow/links/upload', body, {
                  onUploadProgress: (e) =>
                    setProgress(e.total ? Math.round((e.loaded / e.total) * 100) : 0),
                })
                setDocument(r.data.documentId)
                setToken('')
              } catch (err) {
                setError(apiErrorMessage(err, 'Upload failed. Refresh the request or retry.'))
              } finally {
                setBusy(false)
              }
            }}
          >
            <label>
              Document file
              <input
                name="file"
                type="file"
                required
                accept=".pdf,.png,.jpg,.jpeg,.docx"
                disabled={busy}
              />
            </label>
            <label className="support-consent">
              <input name="autoExtract" value="true" type="checkbox" />
              Request local OCR after security release. I will review and confirm the extracted
              information.
            </label>
            <button className="ws-button" type="submit" disabled={busy}>
              {busy ? 'Uploading ' + progress + '%' : 'Upload document securely'}
            </button>
          </form>
        </section>
      )}
      {document && (
        <section role="status">
          <h2>Upload received</h2>
          <p>
            Security scanning is pending. This does not confirm document authenticity or extracted
            information.
          </p>
          <Link className="ws-button" href={'/documents/' + document + '/review'}>
            Open document and review status
          </Link>
          <Link className="ws-button secondary" href="/documents">
            Open private vault
          </Link>
        </section>
      )}
      <p>
        <Link href="/support">Document requests and expert support</Link>
      </p>
    </main>
  )
}
