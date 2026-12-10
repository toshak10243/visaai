'use client'
import { applicationStatuses, nextStatuses } from '@/lib/programme-applications'
import type { ProgrammeApplication, ApplicationEvent } from '@/lib/programme-applications'
type Action = (
  path: string,
  body: Record<string, unknown>,
  method?: 'post' | 'patch'
) => Promise<void>
const reasonField = (
  <label>
    Reason for this record
    <input name="reason" required minLength={3} maxLength={1500} />
  </label>
)
export function ApplicationForms({
  app,
  busy,
  action,
}: {
  app: ProgrammeApplication
  busy: boolean
  action: Action
}) {
  const closed = ['rejected', 'withdrawn'].includes(app.status)
  return (
    <div className="application-forms">
      {nextStatuses[app.status].length > 0 && (
        <form
          className="workspace-panel eligibility-form"
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            void action('status', { status: f.get('status'), reason: f.get('reason') }, 'patch')
          }}
        >
          <h3>Record a status update</h3>
          <p>
            Confirm the actual university portal/email outcome yourself. This action only updates
            your tracking record; it does not submit or withdraw anything with the university.
          </p>
          <fieldset disabled={busy}>
            <label>
              Next status
              <select name="status" required>
                {nextStatuses[app.status].map((s) => (
                  <option value={s} key={s}>
                    {applicationStatuses[s]}
                  </option>
                ))}
              </select>
            </label>
            {reasonField}
            <button className="ws-button">Record status</button>
          </fieldset>
        </form>
      )}
      {!closed && (
        <form
          className="workspace-panel eligibility-form"
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            void action('tasks', {
              title: f.get('title'),
              kind: f.get('kind'),
              ...(f.get('dueDate') ? { dueDate: f.get('dueDate') } : {}),
              reason: f.get('reason'),
            })
          }}
        >
          <h3>Add checklist item or deadline</h3>
          <p>Dates are tracked here. Automated reminders are not yet connected.</p>
          <fieldset disabled={busy}>
            <label>
              Title
              <input name="title" required minLength={3} maxLength={200} />
            </label>
            <label>
              Type
              <select name="kind">
                <option value="checklist">Checklist item</option>
                <option value="deadline">Deadline (date required)</option>
              </select>
            </label>
            <label>
              Due date
              <input name="dueDate" type="date" />
            </label>
            {reasonField}
            <button className="ws-button">Add item</button>
          </fieldset>
        </form>
      )}
      <form
        className="workspace-panel eligibility-form"
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          void action('communications', {
            channel: f.get('channel'),
            direction: f.get('direction'),
            occurredOn: f.get('occurredOn'),
            subject: f.get('subject'),
            body: f.get('body'),
            reason: f.get('reason'),
          })
        }}
      >
        <h3>Record communication history</h3>
        <p>Manually record an existing conversation. No email or message is sent.</p>
        <fieldset disabled={busy}>
          <label>
            Channel
            <select name="channel">
              {['email', 'phone', 'portal', 'other'].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Direction
            <select name="direction">
              {['incoming', 'outgoing', 'note'].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Communication date
            <input
              required
              name="occurredOn"
              type="date"
              max={new Date().toISOString().slice(0, 10)}
            />
          </label>
          <label>
            Subject
            <input name="subject" required minLength={3} maxLength={200} />
          </label>
          <label>
            Conversation or email notes
            <textarea name="body" required minLength={3} maxLength={4000} />
          </label>
          {reasonField}
          <button className="ws-button">Save communication record</button>
        </fieldset>
      </form>
      {['submitted', 'additional_documents_required', 'offer_received'].includes(app.status) && (
        <form
          className="workspace-panel eligibility-form"
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            void action('offer', {
              type: f.get('type'),
              conditions: String(f.get('conditions') || '')
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean),
              ...(f.get('acceptanceDeadline')
                ? { acceptanceDeadline: f.get('acceptanceDeadline') }
                : {}),
              reference: f.get('reference'),
              notes: f.get('notes'),
              reason: f.get('reason'),
            })
          }}
        >
          <h3>{app.offer ? 'Update recorded offer' : 'Record university offer'}</h3>
          <p>
            Enter the actual offer reference and outstanding conditions. This does not accept an
            offer, pay fees or verify authenticity.
          </p>
          <fieldset disabled={busy}>
            <label>
              Offer type
              <select name="type" defaultValue={app.offer?.type || 'conditional'}>
                <option value="conditional">Conditional</option>
                <option value="unconditional">Unconditional</option>
              </select>
            </label>
            <label>
              Outstanding conditions (one per line; required for conditional offers)
              <textarea
                name="conditions"
                maxLength={10000}
                defaultValue={app.offer?.conditions.join('\n') || ''}
              />
            </label>
            <label>
              Acceptance deadline
              <input
                name="acceptanceDeadline"
                type="date"
                defaultValue={app.offer?.acceptanceDeadline || ''}
              />
            </label>
            <label>
              Offer reference
              <input
                name="reference"
                required
                minLength={3}
                maxLength={200}
                defaultValue={app.offer?.reference || ''}
              />
            </label>
            <label>
              Offer notes
              <textarea
                name="notes"
                required
                minLength={3}
                maxLength={2000}
                defaultValue={app.offer?.notes || ''}
              />
            </label>
            {reasonField}
            <button className="ws-button">Save offer record</button>
          </fieldset>
        </form>
      )}
    </div>
  )
}
export function EventDetail({ event }: { event: ApplicationEvent }) {
  const p = event.payload
  if (event.type === 'communication')
    return (
      <div>
        <p>
          {String(p.channel)} / {String(p.direction)} / {String(p.occurredOn)}
        </p>
        <strong>{String(p.subject)}</strong>
        <p className="application-note">{String(p.body)}</p>
        <small>Manual record only; delivery is not tracked.</small>
      </div>
    )
  if (event.type === 'status')
    return (
      <p>
        {String(p.previous)} to {String(p.status)}
      </p>
    )
  if (event.type === 'task_added')
    return (
      <p>
        {String(p.title)} ({String(p.kind)}) {p.dueDate ? String(p.dueDate) : 'No due date'}
      </p>
    )
  if (event.type === 'task_updated')
    return (
      <p>
        {String(p.title)}: {p.completed ? 'completed' : 'reopened'}
      </p>
    )
  if (event.type === 'offer') {
    const offer = p.offer as ProgrammeApplication['offer']
    return offer ? (
      <div>
        <p>
          {offer.type} / {offer.reference} / Deadline: {offer.acceptanceDeadline || 'Not recorded'}
        </p>
        <ul>
          {offer.conditions.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
        <p className="application-note">{offer.notes}</p>
      </div>
    ) : null
  }
  return (
    <p>Tracking record created from published programme version {String(p.programmeVersion)}.</p>
  )
}
