'use client'
// For programmes that have no published requirements yet: the student records
// the application themselves so it can still be tracked.
import { useState } from 'react'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { leadCountries } from '@/components/leads/EnquiryForm'

const empty = { institution: '', programme: '', country: 'CA', intakeDate: '' }

export function ManualApplicationForm({ onSaved }: { onSaved: () => Promise<void> }) {
  const [form, setForm] = useState(empty)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function save() {
    setBusy(true)
    setMessage('')
    try {
      await api.post('/programme-applications/manual', form)
      setForm(empty)
      setMessage('Added. Open the record below to update its status.')
      await onSaved()
    } catch (e) {
      setMessage(apiErrorMessage(e, 'Could not add this application.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <details className="workspace-panel">
      <summary>Add an application yourself</summary>
      <div className="discovery-form">
        <label>
          University
          <input value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} />
        </label>
        <label>
          Course
          <input value={form.programme} onChange={(e) => setForm({ ...form, programme: e.target.value })} />
        </label>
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
          Intake start date
          <input type="date" value={form.intakeDate} onChange={(e) => setForm({ ...form, intakeDate: e.target.value })} />
        </label>
      </div>
      <button
        type="button"
        className="ws-button"
        disabled={busy || form.institution.trim().length < 2 || form.programme.trim().length < 2 || !form.intakeDate}
        onClick={() => void save()}
      >
        Add application
      </button>
      {message && <p role="status">{message}</p>}
    </details>
  )
}
