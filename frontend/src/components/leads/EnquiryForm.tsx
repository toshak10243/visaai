'use client'
// Public "Talk to an expert" form. No account is needed.
import { useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'

export const leadCountries: Record<string, string> = {
  CA: 'Canada',
  IE: 'Ireland',
  AE: 'Dubai (UAE)',
  AU: 'Australia',
  GB: 'United Kingdom',
}
const empty = { name: '', phone: '', email: '', country: '', intake: '', message: '', website: '' }

export function EnquiryForm() {
  const [form, setForm] = useState(empty)
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const set = (key: keyof typeof empty) => (e: { target: { value: string } }) =>
    setForm({ ...form, [key]: e.target.value })

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    // Empty optional fields are left out so the server does not validate "".
    const body = Object.fromEntries(Object.entries(form).filter(([, v]) => v.trim()))
    try {
      await api.post('/enquiries', { ...body, consent })
      setSent(true)
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not send. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="enquiry-page">
      <div className="enquiry-card">
        <h1>Talk to an expert</h1>
        {sent ? (
          <p role="status">
            Thank you. Your request has been received and a counsellor will contact you.
          </p>
        ) : (
          <form onSubmit={submit}>
            <p>Free first call about studying abroad. Fill in your details.</p>
            <label>
              Your name
              <input required minLength={2} value={form.name} onChange={set('name')} />
            </label>
            <label>
              Phone number
              <input required inputMode="tel" value={form.phone} onChange={set('phone')} />
            </label>
            <label>
              Email (optional)
              <input type="email" value={form.email} onChange={set('email')} />
            </label>
            <label>
              Preferred country (optional)
              <select value={form.country} onChange={set('country')}>
                <option value="">Not sure yet</option>
                {Object.entries(leadCountries).map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              When do you want to go? (optional)
              <input
                placeholder="For example September 2027"
                value={form.intake}
                onChange={set('intake')}
              />
            </label>
            <label>
              Anything we should know? (optional)
              <textarea maxLength={1000} value={form.message} onChange={set('message')} />
            </label>
            <input
              className="enquiry-trap"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={form.website}
              onChange={set('website')}
            />
            <label className="enquiry-consent">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              <span>
                I agree that DigiAbroad may contact me about my enquiry (
                <Link href="/privacy">privacy draft</Link>).
              </span>
            </label>
            {error && <p role="alert">{error}</p>}
            <button type="submit" disabled={busy}>
              {busy ? 'Sending…' : 'Request a free call'}
            </button>
          </form>
        )}
        <p>
          Already have an account? <Link href="/login">Sign in</Link>
        </p>
      </div>
    </main>
  )
}
