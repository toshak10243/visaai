'use client'
// Staff screen: who asked for a call, who is handling them and what was said.
// The server limits consultants to their own leads; this screen only displays.
import { useEffect, useState } from 'react'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'
import { leadCountries } from './EnquiryForm'

type Lead = {
  id: string
  name: string
  phone: string
  email: string | null
  country: string | null
  intake: string | null
  message: string | null
  source: string
  status: string
  mentorId: string | null
  createdAt: string
  notes: { note: string; at: string }[]
}
type Board = { leads: Lead[]; mentors: { id: string; name: string }[] }
const statuses: Record<string, string> = {
  new: 'New',
  contacted: 'Contacted',
  serious: 'Serious',
  closed: 'Closed',
}

export function LeadsBoard() {
  const role = useAuthStore((s) => s.user?.role)
  const [board, setBoard] = useState<Board | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [add, setAdd] = useState({ name: '', phone: '', source: 'referral' })
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const staff = role === 'admin' || role === 'consultant'

  useEffect(() => {
    if (!staff) return
    api
      .get<Board>('/leads')
      .then((r) => setBoard(r.data))
      .catch((e) => setError(apiErrorMessage(e, 'Could not load leads.')))
  }, [staff])

  async function send(request: () => Promise<{ data: Board }>) {
    setBusy(true)
    setError('')
    try {
      setBoard((await request()).data)
      return true
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not save. Please try again.'))
      return false
    } finally {
      setBusy(false)
    }
  }

  if (!staff)
    return (
      <div className="discovery">
        <p>This page is for DigiAbroad staff.</p>
      </div>
    )
  if (!board)
    return (
      <div className="discovery">
        <p role={error ? 'alert' : 'status'}>{error || 'Loading…'}</p>
      </div>
    )

  return (
    <div className="discovery">
      <header className="workspace-title">
        <div>
          <p className="workspace-eyebrow">LEADS</p>
          <h1>Enquiries and first calls</h1>
          <p>Call new enquiries within 24 hours and write down what was discussed.</p>
        </div>
      </header>
      {error && (
        <p role="alert" className="workspace-alert">
          {error}
        </p>
      )}
      <section className="workspace-panel">
        <h2>Add a lead yourself</h2>
        <div className="discovery-form">
          <label>
            Name
            <input value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} />
          </label>
          <label>
            Phone
            <input value={add.phone} onChange={(e) => setAdd({ ...add, phone: e.target.value })} />
          </label>
          <label>
            Where did they come from?
            <select value={add.source} onChange={(e) => setAdd({ ...add, source: e.target.value })}>
              <option value="referral">Referral</option>
              <option value="social">Social media</option>
              <option value="partner">Visa partner</option>
              <option value="seminar">Seminar</option>
            </select>
          </label>
        </div>
        <label className="enquiry-consent">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>This person agreed to be contacted</span>
        </label>
        <button
          className="ws-button"
          disabled={busy || !consent || add.name.trim().length < 2 || add.phone.trim().length < 8}
          onClick={async () => {
            if (await send(() => api.post<Board>('/leads', { ...add, consent }))) {
              setAdd({ ...add, name: '', phone: '' })
              setConsent(false)
            }
          }}
        >
          Add lead
        </button>
      </section>
      {!board.leads.length && <p>No enquiries yet.</p>}
      {board.leads.map((lead) => (
        <section className="workspace-panel" key={lead.id}>
          <h2>{lead.name}</h2>
          <p>
            <a href={`tel:${lead.phone}`}>{lead.phone}</a>
            {lead.email && ` · ${lead.email}`}
            {lead.country && ` · ${leadCountries[lead.country]}`}
            {lead.intake && ` · ${lead.intake}`}
          </p>
          <p>
            From {lead.source} on {new Date(lead.createdAt).toLocaleDateString('en-IN')}
          </p>
          {lead.message && <blockquote>{lead.message}</blockquote>}
          <div className="discovery-form">
            <label>
              Status
              <select
                value={lead.status}
                disabled={busy}
                onChange={(e) =>
                  void send(() =>
                    api.patch<Board>(`/leads/${lead.id}`, { status: e.target.value })
                  )
                }
              >
                {Object.entries(statuses).map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
            {role === 'admin' && (
              <label>
                Mentor
                <select
                  value={lead.mentorId || ''}
                  disabled={busy}
                  onChange={(e) =>
                    e.target.value &&
                    void send(() =>
                      api.patch<Board>(`/leads/${lead.id}`, { mentorId: e.target.value })
                    )
                  }
                >
                  <option value="">Not assigned</option>
                  {board.mentors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <label>
            Call note
            <textarea
              value={notes[lead.id] || ''}
              onChange={(e) => setNotes({ ...notes, [lead.id]: e.target.value })}
            />
          </label>
          <div className="discovery-actions">
            <button
              className="ws-button secondary"
              disabled={busy || (notes[lead.id] || '').trim().length < 2}
              onClick={async () => {
                if (
                  await send(() =>
                    api.post<Board>(`/leads/${lead.id}/notes`, { note: notes[lead.id] })
                  )
                )
                  setNotes({ ...notes, [lead.id]: '' })
              }}
            >
              Save note
            </button>
            {role === 'admin' && (
              <button
                className="ws-button secondary"
                disabled={busy}
                onClick={() =>
                  window.confirm(`Permanently delete ${lead.name}'s enquiry and notes?`) &&
                  void send(() => api.delete<Board>(`/leads/${lead.id}`))
                }
              >
                Delete
              </button>
            )}
          </div>
          {lead.notes.length > 0 && (
            <ul className="record-list">
              {lead.notes.map((n) => (
                <li key={n.at}>
                  <span>
                    {new Date(n.at).toLocaleString('en-IN')} – {n.note}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  )
}
