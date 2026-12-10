'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'
import { ApplicationForms, EventDetail } from '@/components/applications/ApplicationForms'
import { applicationStatuses } from '@/lib/programme-applications'
import type {
  ProgrammeApplication,
  ApplicationTask,
  ApplicationEvents,
} from '@/lib/programme-applications'
type Person = { id: string; firstName: string; lastName: string; email: string }
type Assignment = {
  studentId: string
  consultantId: string | null
  revision: number
  student: Person
  consultant: Person | null
}
type AssignmentPage = { items: Assignment[]; total: number; page: number; pageSize: number }
type Directory = { items: Person[]; total: number; page: number; pageSize: number }
type Workspace = {
  student: Person
  applications: ProgrammeApplication[]
  pendingTasks: ApplicationTask[]
}
type AssignmentHistory = {
  items: {
    id: string
    revision: number
    consultantId: string | null
    previousConsultantId: string | null
    actorId: string
    createdAt: string
    reason: string
  }[]
  total: number
  page: number
  pageSize: number
}
function DirectoryPicker({
  role,
  onSelect,
  disabled,
}: {
  role: 'student' | 'consultant'
  onSelect: (id: string) => void
  disabled: boolean
}) {
  const [data, setData] = useState<Directory | null>(null),
    [selected, setSelected] = useState(''),
    [refresh, setRefresh] = useState(0),
    [query, setQuery] = useState(''),
    [search, setSearch] = useState(''),
    [page, setPage] = useState(1),
    [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void api
      .get<Directory>('/consultants/directory', { params: { role, search, page } })
      .then((r) => {
        if (active) setData(r.data)
      })
      .catch((e) => {
        if (active) setError(apiErrorMessage(e, 'Directory unavailable.'))
      })
    return () => {
      active = false
    }
  }, [role, search, page, refresh])
  return (
    <section className="workspace-panel eligibility-form">
      <h3>Select {role}</h3>
      {error && <p role="alert">{error}</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          setData(null)
          setPage(1)
          setSearch(query.trim())
          setSelected('')
          onSelect('')
          setError('')
          setRefresh((n) => n + 1)
        }}
      >
        <label>
          Search name/email
          <input
            disabled={disabled}
            maxLength={100}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button disabled={disabled} className="ws-button secondary">
          Search
        </button>
      </form>
      <label>
        {role}
        <select
          disabled={disabled || !data}
          value={selected}
          onChange={(e) => {
            setSelected(e.target.value)
            onSelect(e.target.value)
          }}
        >
          <option value="">
            {role === 'consultant' ? 'Choose consultant (or unassign below)' : 'Choose a student'}
          </option>
          {data?.items.map((p) => (
            <option key={p.id} value={p.id}>
              {p.firstName} {p.lastName} / {p.email}
            </option>
          ))}
        </select>
      </label>
      <div className="button-row">
        <button
          className="ws-button secondary"
          disabled={disabled || page === 1}
          onClick={() => {
            setData(null)
            setSelected('')
            onSelect('')
            setPage((p) => p - 1)
          }}
        >
          Previous
        </button>
        <span>Page {page}</span>
        <button
          className="ws-button secondary"
          disabled={disabled || !data || page * data.pageSize >= data.total}
          onClick={() => {
            setData(null)
            setSelected('')
            onSelect('')
            setPage((p) => p + 1)
          }}
        >
          Next
        </button>
      </div>
    </section>
  )
}
export default function ConsultantsPage() {
  const user = useAuthStore((s) => s.user),
    admin = user?.role === 'admin',
    allowed = admin || user?.role === 'consultant'
  const [data, setData] = useState<AssignmentPage | null>(null),
    [page, setPage] = useState(1),
    [workspace, setWorkspace] = useState<Workspace | null>(null),
    [app, setApp] = useState<ProgrammeApplication | null>(null),
    [events, setEvents] = useState<ApplicationEvents | null>(null)
  const [studentId, setStudentId] = useState(''),
    [consultantId, setConsultantId] = useState(''),
    [current, setCurrent] = useState<{ revision: number; consultantId: string | null } | null>(
      null
    ),
    [history, setHistory] = useState<AssignmentHistory | null>(null)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('')
  const seq = useRef(0)
  const load = useCallback(async () => {
    if (!allowed) return
    try {
      setData(
        (await api.get<AssignmentPage>('/consultants/assignments', { params: { page } })).data
      )
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not load assignments.'))
    }
  }, [allowed, page])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  async function loadAssignment(id: string, p = 1) {
    const n = ++seq.current
    setCurrent(null)
    setHistory(null)
    try {
      const [c, h] = await Promise.all([
        api.get<{ revision: number; consultantId: string | null }>(
          '/consultants/assignments/' + id
        ),
        api.get<AssignmentHistory>('/consultants/assignments/' + id + '/history', {
          params: { page: p },
        }),
      ])
      if (n === seq.current) {
        setCurrent(c.data)
        setHistory(h.data)
      }
    } catch (e) {
      if (n === seq.current)
        setError(apiErrorMessage(e, 'Could not load assignment revision/history.'))
    }
  }
  async function assign(e: React.FormEvent<HTMLFormElement>, unassign = false) {
    e.preventDefault()
    if (!current) return
    const f = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await api.post('/consultants/assignments', {
        studentId,
        consultantId: unassign ? null : consultantId,
        expectedRevision: current.revision,
        reason: f.get('reason'),
      })
      setNotice('Assignment saved. Previous consultant access is revoked for new requests.')
      setWorkspace(null)
      setApp(null)
      await Promise.all([load(), loadAssignment(studentId)])
    } catch (err) {
      setError(
        apiErrorMessage(
          err,
          'Assignment update failed. Refresh the current revision before retrying.'
        )
      )
    } finally {
      setBusy(false)
    }
  }
  async function openStudent(id: string) {
    setBusy(true)
    setError('')
    setWorkspace(null)
    setApp(null)
    setEvents(null)
    try {
      setWorkspace((await api.get<Workspace>('/consultants/students/' + id)).data)
    } catch (e) {
      setError(apiErrorMessage(e, 'Student workspace unavailable; assignment may have changed.'))
    } finally {
      setBusy(false)
    }
  }
  async function openApp(id: string, p = 1) {
    setBusy(true)
    setError('')
    try {
      const [a, h] = await Promise.all([
        api.get<ProgrammeApplication>('/consultants/applications/' + id),
        api.get<ApplicationEvents>('/consultants/applications/' + id + '/events', {
          params: { page: p },
        }),
      ])
      setApp(a.data)
      setEvents(h.data)
    } catch (e) {
      setApp(null)
      setEvents(null)
      setError(apiErrorMessage(e, 'Application access unavailable. Refresh assignments.'))
    } finally {
      setBusy(false)
    }
  }
  async function action(
    path: string,
    body: Record<string, unknown>,
    method: 'post' | 'patch' = 'post'
  ) {
    if (!app) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await api[method]('/consultants/applications/' + app.id + '/' + path, {
        ...body,
        revision: app.revision,
      })
      await openApp(app.id)
      setNotice(
        'Manual tracking update saved; student in-app notification follows their preference.'
      )
    } catch (e) {
      setError(
        apiErrorMessage(
          e,
          'Update failed. Refresh details and check your assignment before retrying.'
        )
      )
    } finally {
      setBusy(false)
    }
  }
  if (!allowed)
    return (
      <section className="workspace-panel">
        <h1>Consultant access required</h1>
        <p>This workspace is available to consultants and administrators.</p>
      </section>
    )
  return (
    <div className="workspace-page eligibility-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">CONSULTANT WORKSPACE</p>
          <h1>{admin ? 'Assignments and student support' : 'Your assigned students'}</h1>
          <p>
            Student assignments cover submitted documents and university application tracking.
            Permissions are checked on every request.
          </p>
        </div>
        <Link href="/reviews" className="ws-button secondary">
          Document review queue
        </Link>
      </header>
      {error && (
        <div className="workspace-panel" role="alert">
          <p>{error}</p>
          <button
            className="ws-button secondary"
            disabled={busy}
            onClick={() => {
              setError('')
              setWorkspace(null)
              setApp(null)
              void load()
              if (admin && studentId) void loadAssignment(studentId)
            }}
          >
            Refresh assignments
          </button>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {admin && (
        <>
          <div className="application-forms">
            <DirectoryPicker
              role="student"
              disabled={busy}
              onSelect={(id) => {
                setStudentId(id)
                setCurrent(null)
                if (id) void loadAssignment(id)
              }}
            />
            <DirectoryPicker role="consultant" disabled={busy} onSelect={setConsultantId} />
          </div>
          <section className="workspace-panel eligibility-form">
            <h2>Assign, reassign or unassign</h2>
            <p>
              Selected student: {studentId || 'None'} / Current consultant:{' '}
              {current?.consultantId || 'Unassigned'} / Revision:{' '}
              {current?.revision ?? 'Not loaded'}
            </p>
            <form onSubmit={(e) => void assign(e)}>
              <label>
                Reason
                <input name="reason" required minLength={3} maxLength={1500} disabled={busy} />
              </label>
              <button
                className="ws-button"
                disabled={busy || !studentId || !consultantId || !current}
              >
                Assign selected consultant
              </button>
            </form>
            <form onSubmit={(e) => void assign(e, true)}>
              <label>
                Unassignment reason
                <input name="reason" required minLength={3} maxLength={1500} disabled={busy} />
              </label>
              <button className="ws-button secondary" disabled={busy || !current?.consultantId}>
                Unassign consultant
              </button>
            </form>
            {history && (
              <details>
                <summary>Assignment audit history ({history.total})</summary>
                <ol>
                  {history.items.map((h) => (
                    <li key={h.id}>
                      <p>
                        Revision {h.revision} / {new Date(h.createdAt).toLocaleString()}
                      </p>
                      <p>
                        {h.previousConsultantId || 'Unassigned'} to {h.consultantId || 'Unassigned'}
                      </p>
                      <p>
                        Admin account: {h.actorId} / Reason: {h.reason}
                      </p>
                    </li>
                  ))}
                </ol>
                <button
                  disabled={busy || history.page === 1}
                  onClick={() => void loadAssignment(studentId, history.page - 1)}
                >
                  Newer
                </button>
                <button
                  disabled={busy || history.page * history.pageSize >= history.total}
                  onClick={() => void loadAssignment(studentId, history.page + 1)}
                >
                  Older
                </button>
              </details>
            )}
          </section>
        </>
      )}
      <section className="workspace-panel">
        <h2>{admin ? 'Student assignments' : 'Assigned students'}</h2>
        {data ? (
          data.items.length ? (
            <ul className="record-list">
              {data.items.map((a) => (
                <li key={a.studentId}>
                  <div>
                    <strong>
                      {a.student.firstName} {a.student.lastName}
                    </strong>
                    <p>{a.student.email}</p>
                    <p>
                      Consultant:{' '}
                      {a.consultant
                        ? `${a.consultant.firstName} ${a.consultant.lastName}`
                        : 'Unassigned'}{' '}
                      / revision {a.revision}
                    </p>
                  </div>
                  <button
                    className="ws-button secondary"
                    disabled={busy}
                    onClick={() => void openStudent(a.studentId)}
                  >
                    Open student workspace
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>No assigned students on this page.</p>
          )
        ) : (
          <p>Assignments not loaded.</p>
        )}
        <div className="button-row">
          <button
            className="ws-button secondary"
            disabled={busy || page === 1}
            onClick={() => {
              setData(null)
              setPage((p) => p - 1)
            }}
          >
            Previous
          </button>
          <span>Page {page}</span>
          <button
            className="ws-button secondary"
            disabled={busy || !data || page * data.pageSize >= data.total}
            onClick={() => {
              setData(null)
              setPage((p) => p + 1)
            }}
          >
            Next
          </button>
        </div>
      </section>
      {workspace && (
        <section className="workspace-panel">
          <h2>
            {workspace.student.firstName} {workspace.student.lastName}
          </h2>
          <p>{workspace.student.email}</p>
          <Link href="/reviews">Open submitted document reviews</Link>
          <h3>Pending application items (up to 100)</h3>
          {workspace.pendingTasks.length ? (
            <ul>
              {workspace.pendingTasks.map((t) => (
                <li key={t.id}>
                  {t.title} / {t.dueDate || 'No due date'}
                </li>
              ))}
            </ul>
          ) : (
            <p>No pending application tasks.</p>
          )}
          <h3>University application records</h3>
          <ul className="record-list">
            {workspace.applications.map((a) => (
              <li key={a.id}>
                <div>
                  <strong>{a.programme.programme}</strong>
                  <p>
                    {a.programme.institution} / {applicationStatuses[a.status]}
                  </p>
                </div>
                <button
                  className="ws-button secondary"
                  disabled={busy}
                  onClick={() => void openApp(a.id)}
                >
                  Open application
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {app && (
        <>
          <section className="workspace-panel">
            <h2>{app.programme.programme}</h2>
            <p>
              {app.programme.institution} / {applicationStatuses[app.status]} / revision{' '}
              {app.revision}
            </p>
            <p>
              Manual tracking only; updates do not send emails, submit applications or accept
              offers.
            </p>
            {app.offer && (
              <p>
                Recorded offer: {app.offer.type} / {app.offer.reference} / Acceptance deadline:{' '}
                {app.offer.acceptanceDeadline || 'Not recorded'}
              </p>
            )}
            <button
              className="ws-button secondary"
              disabled={busy}
              onClick={() => void openApp(app.id)}
            >
              Refresh details
            </button>
            <ul className="record-list">
              {app.tasks?.map((t) => (
                <li key={t.id}>
                  <div>
                    {t.title} / {t.completed ? 'Completed' : 'Pending'} /{' '}
                    {t.dueDate || 'No due date'}
                  </div>
                  {!['rejected', 'withdrawn'].includes(app.status) && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        const f = new FormData(e.currentTarget)
                        void action(
                          'tasks/' + t.id,
                          { completed: !t.completed, reason: f.get('reason') },
                          'patch'
                        )
                      }}
                    >
                      <label>
                        Reason
                        <input
                          name="reason"
                          required
                          minLength={3}
                          maxLength={1500}
                          disabled={busy}
                        />
                      </label>
                      <button className="ws-button secondary" disabled={busy}>
                        {t.completed ? 'Reopen' : 'Complete'}
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </section>
          <ApplicationForms
            key={app.id + '-' + app.revision}
            app={app}
            busy={busy}
            action={action}
          />
          {events && (
            <section className="workspace-panel">
              <h2>Application history</h2>
              <ol>
                {events.items.map((event) => (
                  <li key={event.id}>
                    <p>
                      Revision {event.revision} / {event.actorId} /{' '}
                      {new Date(event.createdAt).toLocaleString()}
                    </p>
                    <p>{event.reason}</p>
                    <EventDetail event={event} />
                  </li>
                ))}
              </ol>
              <button
                disabled={busy || events.page === 1}
                onClick={() => void openApp(app.id, events.page - 1)}
              >
                Newer
              </button>
              <button
                disabled={busy || events.page * events.pageSize >= events.total}
                onClick={() => void openApp(app.id, events.page + 1)}
              >
                Older
              </button>
            </section>
          )}
        </>
      )}
    </div>
  )
}
