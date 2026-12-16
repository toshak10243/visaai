'use client'
import { useState } from 'react'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
type Inventory = {
  config: { enabled: boolean }
  sources: {
    id: string
    url: string
    approved: boolean
    interval_hours: number
    last_checked: string | null
    last_status: string | null
  }[]
  reviews: {
    id: string
    url: string
    kind: string
    evidence: Record<string, unknown>
    created_at: string
  }[]
  counts: { sources: number; approved: number; failures: number }
  note: string
}
export default function MaintenancePanel() {
  const [data, setData] = useState<Inventory | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [source, setSource] = useState(''),
    [note, setNote] = useState(''),
    [hours, setHours] = useState(168),
    [attested, setAttested] = useState(false),
    [review, setReview] = useState(''),
    [reviewNote, setReviewNote] = useState('')
  async function load() {
    setData((await api.get('/discovery/management/maintenance')).data)
  }
  async function act(fn: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await fn()
      await load()
    } catch (e) {
      setError(apiErrorMessage(e, 'Source maintenance failed.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <details className="discovery-maintenance">
      <summary>Source freshness and admission-data maintenance</summary>
      <p>
        Public-source checks need recorded terms permission and robots access. Changes create review
        observations; they never publish facts or renew verification dates. No student information
        is sent.
      </p>
      <div className="discovery-actions">
        <button className="ws-button secondary" disabled={busy} onClick={() => act(load)}>
          Load source maintenance
        </button>
        <button
          className="ws-button secondary"
          disabled={busy}
          onClick={() =>
            act(async () => {
              await api.post('/discovery/management/maintenance/sync')
            })
          }
        >
          Sync source inventory
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <p aria-live="polite">
            {data.counts.sources} sources · {data.counts.approved} approved for automated access ·{' '}
            {data.counts.failures} unavailable/blocked/failed · {data.reviews.length} pending
            observations shown (up to 100)
          </p>
          <p>
            Checks {data.config.enabled ? 'enabled for explicitly approved sources' : 'paused'}.
            Unapproved sources are never fetched.
          </p>
          <button
            className="ws-button secondary"
            disabled={busy}
            onClick={() =>
              act(async () => {
                await api.put('/discovery/management/maintenance/configuration', {
                  enabled: !data.config.enabled,
                })
              })
            }
          >
            {data.config.enabled ? 'Pause external source checks' : 'Enable approved-source checks'}
          </button>
          <fieldset>
            <legend>Source-specific access permission</legend>
            <label>
              Official source
              <select
                value={source}
                onChange={(e) => {
                  setSource(e.target.value)
                  setAttested(false)
                }}
              >
                <option value="">Select a source</option>
                {data.sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.url} · {s.approved ? 'approved' : 'not approved'}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Terms/access review evidence
              <textarea
                aria-label="Terms/access review evidence"
                rows={3}
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <label>
              Check interval in hours (24–720)
              <input
                type="number"
                min={24}
                max={720}
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={attested}
                onChange={(e) => setAttested(e.target.checked)}
              />
              I have reviewed this source’s terms and permission for the bounded automated checks.
              Robots permission will also be enforced.
            </label>
            <div className="discovery-actions">
              <button
                className="ws-button"
                disabled={busy || !source || !note.trim() || !attested}
                onClick={() =>
                  act(async () => {
                    await api.put(`/discovery/management/sources/${source}/permission`, {
                      approved: true,
                      note,
                      intervalHours: hours,
                    })
                    setAttested(false)
                  })
                }
              >
                Grant source permission
              </button>
              <button
                className="ws-button secondary"
                disabled={busy || !source || !note.trim()}
                onClick={() =>
                  act(async () => {
                    await api.put(`/discovery/management/sources/${source}/permission`, {
                      approved: false,
                      note,
                      intervalHours: hours,
                    })
                  })
                }
              >
                Revoke source permission
              </button>
            </div>
          </fieldset>
          <details>
            <summary>Source status inventory (up to 200)</summary>
            <ul>
              {data.sources.map((s) => (
                <li key={s.id}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer">
                    {s.url}
                  </a>{' '}
                  · {s.last_status || 'not checked'} ·{' '}
                  {s.last_checked
                    ? new Date(s.last_checked).toLocaleString()
                    : 'no check timestamp'}{' '}
                  · {s.interval_hours} h
                </li>
              ))}
            </ul>
          </details>
          <fieldset>
            <legend>Pending change observations</legend>
            <label>
              Observation
              <select value={review} onChange={(e) => setReview(e.target.value)}>
                <option value="">Select an observation</option>
                {data.reviews.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.kind} · {r.url}
                  </option>
                ))}
              </select>
            </label>
            {data.reviews
              .filter((r) => r.id === review)
              .map((r) => (
                <div key={r.id}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer">
                    Review official source
                  </a>
                  <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {JSON.stringify(r.evidence, null, 2)}
                  </pre>
                </div>
              ))}
            <label>
              Observation review note
              <textarea
                aria-label="Observation review note"
                rows={3}
                maxLength={1000}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
              />
            </label>
            <button
              className="ws-button secondary"
              disabled={busy || !review || !reviewNote.trim()}
              onClick={() =>
                act(async () => {
                  await api.post(`/discovery/management/source-reviews/${review}/acknowledge`, {
                    note: reviewNote,
                  })
                  setReview('')
                  setReviewNote('')
                })
              }
            >
              Acknowledge observation — facts stay unchanged
            </button>
          </fieldset>
          <p>{data.note}</p>
        </>
      )}
    </details>
  )
}
