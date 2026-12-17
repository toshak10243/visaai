'use client'
import { StudentOverview } from '@/components/dashboard/StudentOverview'
import type { Summary } from '@/lib/dashboard'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'
import { workspaceGroups } from '@/lib/workspace-navigation'
import { WorkspaceLoading } from '@/components/layout/WorkspaceLoading'

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  return ['admin', 'consultant'].includes(user?.role || '') ? (
    <StaffOverview />
  ) : (
    <StudentDashboard />
  )
}
function StaffOverview() {
  const user = useAuthStore((s) => s.user)
  const groups = workspaceGroups(user?.role).filter((g) => g.label !== 'Account')
  return (
    <div className="workspace-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">
            {user?.role === 'admin' ? 'ADMINISTRATION' : 'CONSULTANT WORKSPACE'}
          </p>
          <h1>Welcome, {user?.firstName || 'there'}</h1>
          <p>
            Review assigned student records, manage preparation decisions and keep programme
            information up to date.
          </p>
        </div>
        <Link className="ws-button" href="/reviews">
          Open review queue
        </Link>
      </header>
      <aside className="preparation-note">
        <p>
          Student records remain permission-scoped. Use your assigned-student workspace for
          application support; reviewing a document does not certify authenticity or a visa outcome.
        </p>
      </aside>
      {groups.map((group) => (
        <section key={group.label}>
          <div className="journey-section-title">
            <div>
              <h2>{group.label}</h2>
              <p>Open the appropriate workspace to view current records and actions.</p>
            </div>
          </div>
          <div className="journey-tools">
            {group.items
              .filter((item) => item.href !== '/dashboard')
              .map((item) => (
                <Link className="journey-tool" href={item.href} key={item.href}>
                  <strong>{item.label}</strong>
                  <span>
                    {item.href === '/reviews'
                      ? 'Inspect submitted documents, findings and correction history.'
                      : item.href === '/consultants'
                        ? 'Access student assignments and application support.'
                        : item.href === '/documents/policies'
                          ? 'Manage company-approved document usage policies.'
                          : 'Maintain sourced programme requirements and published versions.'}
                  </span>
                  <small>
                    Open workspace <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
                  </small>
                </Link>
              ))}
          </div>
        </section>
      ))}
      <section className="workspace-panel">
        <h2>Keep preparation decisions traceable</h2>
        <p>
          Use reasons and supporting sources when reviewing a record. Students see the status and
          next action through their own workspace.
        </p>
        <Link className="ws-text-button" href="/notifications">
          View your notifications
        </Link>
      </section>
    </div>
  )
}
function StudentDashboard() {
  const user = useAuthStore((s) => s.user)
  const [data, setData] = useState<Summary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const load = useCallback(
    () =>
      api
        .get<Summary>('/profiles/dashboard')
        .then(({ data }) => {
          setData(data)
          setError(null)
        })
        .catch((cause) => {
          setError(apiErrorMessage(cause, 'Could not load your dashboard. Please retry.'))
        })
        .finally(() => {
          setLoading(false)
        }),
    []
  )
  useEffect(() => {
    void load()
  }, [load])
  if (loading && !data) return <WorkspaceLoading />
  if (error && !data)
    return (
      <div className="workspace-panel" role="alert">
        <h1>Dashboard unavailable</h1>
        <p>{error}</p>
        <button
          className="ws-button secondary"
          onClick={() => {
            setLoading(true)
            void load()
          }}
        >
          Retry dashboard
        </button>
      </div>
    )
  if (!data) return null
  return (
    <StudentOverview
      data={data}
      firstName={user?.firstName || 'there'}
      plan={user?.plan || 'free'}
      error={error}
      refreshing={loading}
      onRefresh={() => {
        setLoading(true)
        void load()
      }}
    />
  )
}
