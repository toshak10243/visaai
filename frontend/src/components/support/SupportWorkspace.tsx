'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'
import { ContactOptions, type SupportContacts } from './ExpertSupport'
interface RequestItem {
  id: string
  label: string
  type: string
  status: string
  documentStatus: string
  condition: string
  instructions: string
  documentId?: string
}
interface Callback {
  id: string
  ownerId: string
  phone: string
  preferredTime: string
  category: string
  message?: string
  status: string
  revision: number
}
export function DocumentRequests({ ownerId }: { ownerId?: string }) {
  const user = useAuthStore((s) => s.user),
    staff = user?.role !== 'student'
  const [items, setItems] = useState<RequestItem[]>([]),
    [types, setTypes] = useState<{ id: string; label: string }[]>([]),
    [type, setType] = useState('passport'),
    [condition, setCondition] = useState('clean'),
    [instructions, setInstructions] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [link, setLink] = useState('')
  const [programmes, setProgrammes] = useState<{ id: string; title: string; university: string }[]>(
      []
    ),
    [programmeId, setProgrammeId] = useState(''),
    [live, setLive] = useState<{
      notice: string
      programme?: { id: string; title: string; facts: { documents?: string[] } }
      assessment?: { checks: { key: string; label: string; status: string; reason?: string }[] }
    } | null>(null)
  const load = useCallback(async () => {
    try {
      const [r, t] = await Promise.all([
        api.get('/document-workflow/requests', { params: ownerId ? { ownerId } : undefined }),
        api.get('/documents/types'),
      ])
      setItems(r.data.items)
      setLive(r.data.programme)
      setProgrammeId(r.data.programme?.programme?.id || '')
      setTypes(Array.isArray(t.data) ? t.data : t.data.items || [])
      setError('')
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not load document requests.'))
    }
  }, [ownerId])
  useEffect(() => {
    queueMicrotask(() => void load())
    if (!staff)
      void api
        .get('/discovery/saved')
        .then((r) => setProgrammes(r.data))
        .catch(() => {})
  }, [load, staff])
  async function action(fn: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await fn()
      await load()
    } catch (e) {
      setError(apiErrorMessage(e, 'The document request could not be updated.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="workspace-panel">
      <div className="section-row">
        <h2>Pending document requests</h2>
        <button type="button" className="ws-button secondary" onClick={() => void load()}>
          Refresh latest status
        </button>
      </div>
      <p>
        Upload, security release and student confirmation are separate steps. These requests do not
        certify document authenticity.
      </p>
      {error && <p role="alert">{error}</p>}
      {link && (
        <p role="status">
          <Link href={link}>Open private upload page</Link>. The link requires the intended student
          account.
        </p>
      )}
      {!staff && (
        <form
          className="support-form"
          onSubmit={(e) => {
            e.preventDefault()
            void action(() =>
              api.post('/document-workflow/context', programmeId ? { programmeId } : {})
            )
          }}
        >
          <label>
            Programme context from your shortlist
            <select value={programmeId} onChange={(e) => setProgrammeId(e.target.value)}>
              <option value="">No programme selected</option>
              {programmes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} - {p.university}
                </option>
              ))}
            </select>
          </label>
          <button className="ws-button secondary" disabled={busy} type="submit">
            Use programme for document planning
          </button>
          <Link href="/universities">Discover and shortlist programmes</Link>
        </form>
      )}
      {live && (
        <section>
          <h3>Current programme requirement checks</h3>
          <p>{live.programme?.title}</p>
          <p>{live.notice}</p>
          {live.programme?.facts.documents?.length ? (
            <ul>
              {live.programme.facts.documents.map((d) => (
                <li key={d}>
                  {d} - verify applicability against the official programme instructions
                </li>
              ))}
            </ul>
          ) : (
            <p>
              Complete programme document requirements are not available. No requirements are
              assumed.
            </p>
          )}
          {live.assessment && (
            <ul>
              {live.assessment.checks.map((c) => (
                <li key={c.key}>
                  <strong>{c.label}</strong>: {c.status.replaceAll('_', ' ')}
                  {c.reason ? ' - ' + c.reason : ''}
                </li>
              ))}
            </ul>
          )}
          <p>
            Published admission checks are separate from visa requirements.{' '}
            <Link href="/visa-preparation">Review visa preparation and current evidence</Link>.
          </p>
        </section>
      )}
      {items.length === 0 && (
        <p>
          No recorded document requests. Your planning checklist may still contain recommendations.
        </p>
      )}
      <div className="support-request-list">
        {items.map((r) => (
          <article key={r.id}>
            <h3>{r.label}</h3>
            <p>
              {r.status.replaceAll('_', ' ')} - {r.documentStatus.replaceAll('_', ' ')}
            </p>
            <p>{r.instructions}</p>
            <p className="ws-muted">
              Collection condition:{' '}
              {r.condition === 'confirmed'
                ? 'Student-confirmed extracted information'
                : 'Security-clean file; not official verification'}
            </p>
            <div className="button-row">
              {r.status === 'pending' &&
                ['missing', 'rejected', 'scan_failed', 'expired'].includes(r.documentStatus) && (
                  <button
                    type="button"
                    className="ws-button"
                    disabled={busy}
                    onClick={() =>
                      void action(async () => {
                        const response = await api.post(
                          '/document-workflow/requests/' + r.id + '/remind',
                          ownerId ? { ownerId } : {}
                        )
                        setLink(response.data.url)
                      })
                    }
                  >
                    Send private upload link
                  </button>
                )}
              {r.documentId && (
                <Link
                  className="ws-button secondary"
                  href={'/documents/' + r.documentId + '/review'}
                >
                  Extracted details and review
                </Link>
              )}
              {r.status !== 'cancelled' && (
                <button
                  type="button"
                  className="ws-button secondary"
                  disabled={busy}
                  onClick={() =>
                    void action(() =>
                      api.post(
                        '/document-workflow/requests/' + r.id + '/revoke',
                        ownerId ? { ownerId } : {}
                      )
                    )
                  }
                >
                  Cancel request
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      <form
        className="support-form"
        onSubmit={(e) => {
          e.preventDefault()
          void action(async () => {
            const r = await api.post('/document-workflow/requests', {
              ...(ownerId ? { ownerId } : {}),
              type,
              condition,
              instructions,
            })
            if (r.data.url) setLink(r.data.url)
          })
        }}
      >
        <h3>{staff ? 'Request a student document' : 'Request a private document upload link'}</h3>
        <label>
          Document type
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Completion condition
          <select value={condition} onChange={(e) => setCondition(e.target.value)}>
            <option value="clean">Security-clean file</option>
            <option value="confirmed">Student-confirmed OCR information</option>
          </select>
        </label>
        <label>
          Instructions (optional)
          <textarea
            maxLength={1500}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
          />
        </label>
        <button disabled={busy} className="ws-button" type="submit">
          Create request
        </button>
        <p className="ws-muted">
          Email follows the student&apos;s notification preference. Automatic reminders require
          operator activation; repeated requests are rate limited.
        </p>
      </form>
    </section>
  )
}
export function SupportWorkspace() {
  const user = useAuthStore((s) => s.user),
    staff = user?.role === 'admin' || user?.role === 'consultant'
  const [contacts, setContacts] = useState<SupportContacts | null>(null),
    [callbacks, setCallbacks] = useState<Callback[]>([]),
    [owner, setOwner] = useState(''),
    [selected, setSelected] = useState(''),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [page, setPage] = useState(1),
    [assigned, setAssigned] = useState<{
      firstName: string
      lastName: string
      email: string
    } | null>(null)
  const load = useCallback(async () => {
    try {
      const [c, r] = await Promise.all([
        api.get('/document-workflow/contacts'),
        api.get('/document-workflow/callbacks', { params: { page } }),
      ])
      setContacts(c.data)
      setCallbacks(r.data)
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not load support.'))
    }
  }, [page])
  useEffect(() => {
    queueMicrotask(() => void load())
    if (user?.role === 'student')
      void api
        .get('/my-consultant')
        .then((r) => setAssigned(r.data.consultant))
        .catch(() => {})
  }, [load, user?.role])
  return (
    <div className="workspace-page support-workspace">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">DIGIABROAD SUPPORT</p>
          <h1>Expert support and document requests</h1>
          <p>
            Keep sensitive files in your private vault. Support guidance is not an admission or visa
            guarantee.
          </p>
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!staff && (
        <section className="workspace-panel">
          <h2>Talk to an expert</h2>
          <ContactOptions contacts={contacts} />
          {assigned && (
            <p>
              Assigned consultant: {assigned.firstName} {assigned.lastName} -{' '}
              <a href={'mailto:' + assigned.email}>Email assigned consultant</a>
            </p>
          )}
        </section>
      )}
      {staff ? (
        <section className="workspace-panel">
          <h2>Authorized student workspace</h2>
          <form
            className="button-row"
            onSubmit={(e) => {
              e.preventDefault()
              setSelected(owner)
            }}
          >
            <label>
              Student reference UUID
              <input required value={owner} onChange={(e) => setOwner(e.target.value)} />
            </label>
            <button className="ws-button" type="submit">
              Open document requests
            </button>
          </form>
          <p>Consultants can access only their currently assigned students.</p>
          {selected && <DocumentRequests ownerId={selected} />}
        </section>
      ) : (
        <DocumentRequests />
      )}
      {!staff && (
        <section className="workspace-panel" id="callback">
          <h2>Request a callback</h2>
          <form
            className="support-form"
            onSubmit={async (e) => {
              e.preventDefault()
              const form = e.currentTarget,
                b = new FormData(form)
              setBusy(true)
              setError('')
              try {
                await api.post('/document-workflow/callbacks', {
                  phone: b.get('phone'),
                  preferredTime: b.get('preferredTime'),
                  category: b.get('category'),
                  message: b.get('message'),
                  consent: b.get('consent') === 'on',
                })
                setNotice(
                  'Callback requested. Your preferred time is a request, not a confirmed appointment.'
                )
                form.reset()
                await load()
              } catch (err) {
                setError(apiErrorMessage(err, 'Callback request failed.'))
              } finally {
                setBusy(false)
              }
            }}
          >
            <label>
              International phone number
              <input
                name="phone"
                type="tel"
                required
                placeholder="+919876543210"
                pattern="\+[1-9][0-9]{7,14}"
                maxLength={16}
              />
            </label>
            <label>
              Preferred time and time zone
              <input
                name="preferredTime"
                required
                maxLength={120}
                placeholder="Tomorrow 14:00 IST"
              />
            </label>
            <label>
              Assistance category
              <select name="category">
                <option value="documents">Documents</option>
                <option value="eligibility">Eligibility</option>
                <option value="universities">Universities</option>
                <option value="financial">Financial preparation</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label>
              Message (optional)
              <textarea name="message" maxLength={1000} />
            </label>
            <label className="support-consent">
              <input type="checkbox" name="consent" required />I consent to being contacted about
              this request.
            </label>
            <button disabled={busy} className="ws-button" type="submit">
              Request callback
            </button>
          </form>
        </section>
      )}
      <section className="workspace-panel">
        <h2>{staff ? 'Authorized callback queue' : 'Your callback requests'}</h2>
        <button className="ws-button secondary" type="button" onClick={() => void load()}>
          Refresh callbacks
        </button>
        <div className="support-request-list">
          {callbacks.map((c) => (
            <article key={c.id}>
              <h3>
                {c.category} - {c.status}
              </h3>
              {staff && <p>Student reference: {c.ownerId}</p>}
              <p>
                {c.phone} - {c.preferredTime}
              </p>
              <p>{c.message}</p>
              {staff && (
                <label>
                  Status
                  <select
                    value={c.status}
                    onChange={async (e) => {
                      try {
                        await api.post('/document-workflow/callbacks/' + c.id + '/status', {
                          status: e.target.value,
                          revision: c.revision,
                        })
                        await load()
                      } catch (err) {
                        setError(apiErrorMessage(err, 'Could not update callback.'))
                      }
                    }}
                  >
                    {['pending', 'contacted', 'resolved'].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              )}
            </article>
          ))}
        </div>
        <div className="button-row">
          <button
            type="button"
            className="ws-button secondary"
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous callback page
          </button>
          <span>Page {page}</span>
          <button
            type="button"
            className="ws-button secondary"
            disabled={callbacks.length < 20}
            onClick={() => setPage((p) => p + 1)}
          >
            Next callback page
          </button>
        </div>
      </section>
    </div>
  )
}
