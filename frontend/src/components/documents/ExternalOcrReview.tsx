'use client'
import { useEffect, useState } from 'react'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'

type Suggestion = {
  model: string
  fields: {
    key: string
    original: string
    quote: string
    evidence?: string
    imageReference?: { page: number; bbox: number[][] }
  }[]
  reviewRequired: true
}
export function ExternalOcrReview({
  documentId,
  resultId,
  current,
  onCandidate,
}: {
  documentId: string
  resultId: string
  current: boolean
  onCandidate: (key: string, value: string) => void
}) {
  const [available, setAvailable] = useState(false),
    [consent, setConsent] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [suggestions, setSuggestions] = useState<Suggestion[]>([])
  useEffect(() => {
    let active = true
    Promise.all([
      api.get(`/documents/${documentId}/ai-status`),
      api.get(`/documents/${documentId}/extractions/${resultId}/ai-suggestions`),
    ])
      .then(([status, saved]) => {
        if (active) {
          setAvailable(status.data.available)
          setSuggestions(saved.data)
        }
      })
      .catch(() => {
        if (active) setAvailable(false)
      })
    return () => {
      active = false
    }
  }, [documentId, resultId])
  async function request() {
    setBusy(true)
    setMessage('')
    try {
      const accepted = await api.post(`/documents/${documentId}/ai-consent`, {
        acknowledgeExternalProcessing: true,
      })
      await api.post(`/documents/${documentId}/extractions/${resultId}/ai-suggestions`, {
        consentReference: accepted.data.reference,
        requestId: crypto.randomUUID(),
      })
      setSuggestions(
        (await api.get(`/documents/${documentId}/extractions/${resultId}/ai-suggestions`)).data
      )
      setMessage('Additional readings saved. Compare the source before using a value.')
    } catch (error) {
      setMessage(
        apiErrorMessage(error, 'Additional processing unavailable. Local review remains available.')
      )
    } finally {
      setBusy(false)
    }
  }
  async function revoke() {
    setBusy(true)
    try {
      await api.post(`/documents/${documentId}/ai-consent/revoke`)
      setConsent(false)
      setMessage(
        'Permission withdrawn for future requests. Processing already sent cannot be recalled.'
      )
    } catch (error) {
      setMessage(apiErrorMessage(error, 'Could not withdraw permission.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section aria-label="Optional additional extraction">
      <h3>Additional document readings</h3>
      <p>
        Local review is always available. External suggestions never confirm authenticity or update
        your profile automatically.
      </p>
      {available && current ? (
        <>
          <p>
            Authorized synthetic testing only. Selected excerpts and an available small image crop
            will be sent to Google Gemini. Permission expires after one hour and applies to this
            version.
          </p>
          <label>
            <input
              type="checkbox"
              checked={consent}
              disabled={busy}
              onChange={(event) => setConsent(event.target.checked)}
            />{' '}
            I authorize external processing of this synthetic specimen for extraction suggestions.
          </label>
          <div className="button-row">
            <button type="button" disabled={!consent || busy} onClick={request}>
              {busy ? 'Processing…' : 'Request additional readings'}
            </button>
            <button type="button" disabled={busy} onClick={revoke}>
              Withdraw permission
            </button>
          </div>
        </>
      ) : (
        <p>
          External processing is unavailable for this account. You can continue reviewing local
          results.
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {suggestions.map((suggestion, index) => (
        <details key={index}>
          <summary>
            Saved additional reading {index + 1} — {suggestion.model}
          </summary>
          {suggestion.fields.map((field) => (
            <div key={field.key}>
              <p>
                {field.key}: {field.original}
              </p>
              <blockquote>{field.quote}</blockquote>
              {field.evidence === 'IMAGE_REVIEW_REQUIRED' && (
                <p>
                  Unconfirmed image reading. Compare page {field.imageReference?.page ?? 1} of the
                  original before using this value; the quoted text has not been independently
                  verified.
                </p>
              )}
              <button
                type="button"
                className="ws-text-button"
                disabled={!current || busy}
                onClick={() => onCandidate(field.key, field.original)}
              >
                Use in my draft
              </button>
            </div>
          ))}
        </details>
      ))}
    </section>
  )
}
