'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ProfileAvatar } from './ProfileAvatar'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useStudentProfile } from '@/components/providers/StudentProfileProvider'
import { useAuthStore } from '@/store/auth.store'

type Value = string | number | boolean | string[] | null
type RecordData = Record<string, Value>
type Field = {
  key: string
  label: string
  type: string
  options?: string[]
  required?: boolean
  min?: number
  max?: number
}
type Section = {
  key: string
  title: string
  description: string
  multiple: boolean
  fields: Field[]
}
type Portfolio = {
  legacy?: {
    annualBudgetInr?: number
    sourceOfFunds?: string
    careerGoals?: string
    priorRefusalDetails?: string
    academicGapMonths?: number
    workExperience?: {
      company: string
      role: string
      durationMonths: number
      description: string
    }[]
  }
  revision: number
  step: number
  completedAt: string | null
  account: {
    firstName: string
    lastName: string
    email: string
    phone: string | null
    isEmailVerified: boolean
  }
  schema: Section[]
  records: Record<string, RecordData[]>
  completion: {
    percentage: number
    sections: { key: string; label: string; complete: boolean; missing: string[] }[]
  }
}
export function StudentPortfolio({ wizard = false }: { wizard?: boolean }) {
  const [data, setData] = useState<Portfolio | null>(null)
  const [draft, setDraft] = useState<RecordData[]>([])
  const [step, setStep] = useState(0)
  const [status, setStatus] = useState('Loading saved profile...')
  const [error, setError] = useState('')
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const photoInput = useRef<HTMLInputElement>(null)
  const [conflict, setConflict] = useState(false)
  const generation = useRef(0)
  const lock = useRef(false)
  const { reload: reloadSummary } = useStudentProfile()
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const load = useCallback(
    () =>
      api
        .get<Portfolio>('/profiles/portfolio')
        .then(({ data: result }) => {
          const requested = Number(new URLSearchParams(window.location.search).get('step'))
          const index =
            requested >= 1 && requested <= 8 && Number.isInteger(requested)
              ? requested - 1
              : Math.max(0, Math.min(7, result.step - 1))
          setData(result)
          setStep(index)
          setDraft(result.records[result.schema[index].key])
          setDirty(false)
          setConflict(false)
          setError('')
          setStatus('Saved')
        })
        .catch((cause) => {
          setError(apiErrorMessage(cause, 'Could not load your profile. Please retry.'))
        }),
    []
  )
  useEffect(() => {
    void load()
  }, [load])
  const section = data?.schema[step]
  const save = useCallback(
    async (next = step, exit = false, finish = false) => {
      if (!data || !section || lock.current || conflict) return false
      lock.current = true
      setBusy(true)
      setStatus('Saving...')
      setError('')
      const atGeneration = generation.current
      try {
        const { data: saved } = await api.put<Portfolio>('/profiles/portfolio/' + section.key, {
          revision: data.revision,
          step: next + 1,
          records: draft,
        })
        setData(saved)
        if (atGeneration === generation.current) {
          setDirty(false)
          setDraft(saved.records[saved.schema[next].key])
          setStep(next)
          setStatus('Saved')
        } else setStatus('New edits waiting to save')
        if (finish) {
          const { data: completed } = await api.post<Portfolio>('/profiles/portfolio/complete', {
            revision: saved.revision,
          })
          setData(completed)
          await reloadSummary()
          router.push('/dashboard')
        } else if (exit) {
          await reloadSummary()
          router.push('/dashboard')
        }
        return true
      } catch (cause) {
        const code = (cause as { response?: { status?: number } })?.response?.status
        if (code === 409) setConflict(true)
        setError(
          apiErrorMessage(cause, 'Unable to save. Your edits are still here; retry when connected.')
        )
        setStatus('Unable to save')
        return false
      } finally {
        lock.current = false
        setBusy(false)
      }
    },
    [data, section, step, draft, conflict, router, reloadSummary]
  )
  useEffect(() => {
    if (!dirty || conflict || busy || error) return
    const timer = window.setTimeout(() => void save(), 1400)
    return () => window.clearTimeout(timer)
  }, [dirty, conflict, busy, error, save])
  useEffect(() => {
    const before = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', before)
    return () => window.removeEventListener('beforeunload', before)
  }, [dirty])
  const edit = (next: RecordData[]) => {
    generation.current++
    setDraft(next)
    setDirty(true)
    setStatus('Unsaved changes')
  }
  async function photo(file?: File, remove = false) {
    if (!remove && !file) return
    if (file && file.size > 5 * 1024 * 1024) {
      setError('Choose a photo up to 5 MB')
      return
    }
    setPhotoBusy(true)
    try {
      let response
      if (remove) response = await api.delete('/profiles/avatar')
      else {
        const body = new FormData()
        body.append('file', file!)
        response = await api.post('/profiles/avatar', body)
      }
      const account = useAuthStore.getState().user
      if (account)
        useAuthStore.getState().setUser({ ...account, avatarUrl: response.data.avatarUrl })
      setError('')
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Could not update profile photo.'))
    } finally {
      setPhotoBusy(false)
      if (photoInput.current) photoInput.current.value = ''
    }
  }
  if (!data)
    return (
      <div className="workspace-panel" role={error ? 'alert' : 'status'}>
        {error || status}
        {error && (
          <button className="ws-button secondary" onClick={() => void load()}>
            Retry
          </button>
        )}
      </div>
    )
  if (user?.role !== 'student')
    return (
      <div className="workspace-panel">
        Student profiles are available in the student workspace.
      </div>
    )
  if (!section) return null
  return (
    <div className="workspace-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">STUDENT PROFILE</p>
          <h1>{wizard ? 'Build your study profile' : 'My profile'}</h1>
          <p>Save your progress and return on any device. Only share the information you know.</p>
        </div>
        <Link href={wizard ? '/profile' : '/onboarding'} className="ws-button secondary">
          {wizard ? 'My profile' : 'Continue onboarding'}
        </Link>
      </header>
      <section className="workspace-panel profile-summary" aria-label="Profile overview">
        <div>
          <ProfileAvatar url={user?.avatarUrl} name={data.account.firstName} size={64} />
          <input
            ref={photoInput}
            type="file"
            className="sr-only"
            aria-label="Choose profile photo"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => void photo(e.target.files?.[0])}
          />
          <button
            className="ws-text-button"
            disabled={photoBusy}
            onClick={() => photoInput.current?.click()}
          >
            {photoBusy ? 'Updating photo...' : 'Upload or replace photo'}
          </button>
          {user?.avatarUrl && (
            <button
              className="ws-text-button"
              disabled={photoBusy}
              onClick={() => {
                if (window.confirm('Remove your profile photo?')) void photo(undefined, true)
              }}
            >
              Remove photo
            </button>
          )}
          <p className="field-hint">Optional photo, up to 5 MB. Photos do not affect completion.</p>
          <strong>
            {data.account.firstName} {data.account.lastName}
          </strong>
          <p>
            {data.account.email} -{' '}
            {data.account.isEmailVerified ? 'Email verified' : 'Email not verified'}
          </p>
          <p>{data.account.phone || 'Phone not supplied'} - Student account</p>
          <Link className="ws-text-button" href="/settings">
            Edit account name and contact details
          </Link>
        </div>
        <div className="completion-meter">
          <strong>{data.completion.percentage}% complete</strong>
          <progress max={100} value={data.completion.percentage} aria-label="Profile completion" />
          <p>
            {data.completedAt ? 'Onboarding completed' : 'Onboarding in progress'}. This measures
            profile information, not visa eligibility.
          </p>
        </div>
      </section>
      {data.legacy &&
        (Number(data.legacy.annualBudgetInr) > 0 ||
          data.legacy.careerGoals ||
          data.legacy.workExperience?.length) && (
          <details className="workspace-panel">
            <summary>Previously saved profile details</summary>
            <p className="ws-muted">
              These earlier details are preserved. Review them while completing the expanded
              sections; amounts and experience are not automatically reinterpreted.
            </p>
            <dl>
              {Number(data.legacy.annualBudgetInr) > 0 && (
                <>
                  <dt>Earlier annual budget (INR)</dt>
                  <dd>{Number(data.legacy.annualBudgetInr).toLocaleString('en-IN')}</dd>
                </>
              )}
              {data.legacy.careerGoals && (
                <>
                  <dt>Career goals</dt>
                  <dd>{data.legacy.careerGoals}</dd>
                </>
              )}
              {data.legacy.priorRefusalDetails && (
                <>
                  <dt>Earlier refusal details</dt>
                  <dd>{data.legacy.priorRefusalDetails}</dd>
                </>
              )}
              {Number(data.legacy.academicGapMonths) > 0 && (
                <>
                  <dt>Earlier academic gap</dt>
                  <dd>{data.legacy.academicGapMonths} months</dd>
                </>
              )}
            </dl>
            {data.legacy.workExperience?.map((job, i) => (
              <p key={i}>
                {job.role} at {job.company} - {job.durationMonths} months. {job.description}
              </p>
            ))}
          </details>
        )}
      <nav className="wizard-steps portfolio-steps" aria-label="Profile sections">
        {data.schema.map((s, i) => (
          <button
            key={s.key}
            disabled={busy || conflict}
            aria-current={step === i ? 'step' : undefined}
            onClick={() => void save(i)}
          >
            <span>{i + 1}</span>
            {s.title}
            {data.completion.sections[i].complete ? ' - Complete' : ''}
          </button>
        ))}
      </nav>
      <section className="workspace-panel">
        <header className="section-row">
          <div>
            <h2>{section.title}</h2>
            <p className="ws-muted">{section.description}</p>
          </div>
          {section.multiple && (
            <button
              type="button"
              className="ws-button secondary"
              disabled={busy || conflict || draft.length >= 50}
              onClick={() => edit([...draft, { id: crypto.randomUUID() }])}
            >
              Add record
            </button>
          )}
        </header>
        {!draft.length && (
          <div className="workspace-empty">
            <p>
              {section.multiple
                ? 'No records saved. Add a record, including an explicit not-applicable choice where available.'
                : 'This section is ready to complete.'}
            </p>
            <button
              className="ws-button secondary"
              disabled={busy || conflict}
              onClick={() => edit([{ id: crypto.randomUUID() }])}
            >
              {section.multiple ? 'Add first record' : 'Start this section'}
            </button>
          </div>
        )}
        <fieldset disabled={busy || conflict} className="portfolio-fields">
          <legend className="sr-only">{section.title}</legend>
          {draft.map((record, index) => (
            <div className="portfolio-record" key={String(record.id)}>
              <div className="section-row">
                <h3>{section.multiple ? 'Record ' + (index + 1) : 'Your information'}</h3>
                {section.multiple && (
                  <button
                    className="ws-text-button"
                    onClick={() => {
                      if (window.confirm('Remove this record from your saved profile?'))
                        edit(draft.filter((_, i) => i !== index))
                    }}
                  >
                    Remove record
                  </button>
                )}
              </div>
              <div className="ws-form-grid">
                {section.fields
                  .filter((field) => {
                    if (
                      section.key === 'language' &&
                      [
                        'overall',
                        'reading',
                        'writing',
                        'listening',
                        'speaking',
                        'testDate',
                      ].includes(field.key)
                    )
                      return record.status === 'Completed'
                    if (section.key === 'language' && field.key === 'expectedDate')
                      return record.status === 'Planned'
                    if (
                      section.key === 'education' &&
                      ['score', 'maximumScore'].includes(field.key)
                    )
                      return ['Percentage', 'CGPA', 'GPA'].includes(String(record.gradingSystem))
                    if (section.key === 'education' && field.key === 'grade')
                      return ['Letter', 'Other'].includes(String(record.gradingSystem))
                    if (section.key === 'experience' && record.type === 'Fresher')
                      return field.key === 'type'
                    if (section.key === 'immigration' && record.type === 'No prior history')
                      return ['type', 'reviewed'].includes(field.key)
                    if (
                      section.key === 'experience' &&
                      field.key === 'endDate' &&
                      record.current === true
                    )
                      return false
                    return true
                  })
                  .map((field) => {
                    const id = 'portfolio-' + index + '-' + field.key
                    const change = (value: Value) =>
                      edit(draft.map((r, i) => (i === index ? { ...r, [field.key]: value } : r)))
                    return (
                      <div className="ws-field" key={field.key}>
                        <label htmlFor={id}>
                          {field.label}
                          {field.required ? ' *' : ''}
                        </label>
                        {field.type === 'multiselect' ? (
                          <select
                            id={id}
                            multiple
                            size={5}
                            value={
                              Array.isArray(record[field.key])
                                ? (record[field.key] as string[])
                                : []
                            }
                            onChange={(e) =>
                              change(Array.from(e.target.selectedOptions, (o) => o.value))
                            }
                          >
                            {field.options?.map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        ) : field.options ? (
                          <select
                            id={id}
                            value={String(record[field.key] ?? '')}
                            onChange={(e) => change(e.target.value || null)}
                          >
                            <option value="">Select an option</option>
                            {field.options.map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        ) : field.type === 'boolean' ? (
                          <select
                            id={id}
                            value={record[field.key] == null ? '' : String(record[field.key])}
                            onChange={(e) =>
                              change(e.target.value === '' ? null : e.target.value === 'true')
                            }
                          >
                            <option value="">Not answered</option>
                            <option value="true">Yes</option>
                            <option value="false">No</option>
                          </select>
                        ) : field.type === 'textarea' ? (
                          <textarea
                            id={id}
                            rows={3}
                            maxLength={3000}
                            value={String(record[field.key] ?? '')}
                            onChange={(e) => change(e.target.value)}
                          />
                        ) : (
                          <input
                            id={id}
                            type={
                              field.type === 'number'
                                ? 'number'
                                : field.type === 'date'
                                  ? 'date'
                                  : 'text'
                            }
                            min={field.min}
                            max={field.max}
                            step={field.type === 'number' ? 'any' : undefined}
                            maxLength={255}
                            value={String(record[field.key] ?? '')}
                            onChange={(e) =>
                              change(
                                field.type === 'number'
                                  ? e.target.value === ''
                                    ? null
                                    : Number(e.target.value)
                                  : e.target.value
                              )
                            }
                          />
                        )}
                      </div>
                    )
                  })}
              </div>
            </div>
          ))}
        </fieldset>
        <p className="field-hint">
          * Required to finish this section. Drafts can be saved with missing fields.
        </p>
        {data.completion.sections[step].missing.length > 0 && (
          <p className="ws-muted">
            Still needed in saved profile: {data.completion.sections[step].missing.join(', ')}.
          </p>
        )}
      </section>
      {error && (
        <div className="workspace-alert" role="alert">
          <p>{error}</p>
          {conflict ? (
            <>
              <p>
                Copy any edits you want to keep, then reload. Another device has saved a newer
                version.
              </p>
              <button
                className="ws-button secondary"
                onClick={() => {
                  if (
                    window.confirm(
                      'Reload the saved profile and discard the unsaved edits shown here?'
                    )
                  )
                    void load()
                }}
              >
                Reload saved profile
              </button>
            </>
          ) : (
            <button className="ws-button secondary" disabled={busy} onClick={() => void save()}>
              Retry save
            </button>
          )}
        </div>
      )}
      <footer className="profile-actions">
        <span role="status" aria-live="polite">
          {status}
        </span>
        <div className="button-row">
          <Link className="ws-text-button" href="/settings/security">
            Account security
          </Link>
          {step > 0 && (
            <button
              className="ws-button secondary"
              disabled={busy || conflict}
              onClick={() => void save(step - 1)}
            >
              Back
            </button>
          )}
          <button
            className="ws-button secondary"
            disabled={busy || conflict}
            onClick={() => void save(step, true)}
          >
            Save and exit
          </button>
          <button
            className="ws-button"
            disabled={busy || conflict}
            onClick={() => (step < 7 ? void save(step + 1) : void save(step, false, true))}
          >
            {step < 7 ? 'Save and continue' : 'Finish onboarding'}
          </button>
        </div>
      </footer>
    </div>
  )
}
