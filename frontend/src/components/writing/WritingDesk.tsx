'use client'
// Students write their SOP, LOR and CV here; mentors review what was sent.
// Nothing is generated: the guide questions only help the student write their own words.
import { useEffect, useState } from 'react'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'

type Kind = 'sop' | 'lor' | 'cv'
type Doc = {
  id: string
  kind: Kind
  title: string
  content: string
  recommender: string | null
  recommenderApproved: boolean
  status: string
  revision: number
  studentName?: string
  history: { action: string; comment: string | null; at: string }[]
}
const kinds: Record<Kind, { name: string; guide: string[] }> = {
  sop: {
    name: 'Statement of Purpose (SOP)',
    guide: [
      'Why this course, and why now?',
      'What have you studied or worked on that leads to it?',
      'Why this university and country?',
      'What do you plan to do afterwards?',
    ],
  },
  lor: {
    name: 'Letter of Recommendation (LOR)',
    guide: [
      'How does the recommender know you, and for how long?',
      'Which real examples of your work can they speak about?',
      'The recommender must read, correct and agree to the letter before it is used.',
    ],
  },
  cv: {
    name: 'CV / Resume',
    guide: [
      'Contact details',
      'Education with years and marks',
      'Work experience and projects, newest first',
      'Skills, awards and activities',
    ],
  },
}
const statuses: Record<string, string> = {
  draft: 'Draft',
  submitted: 'With your mentor',
  changes_requested: 'Changes requested',
  approved: 'Approved by mentor',
}

