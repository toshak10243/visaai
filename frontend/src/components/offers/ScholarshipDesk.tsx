'use client'
// Scholarships with their official link. Admins add drafts and publish after checking.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'
import { leadCountries } from '@/components/leads/EnquiryForm'

type Item = {
  id: string
  name: string
  provider: string
  country: string
  officialUrl: string
  summary: string
  deadline: string | null
  checkedOn: string
  published: boolean
  closed: boolean
}
const empty = { name: '', provider: '', country: 'GB', officialUrl: '', summary: '', deadline: '' }

export function ScholarshipDesk() {
  const role = useAuthStore((s) => s.user?.role)
  const [items, setItems] = useState<Item[] | null>(null)
  const [form, setForm] = useState(empty)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get<Item[]>('/scholarships')
      .then((r) => setItems(r.data))
      .catch((e) => setError(apiErrorMessage(e, 'Could not load scholarships.')))
  }, [])

  async function send(request: () => Promise<{ data: Item[] }>) {
    setBusy(true)
    setError('')
    try {
      setItems((await request()).data)
      return true
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not save.'))
      return false
    } finally {
      setBusy(false)
    }
  }

  if (!items)
    return (
      <div className="discovery">
        <p role={error ? 'alert' : 'status'}>{error || 'Loading…'}</p>
      </div>
    )

  return (
    <div className="discovery">
      <header className="workspace-title">
        <div>
          <p className="workspace-eyebrow">SCHOLARSHIPS</p>
          <h1>Find scholarships</h1>
          <p>Always confirm eligibility, amount and dates on the official page before applying.</p>
        </div>
      </header>
      {error && (
        <p role="alert" className="workspace-alert">
          {error}
        </p>
      )}
      {!items.length && (
        <div className="ws-empty-card">
          <h2>No scholarships are published yet</h2>
          <p>We only list scholarships after checking them on the official page.</p>
          <Link className="ws-button secondary" href="/universities">
            Explore universities
          </Link>
        </div>
      )}
      {items.map((s) => (
        <section className="workspace-panel" key={s.id}>
          <p className="workspace-eyebrow">
            {leadCountries[s.country]}
            {!s.published && ' · DRAFT, not visible to students'}
          </p>
          <h2>{s.name}</h2>
          <p>{s.provider}</p>
          <p>{s.summary}</p>
          <p>
            Deadline: {s.deadline || 'not announced'}
            {s.closed && ' (closed)'} · Checked on {s.checkedOn}
          </p>
          <div className="discovery-actions">
            <a className="ws-button secondary" href={s.officialUrl} target="_blank" rel="noopener noreferrer">
              Official page
            </a>
            {role === 'admin' && (
              <button
                className="ws-button"
                disabled={busy}
                onClick={() =>
                  void send(() => api.patch<Item[]>(`/scholarships/${s.id}`, { published: !s.published }))
                }
              >
                {s.published ? 'Hide from students' : 'I checked it: publish'}
              </button>
            )}
          </div>
        </section>
      ))}
      {role === 'admin' && (
        <section className="workspace-panel">
          <h2>Add a scholarship</h2>
          <div className="discovery-form">
            {(
              [
                ['name', 'Name'],
                ['provider', 'Provider'],
                ['officialUrl', 'Official page (https)'],
                ['summary', 'What it is, in your words'],
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                {label}
                <input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
              </label>
            ))}
            <label>
              Country
              <select value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })}>
                {Object.entries(leadCountries).map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Deadline (leave empty if not announced)
              <input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
            </label>
          </div>
          <button
            className="ws-button"
            disabled={busy || form.name.length < 3 || form.summary.length < 10 || !form.officialUrl}
            onClick={async () => {
              const body = { ...form, deadline: form.deadline || undefined }
              if (await send(() => api.post<Item[]>('/scholarships', body))) setForm(empty)
            }}
          >
            Save as draft
          </button>
        </section>
      )}
    </div>
  )
}
