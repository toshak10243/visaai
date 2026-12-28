'use client'
import { ManualApplicationForm } from '@/components/applications/ManualApplicationForm';
import { useState, useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import { api } from '@/lib/axios';
import { apiErrorMessage } from '@/lib/api-error';
import { useAuthStore } from '@/store/auth.store';
import { RuleEvidence } from '@/components/eligibility/RuleEvidence';
import {
  ApplicationForms,
  EventDetail,
} from '@/components/applications/ApplicationForms';
import { applicationStatuses } from '@/lib/programme-applications';
import type {
  ProgrammeApplication,
  ApplicationEvents,
} from '@/lib/programme-applications';
export default function ApplicationsPage() {
  const user = useAuthStore((s) => s.user);
  const [items, setItems] = useState<ProgrammeApplication[] | null>(null),
    [app, setApp] = useState<ProgrammeApplication | null>(null),
    [events, setEvents] = useState<ApplicationEvents | null>(null);
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [detailLoading, setDetailLoading] = useState(false),
    [notice, setNotice] = useState('');
  const seq = useRef(0);
  const load = useCallback(async () => {
    try {
      const r = await api.get<ProgrammeApplication[]>(
        '/programme-applications',
      );
      setItems(r.data);
    } catch (e) {
      setError(
        apiErrorMessage(e, 'Could not load application tracking records.'),
      );
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);
  async function open(id: string, page = 1) {
    const request = ++seq.current;
    setDetailLoading(true);
    setError('');
    try {
      const [a, h] = await Promise.all([
        api.get<ProgrammeApplication>('/programme-applications/' + id),
        api.get<ApplicationEvents>(
          '/programme-applications/' + id + '/events',
          {
            params: { page },
          },
        ),
      ]);
      if (request === seq.current) {
        setApp(a.data);
        setEvents(h.data);
      }
    } catch (e) {
      if (request === seq.current) {
        setApp(null);
        setEvents(null);
        setError(apiErrorMessage(e, 'Could not load application details.'));
      }
    } finally {
      if (request === seq.current) setDetailLoading(false);
    }
  }
  async function action(
    path: string,
    body: Record<string, unknown>,
    method: 'post' | 'patch' = 'post',
  ) {
    if (!app) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api[method]('/programme-applications/' + app.id + '/' + path, {
        ...body,
        revision: app.revision,
      });
      await Promise.all([load(), open(app.id)]);
      setNotice(
        'Tracking record saved. No university submission or message was sent.',
      );
    } catch (e) {
      setError(
        apiErrorMessage(
          e,
          'Update failed. Refresh details before retrying; another tab may have changed this record.',
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="workspace-page eligibility-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">MANUAL APPLICATION TRACKING</p>
          <h1>Applications and offers</h1>
          <p>
            Track university applications using information you record. Statuses
            are self-reported; they are not verified university or visa
            decisions.
          </p>
        </div>
        <Link className="ws-button secondary" href="/universities">
          Create from your shortlist
        </Link>
      </header>
      {error && (
        <div className="workspace-panel" role="alert">
          <p>{error}</p>
          <button
            className="ws-button secondary"
            disabled={busy || detailLoading}
            onClick={() => {
              setError('');
              void load();
              if (app) void open(app.id);
            }}
          >
            Refresh records
          </button>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      <ManualApplicationForm onSaved={load} />
      <section className="workspace-panel">
        <h2>Your application records</h2>
        <p>
          One record per programme/intake, up to 50 records. Creating a record
          does not apply to a university.
        </p>
        {loading ? (
          <p role="status">Loading records...</p>
        ) : items?.length ? (
          <ul className="record-list">
            {items.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.programme.programme}</strong>
                  <p>
                    {item.programme.institution} / {item.programme.country} /{' '}
                    {item.programme.intakeDate}
                  </p>
                  <span>{applicationStatuses[item.status]}</span>
                </div>
                <button
                  className="ws-button secondary"
                  disabled={busy || detailLoading}
                  onClick={() => {
                    setNotice('');
                    void open(item.id);
                  }}
                >
                  {app?.id === item.id ? 'Refresh details' : 'Open record'}
                </button>
              </li>
            ))}
          </ul>
        ) : items ? (
          <div className="ws-empty">
            <h3>Your applications will appear here</h3>
            <p>
              Save a programme to your shortlist, then choose “Create
              application record” to start tracking it.
            </p>
            <Link className="ws-button secondary" href="/universities">
              Open your shortlist
            </Link>
          </div>
        ) : (
          <p>Records unavailable. Retry loading.</p>
        )}
      </section>
      {detailLoading ? (
        <p role="status">Loading application details...</p>
      ) : (
        app && (
          <>
            <section className="workspace-panel">
              <h2>{app.programme.programme}</h2>
              <p>
                {app.programme.institution} / Intake {app.programme.intakeDate}
              </p>
              <strong>
                {applicationStatuses[app.status]} / Revision {app.revision}
              </strong>
              {app.programme.selfEntered ? (
                <p>
                  You added this yourself. Requirements and fees are not attached; confirm them with
                  the university.
                </p>
              ) : (
                <>
              <p>
                Programme snapshot v{app.programme.version} was captured when
                this record was created. It does not update with subsequent rule
                changes. Confirm current requirements and fees with the
                university.
              </p>
              <details>
                <summary>Original programme requirements and sources</summary>
                <RuleEvidence rule={app.programme} />
              </details>
                </>
              )}
              {app.offer && (
                <div>
                  <h3>Recorded {app.offer.type} offer</h3>
                  <p>Reference: {app.offer.reference}</p>
                  <p>
                    Acceptance deadline:{' '}
                    {app.offer.acceptanceDeadline || 'Not recorded'}
                  </p>
                  <ul>
                    {app.offer.conditions.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                  <p className="application-note">{app.offer.notes}</p>
                  <p>
                    This is a manually entered offer record; acceptance and fee
                    payment must happen separately.
                  </p>
                </div>
              )}
            </section>
            <section className="workspace-panel">
              <h3>Checklist and deadlines</h3>
              {app.tasks?.length ? (
                <ul className="record-list">
                  {app.tasks.map((task) => (
                    <li key={task.id}>
                      <div>
                        <strong>{task.title}</strong>
                        <p>
                          {task.kind} /{' '}
                          {task.completed ? 'Completed' : 'Pending'} /{' '}
                          {task.dueDate || 'No due date'}
                          {!task.completed &&
                          task.dueDate &&
                          task.dueDate < new Date().toISOString().slice(0, 10)
                            ? ' / Overdue'
                            : ''}
                        </p>
                      </div>
                      {!['rejected', 'withdrawn'].includes(app.status) && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const f = new FormData(e.currentTarget);
                            void action(
                              'tasks/' + task.id,
                              {
                                completed: !task.completed,
                                reason: f.get('reason'),
                              },
                              'patch',
                            );
                          }}
                        >
                          <label>
                            Reason
                            <input
                              required
                              name="reason"
                              minLength={3}
                              maxLength={1500}
                              disabled={busy}
                            />
                          </label>
                          <button
                            className="ws-button secondary"
                            disabled={busy}
                          >
                            {task.completed ? 'Reopen item' : 'Mark complete'}
                          </button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No checklist items or deadlines recorded.</p>
              )}
            </section>
            <ApplicationForms
              key={app.id + '-' + app.revision}
              app={app}
              busy={busy}
              action={action}
            />
            <section className="workspace-panel">
              <h2>Activity and communication history</h2>
              <p>
                Append-only application history. Each saved change records the
                account, time, reason and revision.
              </p>
              {events?.items.length ? (
                <ol className="application-history">
                  {events.items.map((event) => (
                    <li key={event.id}>
                      <strong>
                        {event.type.replaceAll('_', ' ')} / Revision{' '}
                        {event.revision}
                      </strong>
                      <p>
                        {new Date(event.createdAt).toLocaleString()} /{' '}
                        {event.actorId === user?.id
                          ? user.email
                          : event.actorId}
                      </p>
                      <p>Reason: {event.reason}</p>
                      <EventDetail event={event} />
                    </li>
                  ))}
                </ol>
              ) : (
                <p>No history loaded.</p>
              )}
              {events && (
                <div className="button-row">
                  <button
                    className="ws-button secondary"
                    disabled={busy || events.page === 1}
                    onClick={() => void open(app.id, events.page - 1)}
                  >
                    Newer history
                  </button>
                  <span>
                    Page {events.page} / {events.total} events
                  </span>
                  <button
                    className="ws-button secondary"
                    disabled={
                      busy || events.page * events.pageSize >= events.total
                    }
                    onClick={() => void open(app.id, events.page + 1)}
                  >
                    Older history
                  </button>
                </div>
              )}
            </section>
          </>
        )
      )}
    </div>
  );
}
