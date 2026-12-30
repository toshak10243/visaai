'use client'
// Students ask for partner help and can withdraw; admins record who it was shared with.
import { useEffect, useState } from 'react'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'

export type Service =
  | 'visa'
  | 'loan'
  | 'forex'
  | 'ielts'
  | 'accommodation'
  | 'predeparture'
  | 'academic'
  | 'job'
export const serviceInfo: Record<Service, { name: string; help: string }> = {
  visa: { name: 'Visa filing', help: 'Our visa consultancy partner prepares and files your visa.' },
  loan: { name: 'Education loan', help: 'Talk to a lender partner. A loan is never guaranteed.' },
  forex: { name: 'Forex and fee transfer', help: 'Help with a forex card or sending your fees.' },
  ielts: {
    name: 'IELTS / PTE preparation',
    help: 'Classes, mock tests and speaking practice. Timing and price are shared before you agree.',
  },
  accommodation: {
    name: 'Accommodation',
    help: 'Finding a safe room near your university within your budget. Any charge is told to you before you agree.',
  },
  predeparture: {
    name: 'Before you fly and after you land',
    help: 'Packing and rules session, tickets, insurance, airport pickup where available, SIM and bank account.',
  },
  academic: {
    name: 'Academic support',
    help: 'Tutoring, study planning and writing guidance within your university rules. Price is shared before you agree.',
  },
  job: {
    name: 'Job help',
    help: 'CV, interview practice and job leads. A job is never guaranteed. Any charge is told to you before you agree.',
  },
}
type Request = {
  id: string
  service: Service
  status: string
  details: string | null
  partnerName?: string | null
  partnerId?: string | null
  note?: string | null
  studentName?: string
  email?: string | null
  phone?: string | null
  requestedAt: string
}
type Data = {
  consent: Record<Service, string>
  requests: Request[]
  partners: { id: string; service: Service; name: string }[]
}
const statuses: Record<string, string> = {
  requested: 'Requested',
  shared: 'Shared with partner',
  done: 'Completed',
  closed: 'Closed',
  withdrawn: 'Withdrawn by student',
}
const open = (r: Request) => r.status === 'requested' || r.status === 'shared'

