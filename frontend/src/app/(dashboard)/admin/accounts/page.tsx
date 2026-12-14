'use client'
import { useEffect, useState, useCallback } from 'react'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'
import { ConfirmDialog } from '@/components/layout/ConfirmDialog'
type Account = {
  id: string
  email: string
  firstName: string
  lastName: string
  role: string
  isActive: boolean
}
type Event = {
  id: string
  action: string
  created_at: string
  user_id: string | null
  actor_id: string | null
  detail: { reason?: string }
}
export default function Accounts() {
  const user = useAuthStore((s) => s.user),
    [users, setUsers] = useState<Account[]>([]),
    [events, setEvents] = useState<Event[]>([]),
    [query, setQuery] = useState(''),
    [invite, setInvite] = useState(''),
    [reason, setReason] = useState(''),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [pending, setPending] = useState<null | {
      id: string
      action: string
      role?: string
      label: string
    }>(null)
  const load = useCallback((q = '') => Promise.all([api.get<Account[]>('/auth/admin/users',{params:{q}}),api.get<Event[]>('/auth/admin/events')]).then(([u,e])=>{setUsers(u.data);setEvents(e.data);setError('')}).catch(e=>setError(apiErrorMessage(e,'Could not load administration.'))),[])
  useEffect(() => {
    if (user?.role === 'admin') void load()
  }, [load, user?.role])
  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(apiErrorMessage(e, 'Administrative action failed.'))
    } finally {
      setBusy(false)
      setPending(null)
    }
  }
  if (user?.role !== 'admin')
    return (
      <section className="workspace-panel">
        <h1>Administrator access required</h1>
        <p>Your account cannot manage users or authentication audit logs.</p>
      </section>
    )
  return (
    <div className="workspace-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">ADMINISTRATION</p>
          <h1>Accounts & access</h1>
          <p>
            Invite consultants and manage account access. Every change requires a reason and is
            audited.
          </p>
        </div>
      </header>
      {error && (
        <p role="alert" className="workspace-alert">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="preparation-note">
          {notice}
        </p>
      )}
      <section className="workspace-panel">
        <h2>Invite a consultant</h2>
        <form
          className="ws-form-grid"
          onSubmit={(e) => {
            e.preventDefault()
            void run(async () => {
              const { data } = await api.post('/auth/admin/invitations', { email: invite })
              setNotice(data.message)
              setInvite('')
              await load(query)
            })
          }}
        >
          <div className="ws-field">
            <label htmlFor="consultant-invite">Consultant email</label>
            <input
              id="consultant-invite"
              type="email"
              required
              value={invite}
              onChange={(e) => setInvite(e.target.value)}
            />
          </div>
          <button disabled={busy} className="ws-button">
            Send invitation
          </button>
        </form>
      </section>
      <section className="workspace-panel">
        <h2>User accounts</h2>
        <form
          className="button-row"
          onSubmit={(e) => {
            e.preventDefault()
            void load(query)
          }}
        >
          <label htmlFor="account-search" className="sr-only">
            Search name or email
          </label>
          <input
            id="account-search"
            className="border-border-strong rounded border p-3"
            placeholder="Search name or email"
            value={query}
            maxLength={100}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="ws-button secondary">Search</button>
        </form>
        <div className="ws-field mt-5">
          <label htmlFor="admin-reason">Reason for the next account change (required)</label>
          <input
            id="admin-reason"
            value={reason}
            minLength={5}
            maxLength={500}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Provide a clear reason"
          />
        </div>
        <ul className="record-list">
          {users.map((account) => (
            <li key={account.id}>
              <div>
                <strong>
                  {account.firstName} {account.lastName}
                </strong>
                <p>{account.email}</p>
                <small>
                  {account.role} · {account.isActive ? 'Active' : 'Suspended'}
                </small>
              </div>
              <div className="button-row">
                <button
                  disabled={busy || reason.trim().length < 5}
                  className="ws-button secondary"
                  onClick={() =>
                    setPending({
                      id: account.id,
                      action: account.isActive ? 'suspend' : 'activate',
                      label: (account.isActive ? 'Suspend ' : 'Activate ') + account.email,
                    })
                  }
                >
                  {account.isActive ? 'Suspend' : 'Activate'}
                </button>
                <button
                  disabled={busy || reason.trim().length < 5}
                  className="ws-button secondary"
                  onClick={() =>
                    setPending({
                      id: account.id,
                      action: 'revoke_sessions',
                      label: 'Revoke all sessions for ' + account.email,
                    })
                  }
                >
                  Revoke sessions
                </button>
                <label className="sr-only" htmlFor={'role-' + account.id}>
                  Role for {account.email}
                </label>
                <select
                  id={'role-' + account.id}
                  value={account.role}
                  disabled={busy || reason.trim().length < 5}
                  onChange={(e) =>
                    setPending({
                      id: account.id,
                      action: 'role',
                      role: e.target.value,
                      label: 'Change role for ' + account.email + ' to ' + e.target.value,
                    })
                  }
                >
                  {['student', 'consultant', 'admin'].map((role) => (
                    <option key={role}>{role}</option>
                  ))}
                </select>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="workspace-panel">
        <h2>Authentication audit</h2>
        <ul className="record-list">
          {events.map((event) => (
            <li key={event.id}>
              <div>
                <strong>{event.action.replaceAll('_', ' ')}</strong>
                <p>{event.detail.reason || 'Authentication lifecycle event'}</p>
                <small>
                  Actor: {event.actor_id || 'Account/self service'} · Account:{' '}
                  {event.user_id || 'Not linked'}
                </small>
              </div>
              <time>{new Date(event.created_at).toLocaleString()}</time>
            </li>
          ))}
        </ul>
      </section>
      <ConfirmDialog
        open={!!pending}
        title={pending?.label || ''}
        description={reason}
        confirmLabel="Apply change"
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending)
            void run(async () => {
              await api.post('/auth/admin/users/' + pending.id, {
                action: pending.action,
                role: pending.role,
                reason,
              })
              setNotice('Account updated.')
              await load(query)
            })
        }}
      />
    </div>
  )
}
