'use client'
import { useState, useCallback, useEffect, useRef } from 'react'
import Link from 'next/link'
import { EmailHistory } from '@/components/notifications/EmailHistory'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
type Inbox = {
  items: {
    id: string
    type: string
    title: string
    body: string
    href: string
    createdAt: string
    readAt: string | null
  }[]
  total: number
  unread: number
  page: number
  pageSize: number
}
export default function NotificationsPage() {
  const [page, setPage] = useState(1),
    [inbox, setInbox] = useState<Inbox | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const sequence = useRef(0)
  const load = useCallback(async () => {
    const request = ++sequence.current
    try {
      const response = await api.get<Inbox>('/notifications', { params: { page } })
      if (request === sequence.current) setInbox(response.data)
    } catch (e) {
      if (request === sequence.current)
        setError(apiErrorMessage(e, 'Could not load notifications.'))
    }
  }, [page])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  async function read(id?: string) {
    setBusy(true)
    setError('')
    try {
      await api.patch(id ? '/notifications/' + id + '/read' : '/notifications/read-all')
      await load()
      window.dispatchEvent(new Event('abroados-notifications-read'))
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not mark notifications as read.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="workspace-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">YOUR INBOX</p>
          <h1>Notifications</h1>
          <p>
            View your workspace updates and business email status. Configure your notification
            preferences in settings.
          </p>
        </div>
        <Link href="/settings" className="ws-button secondary">
          Notification settings
        </Link>
      </header>
      {error && <p role="alert">{error}</p>}
      <section className="workspace-panel">
        <div className="button-row">
          <button
            className="ws-button secondary"
            disabled={busy}
            onClick={() => {
              setError('')
              void load()
            }}
          >
            Refresh
          </button>
          <button
            className="ws-button secondary"
            disabled={busy || !inbox?.unread}
            onClick={() => void read()}
          >
            Mark all read
          </button>
          <span>{inbox?.unread ?? '...'} unread</span>
        </div>
        {inbox ? (
          inbox.items.length ? (
            <ul className="notice-list">
              {inbox.items.map((item) => (
                <li key={item.id} className={item.readAt ? undefined : 'unread'}>
                  <div>
                    <strong>
                      {!item.readAt && <span className="sr-only">Unread: </span>}
                      {item.title}
                    </strong>
                    <p>{item.body}</p>
                    <small>{new Date(item.createdAt).toLocaleString()}</small>
                    <p>
                      <Link href={item.href}>Open</Link>
                    </p>
                  </div>
                  {!item.readAt && (
                    <button
                      className="ws-button secondary"
                      disabled={busy}
                      onClick={() => void read(item.id)}
                    >
                      Mark read
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>No notifications on this page.</p>
          )
        ) : (
          <p>Inbox has not loaded.</p>
        )}
        <div className="button-row">
          <button
            className="ws-button secondary"
            disabled={busy || page === 1}
            onClick={() => {
              setInbox(null)
              setPage((p) => p - 1)
            }}
          >
            Newer
          </button>
          <span>Page {page}</span>
          <button
            className="ws-button secondary"
            disabled={busy || !inbox || page * inbox.pageSize >= inbox.total}
            onClick={() => {
              setInbox(null)
              setPage((p) => p + 1)
            }}
          >
            Older
          </button>
        </div>
      </section>
      <EmailHistory />
    </div>
  )
}