export function ServiceDesk({ title, services }: { title: string; services: Service[] }) {
  const role = useAuthStore((s) => s.user?.role)
  const [data, setData] = useState<Data | null>(null)
  const [details, setDetails] = useState<Record<string, string>>({})
  const [consent, setConsent] = useState<Record<string, boolean>>({})
  const [choice, setChoice] = useState<Record<string, string>>({})
  const [partner, setPartner] = useState<{ service: Service; name: string }>({
    service: services[0],
    name: '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get<Data>('/service-requests')
      .then((r) => setData(r.data))
      .catch((e) => setError(apiErrorMessage(e, 'Could not load requests.')))
  }, [])

  async function send(request: () => Promise<{ data: Data }>) {
    setBusy(true)
    setError('')
    try {
      setData((await request()).data)
      return true
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not save.'))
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
  const mine = data.requests.filter((r) => services.includes(r.service))

  return (
    <div className="discovery service-desk">
      <header className="workspace-title">
        <div>
          <p className="workspace-eyebrow">PARTNER HELP</p>
          <h1>{title}</h1>
          <p>
            {role === 'student'
              ? 'Nothing is shared until you agree. You can withdraw an open request.'
              : 'Send details to the partner yourself, then record it here.'}
          </p>
        </div>
      </header>
      {error && (
        <p role="alert" className="workspace-alert">
          {error}
        </p>
      )}
      {role === 'student' &&
        services.map((service) => {
          const current = mine.find((r) => r.service === service && open(r))
          return (
            <section className="workspace-panel" key={service}>
              <h2>{serviceInfo[service].name}</h2>
              <p>{serviceInfo[service].help}</p>
              {current ? (
                <>
                  <p role="status">
                    <strong>{statuses[current.status]}</strong>
                    {current.partnerName && ` – ${current.partnerName}`}
                  </p>
                  <button
                    className="ws-button secondary"
                    disabled={busy}
                    onClick={() =>
                      window.confirm(
                        current.status === 'shared'
                          ? 'The partner already has your details. Withdrawing stops further work through DigiAbroad. Continue?'
                          : 'Withdraw this request?'
                      ) &&
                      void send(() => api.post<Data>(`/service-requests/${current.id}/withdraw`))
                    }
                  >
                    Withdraw
                  </button>
                </>
              ) : (
                <>
                  <label>
                    What do you need? (optional)
                    <textarea
                      maxLength={1000}
                      value={details[service] || ''}
                      onChange={(e) => setDetails({ ...details, [service]: e.target.value })}
                    />
                  </label>
                  <label className="enquiry-consent">
                    <input
                      type="checkbox"
                      checked={!!consent[service]}
                      onChange={(e) => setConsent({ ...consent, [service]: e.target.checked })}
                    />
                    <span>{data.consent[service]}</span>
                  </label>
                  <button
                    className="ws-button"
                    disabled={busy || !consent[service]}
                    onClick={async () => {
                      if (
                        await send(() =>
                          api.post<Data>('/service-requests', {
                            service,
                            details: details[service] || undefined,
                            consent: true,
                          })
                        )
                      )
                        setConsent({ ...consent, [service]: false })
                    }}
                  >
                    Ask for help
                  </button>
                </>
              )}
            </section>
          )
        })}
      {role !== 'student' && (
        <>
          {!mine.length && <p>No requests yet.</p>}
          {mine.map((r) => (
            <section className="workspace-panel" key={r.id}>
              <p className="workspace-eyebrow">
                {serviceInfo[r.service].name} · {statuses[r.status]}
              </p>
              <h2>{r.studentName}</h2>
              <p>{[r.phone, r.email].filter(Boolean).join(' · ') || 'Contact details hidden'}</p>
              {r.details && <blockquote>{r.details}</blockquote>}
              {role === 'admin' && open(r) && (
                <>
                  <label>
                    Partner
                    <select
                      value={choice[r.id] ?? r.partnerId ?? ''}
                      onChange={(e) => setChoice({ ...choice, [r.id]: e.target.value })}
                    >
                      <option value="">Select</option>
                      {data.partners
                        .filter((p) => p.service === r.service)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <div className="discovery-actions">
                    {(['shared', 'done', 'closed'] as const).map((status) => (
                      <button
                        key={status}
                        className="ws-button secondary"
                        disabled={busy}
                        onClick={() =>
                          void send(() =>
                            api.patch<Data>(`/service-requests/${r.id}`, {
                              status,
                              partnerId: choice[r.id] || undefined,
                            })
                          )
                        }
                      >
                        {status === 'shared' ? 'I have shared it' : statuses[status]}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </section>
          ))}
          {role === 'admin' && (
            <section className="workspace-panel">
              <h2>Add a partner</h2>
              <div className="discovery-form">
                <label>
                  Service
                  <select
                    value={partner.service}
                    onChange={(e) => setPartner({ ...partner, service: e.target.value as Service })}
                  >
                    {services.map((s) => (
                      <option key={s} value={s}>
                        {serviceInfo[s].name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Partner name
                  <input
                    value={partner.name}
                    onChange={(e) => setPartner({ ...partner, name: e.target.value })}
                  />
                </label>
              </div>
              <button
                className="ws-button"
                disabled={busy || partner.name.trim().length < 2}
                onClick={async () => {
                  if (await send(() => api.post<Data>('/service-requests/partners', partner)))
                    setPartner({ ...partner, name: '' })
                }}
              >
                Add partner
              </button>
              <p>
                Current:{' '}
                {data.partners
                  .filter((p) => services.includes(p.service))
                  .map((p) => `${p.name} (${serviceInfo[p.service].name})`)
                  .join(', ') || 'none'}
              </p>
            </section>
          )}
        </>
      )}
    </div>
  )
}