function download(doc: Doc, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${doc.title.replace(/[^\p{L}\p{N} _-]/gu, '')}.txt`
  a.click()
  URL.revokeObjectURL(url)
}

export function WritingDesk() {
  const role = useAuthStore((s) => s.user?.role)
  const [docs, setDocs] = useState<Doc[] | null>(null)
  const [openId, setOpenId] = useState('')
  const [edit, setEdit] = useState({ content: '', recommender: '', recommenderApproved: false })
  const [dirty, setDirty] = useState(false)
  const [comment, setComment] = useState('')
  const [fresh, setFresh] = useState<{ kind: Kind; title: string }>({ kind: 'sop', title: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const staff = role === 'admin' || role === 'consultant'

  useEffect(() => {
    api
      .get<Doc[]>('/writing')
      .then((r) => setDocs(r.data))
      .catch((e) => setError(apiErrorMessage(e, 'Could not load your writing.')))
  }, [])

  async function send(request: () => Promise<{ data: Doc[] }>) {
    setBusy(true)
    setError('')
    try {
      setDocs((await request()).data)
      setDirty(false)
      return true
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not save. Your text is still on this screen.'))
      return false
    } finally {
      setBusy(false)
    }
  }

  const doc = docs?.find((d) => d.id === openId)

  function open(next: Doc) {
    if (dirty && !window.confirm('Leave without saving your changes?')) return
    setOpenId(next.id)
    setEdit({
      content: next.content,
      recommender: next.recommender || '',
      recommenderApproved: next.recommenderApproved,
    })
    setComment('')
    setDirty(false)
  }
  const change = (value: Partial<typeof edit>) => {
    setEdit({ ...edit, ...value })
    setDirty(true)
  }

  if (!docs)
    return (
      <div className="discovery">
        <p role={error ? 'alert' : 'status'}>{error || 'Loading…'}</p>
      </div>
    )

  return (
    <div className="discovery">
      <header className="workspace-title">
        <div>
          <p className="workspace-eyebrow">SOP, LOR &amp; CV</p>
          <h1>{staff ? 'Writing waiting for review' : 'Write your application documents'}</h1>
          <p>
            {staff
              ? 'Read what the student wrote, then approve it or say what to change.'
              : '1. Write in your own words. 2. Send to your mentor. 3. Download once approved.'}
          </p>
        </div>
      </header>
      {error && (
        <p role="alert" className="workspace-alert">
          {error}
        </p>
      )}
      {!staff && (
        <section className="workspace-panel">
          <h2>Start a new one</h2>
          <div className="discovery-form">
            <label>
              What are you writing?
              <select
                value={fresh.kind}
                onChange={(e) => setFresh({ ...fresh, kind: e.target.value as Kind })}
              >
                {Object.entries(kinds).map(([key, k]) => (
                  <option key={key} value={key}>
                    {k.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Short name
              <input
                placeholder="For example SOP for Toronto"
                value={fresh.title}
                onChange={(e) => setFresh({ ...fresh, title: e.target.value })}
              />
            </label>
          </div>
          <button
            className="ws-button"
            disabled={busy || fresh.title.trim().length < 3}
            onClick={async () => {
              if (await send(() => api.post<Doc[]>('/writing', fresh)))
                setFresh({ ...fresh, title: '' })
            }}
          >
            Create
          </button>
        </section>
      )}
      <section className="workspace-panel">
        <h2>{staff ? 'Submitted by students' : 'Your documents'}</h2>
        {docs.length ? (
          <div className="discovery-actions">
            {docs.map((d) => (
              <button
                key={d.id}
                className="ws-button secondary"
                aria-current={d.id === openId ? 'true' : undefined}
                onClick={() => open(d)}
              >
                {d.studentName ? `${d.studentName}: ` : ''}
                {d.title} · {statuses[d.status]}
              </button>
            ))}
          </div>
        ) : (
          <p className="ws-muted">
            {staff ? 'Nothing is waiting.' : 'Nothing yet. Create your first one above.'}
          </p>
        )}
      </section>
      {doc && (
        <section className="workspace-panel">
          <p className="workspace-eyebrow">{statuses[doc.status]}</p>
          <h2>{doc.title}</h2>
          <p>{kinds[doc.kind].name}. Cover these points:</p>
          <ul className="writing-guide">
            {kinds[doc.kind].guide.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
          {doc.history.find((h) => h.comment) && (
            <p className="workspace-alert route-current">
              Mentor’s comment: {doc.history.find((h) => h.comment)!.comment}
            </p>
          )}
          <textarea
            className="writing-text"
            aria-label="Your text"
            maxLength={20000}
            readOnly={staff || doc.status === 'submitted'}
            value={staff ? doc.content : edit.content}
            onChange={(e) => change({ content: e.target.value })}
          />
          <p>
            {(staff ? doc.content : edit.content).trim().split(/\s+/).filter(Boolean).length} words
          </p>
          {doc.kind === 'lor' && (
            <>
              <label>
                Recommender (name and role)
                <input
                  readOnly={staff || doc.status === 'submitted'}
                  value={staff ? doc.recommender || '' : edit.recommender}
                  onChange={(e) => change({ recommender: e.target.value })}
                />
              </label>
              <label className="enquiry-consent">
                <input
                  type="checkbox"
                  disabled={staff || doc.status === 'submitted'}
                  checked={staff ? doc.recommenderApproved : edit.recommenderApproved}
                  onChange={(e) => change({ recommenderApproved: e.target.checked })}
                />
                <span>The recommender has read this exact letter and agreed to it</span>
              </label>
            </>
          )}
          {staff ? (
            <>
              <label>
                Comment for the student
                <textarea value={comment} onChange={(e) => setComment(e.target.value)} />
              </label>
              <div className="discovery-actions">
                {(['approved', 'changes_requested'] as const).map((decision) => (
                  <button
                    key={decision}
                    className={decision === 'approved' ? 'ws-button' : 'ws-button secondary'}
                    disabled={busy || (decision === 'changes_requested' && !comment.trim())}
                    onClick={async () => {
                      if (
                        await send(() =>
                          api.post<Doc[]>(`/writing/${doc.id}/review`, {
                            decision,
                            comment: comment || undefined,
                            revision: doc.revision,
                          })
                        )
                      )
                        setOpenId('')
                    }}
                  >
                    {decision === 'approved' ? 'Approve' : 'Ask for changes'}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="discovery-actions">
              <button
                className="ws-button"
                disabled={busy || !dirty || doc.status === 'submitted'}
                onClick={() =>
                  void send(() =>
                    api.put<Doc[]>(`/writing/${doc.id}`, { ...edit, revision: doc.revision })
                  )
                }
              >
                Save
              </button>
              <button
                className="ws-button secondary"
                disabled={busy || dirty || !['draft', 'changes_requested'].includes(doc.status)}
                onClick={() =>
                  void send(() =>
                    api.post<Doc[]>(`/writing/${doc.id}/submit`, { revision: doc.revision })
                  )
                }
              >
                Send to mentor
              </button>
              <button
                className="ws-button secondary"
                disabled={!edit.content.trim()}
                onClick={() => download(doc, edit.content)}
              >
                Download
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
