'use client'
// Student picks "partner university" or "own choice"; admins manage the partner list.
// Fees come from the server so this screen can never disagree with what is recorded.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'

type Fee = { serviceFeeInr: number; visaFeeInr: number; applications: number }
type Partner = { id: string; name: string; country: string; active: boolean }
type Overview = {
  fees: { partner: Fee; own: Fee }
  partners: Partner[]
  selection: null | {
    route: 'partner' | 'own'
    partnerName: string | null
    partnerActive: boolean | null
    serviceFeeInr: number
    visaFeeInr: number
    chosenAt: string
  }
}
const countries: Record<string, string> = {
  CA: 'Canada',
  IE: 'Ireland',
  AE: 'Dubai (UAE)',
  AU: 'Australia',
  GB: 'United Kingdom',
}
const rupees = (n: number) => (n ? `₹${n.toLocaleString('en-IN')}` : 'Free')

export function MyRoute() {
  const role = useAuthStore((s) => s.user?.role)
  const [data, setData] = useState<Overview | null>(null)
  const [partnerId, setPartnerId] = useState('')
  const [name, setName] = useState('')
  const [country, setCountry] = useState('CA')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get<Overview>('/study-route')
      .then((r) => setData(r.data))
      .catch((e) => setError(apiErrorMessage(e, 'Could not load your route.')))
  }, [])

  // Every action returns the fresh overview, so one helper covers them all.
  async function send(request: () => Promise<{ data: Overview }>) {
    setBusy(true)
    setError('')
    try {
      setData((await request()).data)
      return true
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not save. Please try again.'))
      return false
    } finally {
      setBusy(false)
    }
  }

  if (!data)
    return (
      <div className="discovery">
        <p role={error ? 'alert' : 'status'}>{error || 'Loading…'}</p>
      </div>
    )
  const available = data.partners.filter((p) => p.active)
  const chosen = data.selection

  return (
    <div className="discovery">
      <header className="workspace-title">
        <div>
          <p className="workspace-eyebrow">MY ROUTE</p>
          <h1>Choose how you want to apply</h1>
          <p>You can change this later. Talk to your mentor before paying anything.</p>
        </div>
        <Link href="/universities" className="ws-button secondary">
          University discovery
        </Link>
      </header>
      {error && (
        <p role="alert" className="workspace-alert">
          {error}
        </p>
      )}
      {chosen && (
        <p role="status" className="workspace-alert route-current">
          Your choice:{' '}
          <strong>
            {chosen.route === 'own' ? 'Own choice' : `Partner university – ${chosen.partnerName}`}
          </strong>
          . DigiAbroad service fee {rupees(chosen.serviceFeeInr)}, visa service fee{' '}
          {rupees(chosen.visaFeeInr)}.
          {chosen.partnerActive === false && ' This partner is no longer listed; choose again.'}
        </p>
      )}
      <div className="route-grid">
        <section className="workspace-panel">
          <h2>Partner university</h2>
          <p className="route-price">Free</p>
          <ul>
            <li>No DigiAbroad service fee; the partner university pays us</li>
            <li>Shortlisting, documents, applications with SOP and LOR, offer and visa support</li>
          </ul>
          {available.length ? (
            <label>
              Partner university
              <select value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
                <option value="">Select one</option>
                {available.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} – {countries[p.country]}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p>Our partner university list is not published yet.</p>
          )}
          {role === 'student' && (
            <button
              className="ws-button"
              disabled={busy || !partnerId}
              onClick={() =>
                void send(() =>
                  api.put<Overview>('/study-route', {
                    route: 'partner',
                    partnerUniversityId: partnerId,
                  })
                )
              }
            >
              Choose partner route
            </button>
          )}
        </section>
        <section className="workspace-panel">
          <h2>Own choice</h2>
          <p className="route-price">
            {rupees(data.fees.own.serviceFeeInr)} + {rupees(data.fees.own.visaFeeInr)}
          </p>
          <ul>
            <li>
              {rupees(data.fees.own.serviceFeeInr)} for {data.fees.own.applications} applications,
              SOP and LOR included
            </li>
            <li>{rupees(data.fees.own.visaFeeInr)} visa service fee, filed by our visa partner</li>
          </ul>
          {role === 'student' && (
            <button
              className="ws-button"
              disabled={busy}
              onClick={() => void send(() => api.put<Overview>('/study-route', { route: 'own' }))}
            >
              Choose own route
            </button>
          )}
        </section>
      </div>
      <p>
        University application fees, deposits and government visa fees are separate. No payment is
        collected on this screen, and admission or visa approval is not guaranteed.
      </p>
      {role === 'admin' && (
        <section className="workspace-panel">
          <h2>Manage partner universities</h2>
          <p>Add only universities that have a signed partner agreement.</p>
          <div className="discovery-form">
            <label>
              University name
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              Country
              <select value={country} onChange={(e) => setCountry(e.target.value)}>
                {Object.entries(countries).map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button
            className="ws-button"
            disabled={busy || name.trim().length < 3}
            onClick={async () => {
              if (await send(() => api.post<Overview>('/study-route/partners', { name, country })))
                setName('')
            }}
          >
            Add partner
          </button>
          <ul className="record-list">
            {data.partners.map((p) => (
              <li key={p.id}>
                <span>
                  {p.name} – {countries[p.country]}
                  {!p.active && ' (hidden)'}
                </span>
                <button
                  className="ws-button secondary"
                  disabled={busy}
                  onClick={() =>
                    void send(() =>
                      api.patch<Overview>(`/study-route/partners/${p.id}`, { active: !p.active })
                    )
                  }
                >
                  {p.active ? 'Hide' : 'Show'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
