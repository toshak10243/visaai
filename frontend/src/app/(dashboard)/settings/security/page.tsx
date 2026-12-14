'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { api, setAccessToken } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'
import { ConfirmDialog } from '@/components/layout/ConfirmDialog'
type Session = {
  id: string
  device: string
  created_at: string
  last_activity_at: string
  expires_at: string
  current: boolean
  remember_me: boolean
}
type Event = { id: string; action: string; created_at: string }
export default function SecurityPage() {
  const account = useAuthStore((s) => s.user)
  const [firstName, setFirstName] = useState(account?.firstName || ''),
    [lastName, setLastName] = useState(account?.lastName || ''),
    [phone, setPhone] = useState(account?.phone || '')
  const router = useRouter(),
    [sessions, setSessions] = useState<Session[]>([]),
    [history, setHistory] = useState<Event[]>([]),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [confirm, setConfirm] = useState<null | { title: string; action: () => Promise<void> }>(null)
  const [password, setPassword] = useState(''),
    [email, setEmail] = useState(''),
    [code, setCode] = useState(''),
    [requested, setRequested] = useState(false),
    [marketing, setMarketing] = useState(false),
    [terms, setTerms] = useState(false),
    [privacy, setPrivacy] = useState(false)
  const [policies, setPolicies] = useState<{ termsVersion: string; privacyVersion: string } | null>(
    null
  )
  const load = useCallback(
    () =>
      Promise.all([
        api.get<Session[]>('/auth/sessions'),
        api.get<Event[]>('/auth/history'),
        api.get('/auth/account-controls'),
        api.get('/auth/policies'),
      ])
        .then(([s, h, c, p]) => {
          setSessions(s.data)
          setHistory(h.data)
          setMarketing(c.data.marketing_consent)
          setPolicies(p.data)
          setError('')
        })
        .catch((e) => setError(apiErrorMessage(e, 'Could not load account security.')))
        .finally(() => setLoading(false)),
    []
  )
  useEffect(() => {
    void load()
  }, [load])
  function signedOut() {
    setAccessToken(null)
    useAuthStore.setState({ user: null, isInitialized: true })
    router.replace('/login')
  }
  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not complete the request.'))
    } finally {
      setBusy(false)
      setConfirm(null)
    }
  }
  if (loading) return <p role="status">Loading account security…</p>
  return (
    <div className="workspace-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">ACCOUNT SECURITY</p>
          <h1>Sessions & account security</h1>
          <p>Manage signed-in devices, review account events and verify sensitive changes.</p>
        </div>
        <Link href="/settings" className="ws-button secondary">
          Account settings
        </Link>
      </header>
      {error && (
        <div role="alert" className="workspace-alert">
          {error}
          <button className="ws-text-button" onClick={() => void load()}>
            Retry loading
          </button>
        </div>
      )}
      {notice && (
        <p role="status" className="preparation-note">
          {notice}
        </p>
      )}
      <section className="workspace-panel">
        <div className="section-row">
          <h2>Active sessions</h2>
          <button
            className="ws-button secondary"
            disabled={busy}
            onClick={() =>
              setConfirm({
                title: 'Sign out all devices?',
                action: async () => {
                  await api.post('/auth/logout-all')
                  signedOut()
                },
              })
            }
          >
            Sign out all devices
          </button>
        </div>
        <ul className="record-list">
          {sessions.map((s) => (
            <li key={s.id}>
              <div>
                <strong>{s.current ? 'This device' : 'Signed-in device'}</strong>
                <p className="break-all">{s.device}</p>
                <small>
                  Last active: {new Date(s.last_activity_at).toLocaleString()} · Expires:{' '}
                  {new Date(s.expires_at).toLocaleString()}
                  {s.remember_me ? ' · Remembered device' : ''}
                </small>
              </div>
              <button
                disabled={busy}
                className="ws-button secondary"
                onClick={() =>
                  setConfirm({
                    title: s.current ? 'Sign out this device?' : 'Revoke this session?',
                    action: async () => {
                      await api.delete('/auth/sessions/' + s.id)
                      if (s.current) signedOut()
                      else await load()
                    },
                  })
                }
              >
                Revoke
              </button>
            </li>
          ))}
        </ul>
        {!sessions.length && <p>No active sessions returned.</p>}
      </section>
      {account?.requiresAccountCompletion && (
        <section className="workspace-panel">
          <h2>Complete your Google account</h2>
          <p className="section-description">
            Add your required account details, then review the draft policies below. For contact
            changes, sign in again with Google and complete within five minutes.
          </p>
          <form
            className="ws-form-grid"
            onSubmit={(e) => {
              e.preventDefault()
              void run(async () => {
                await api.patch('/auth/settings', { firstName, lastName, phone })
                const { data } = await api.get('/auth/me')
                useAuthStore.getState().setUser(data)
                setNotice('Account details saved. Review the policies below.')
              })
            }}
          >
            {[
              { id: 'complete-first', label: 'First name', value: firstName, set: setFirstName },
              {
                id: 'complete-last',
                label: 'Last name (optional)',
                value: lastName,
                set: setLastName,
              },
              {
                id: 'complete-phone',
                label: 'International phone number',
                value: phone,
                set: setPhone,
              },
            ].map((f) => (
              <div className="ws-field" key={f.id}>
                <label htmlFor={f.id}>{f.label}</label>
                <input
                  id={f.id}
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  required={f.id !== 'complete-last'}
                />
              </div>
            ))}
            <button disabled={busy} className="ws-button">
              Save account details
            </button>
          </form>
        </section>
      )}
      <section className="workspace-panel">
        <h2>Verified email change</h2>
        <p className="section-description">
          Confirm your current password, then verify the new email. Completion signs out all
          devices. Google-only accounts must sign in again with Google and complete within five
          minutes.
        </p>
        <form
          className="ws-form-grid"
          onSubmit={(e) => {
            e.preventDefault()
            void run(async () => {
              if (!requested) {
                await api.post('/auth/email-change/request', { email, currentPassword: password })
                setRequested(true)
                setPassword('')
                setNotice('Verification requested for the new address.')
              } else {
                await api.post('/auth/email-change/verify', { email, otp: code })
                signedOut()
              }
            })
          }}
        >
          <div className="ws-field">
            <label htmlFor="new-email">New email</label>
            <input
              id="new-email"
              type="email"
              required
              value={email}
              readOnly={requested}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {!requested ? (
            <div className="ws-field">
              <label htmlFor="reauth-password">Current password</label>
              <input
                id="reauth-password"
                type="password"
                autoComplete="current-password"
                required={account?.provider !== 'google'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          ) : (
            <div className="ws-field">
              <label htmlFor="change-email-code">Six-digit email code</label>
              <input
                id="change-email-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                required
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
          )}
          <button className="ws-button" disabled={busy}>
            {requested ? 'Verify new email' : 'Request verification'}
          </button>
          {requested && (
            <button
              type="button"
              disabled={busy}
              className="ws-button secondary"
              onClick={() => {
                setRequested(false)
                setCode('')
              }}
            >
              Change address or request again
            </button>
          )}
        </form>
      </section>
      {account?.provider === 'local' && (
        <section className="workspace-panel">
          <h2>Link Google securely</h2>
          <p className="section-description">
            Requires your current password and an active session. Google setup must be configured
            first; matching email alone never links an account.
          </p>
          <form
            className="ws-form-grid"
            onSubmit={(e) => {
              e.preventDefault()
              void run(async () => {
                await api.post('/auth/google/link', { currentPassword: password })
                setPassword('')
                window.location.assign(
                  (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1') +
                    '/auth/google'
                )
              })
            }}
          >
            <div className="ws-field">
              <label htmlFor="link-password">Current password</label>
              <input
                id="link-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button disabled={busy} className="ws-button secondary">
              Authorize Google linking
            </button>
          </form>
        </section>
      )}
      <section className="workspace-panel">
        <h2>Consent & marketing preferences</h2>
        <p className="section-description">
          Legal document versions must be reviewed and approved before production release.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void run(async () => {
              await api.post('/auth/consent', {
                termsVersion: policies?.termsVersion,
                privacyVersion: policies?.privacyVersion,
                termsAccepted: terms,
                privacyAccepted: privacy,
                marketingConsent: marketing,
              })
              const { data } = await api.get('/auth/me')
              useAuthStore.getState().setUser(data)
              setNotice('Consent preferences saved.')
              router.replace('/dashboard')
            })
          }}
        >
          <label className="ws-checkbox">
            <input
              type="checkbox"
              checked={terms}
              required
              onChange={(e) => setTerms(e.target.checked)}
            />
            I accept the{' '}
            <Link href="/terms" target="_blank" className="underline">
              draft Terms of Service
            </Link>{' '}
            (version {policies?.termsVersion}).
          </label>
          <label className="ws-checkbox">
            <input
              type="checkbox"
              checked={privacy}
              required
              onChange={(e) => setPrivacy(e.target.checked)}
            />
            I acknowledge the{' '}
            <Link href="/privacy" target="_blank" className="underline">
              draft Privacy Policy
            </Link>{' '}
            (version {policies?.privacyVersion}).
          </label>
          <label className="ws-checkbox">
            <input
              type="checkbox"
              checked={marketing}
              onChange={(e) => setMarketing(e.target.checked)}
            />
            Optional marketing updates
          </label>
          <button disabled={busy} className="ws-button secondary">
            Save preferences
          </button>
        </form>
      </section>
      <section className="workspace-panel">
        <h2>Account deletion request</h2>
        <p className="section-description">
          Requests require your current password and administrative review. Application, payment and
          other retention-bound records are preserved.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setConfirm({
              title: 'Request account deletion review?',
              action: async () => {
                const { data } = await api.post('/auth/deletion-request', {
                  currentPassword: password,
                })
                setPassword('')
                setNotice(data.message)
              },
            })
          }}
        >
          <div className="ws-field">
            <label htmlFor="delete-password">Current password</label>
            <input
              id="delete-password"
              type="password"
              autoComplete="current-password"
              required={account?.provider !== 'google'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button disabled={busy} className="ws-button secondary">
            Request deletion review
          </button>
        </form>
      </section>
      <section className="workspace-panel">
        <h2>Recent account activity</h2>
        <ul className="record-list">
          {history.map((e) => (
            <li key={e.id}>
              <strong>{e.action.replaceAll('_', ' ')}</strong>
              <time dateTime={e.created_at}>{new Date(e.created_at).toLocaleString()}</time>
            </li>
          ))}
        </ul>
        {!history.length && <p>New authentication events will appear here.</p>}
      </section>
      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title || ''}
        description="This changes access to your account. Continue only if you recognize this action."
        confirmLabel="Confirm"
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) void run(confirm.action)
        }}
      />
    </div>
  )
}
