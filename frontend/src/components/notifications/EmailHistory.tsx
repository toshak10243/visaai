'use client'
import { useEffect, useState, useCallback } from 'react'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
type History = {
  items: {
    id: string
    title: string
    status: string
    attempts: number
    lastErrorCode: string | null
    acceptedAt: string | null
    createdAt: string
  }[]
  page: number
  total: number
  pageSize: number
  enabled: boolean
  configured: boolean
  notice: string
}
export function EmailHistory() {
  const [data, setData] = useState<History | null>(null),
    [error, setError] = useState(''),
    [page, setPage] = useState(1)
  const load = useCallback(async () => {
    try {
      setData((await api.get<History>('/notifications/email-history', { params: { page } })).data)
      setError('')
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not load email delivery history.'))
    }
  }, [page])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  return (
    <section className="workspace-panel">
      <h2>Business email delivery history</h2>
      <p>{data?.notice || 'SMTP acceptance is different from confirmed inbox delivery.'}</p>
      {data && !data.enabled && (
        <p>Email worker is disabled; queued updates are waiting for activation.</p>
      )}
      {data && !data.configured && <p>SMTP configuration is incomplete.</p>}
      {error && <p role="alert">{error}</p>}
      <button className="ws-button secondary" onClick={() => void load()}>
        Refresh email status
      </button>
      {data?.items.length ? (
        <ul className="record-list">
          {data.items.map((item) => (
            <li key={item.id}>
              <div>
                <strong>{item.title}</strong>
                <p>
                  Status: {item.status === 'accepted' ? 'Accepted by SMTP' : item.status} /
                  Attempts: {item.attempts}
                </p>
                {item.lastErrorCode && <p>Result code: {item.lastErrorCode}</p>}
                <small>{new Date(item.createdAt).toLocaleString()}</small>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p>No email records on this page.</p>
      )}
      <div className="button-row">
        <button
          disabled={page === 1}
          onClick={() => {
            setData(null)
            setPage((p) => p - 1)
          }}
        >
          Newer emails
        </button>
        <span>Page {page}</span>
        <button
          disabled={!data || page * data.pageSize >= data.total}
          onClick={() => {
            setData(null)
            setPage((p) => p + 1)
          }}
        >
          Older emails
        </button>
      </div>
    </section>
  )
}
