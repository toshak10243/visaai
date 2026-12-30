'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ProfileAvatar } from './ProfileAvatar'
import type { Portfolio, Value } from './portfolio-types'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'

const show = (value: Value) =>
  Array.isArray(value)
    ? value.join(', ')
    : typeof value === 'boolean'
      ? value
        ? 'Yes'
        : 'No'
      : String(value)

const filled = (value: Value | undefined) =>
  value !== undefined && value !== null && value !== '' && !(Array.isArray(value) && !value.length)

// Read-only summary of the saved profile. Editing happens in /onboarding.
export function ProfileOverview() {
  const [data, setData] = useState<Portfolio | null>(null)
  const [error, setError] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)
  const photoInput = useRef<HTMLInputElement>(null)
  const user = useAuthStore((s) => s.user)
  const load = useCallback(
    () =>
      api
        .get<Portfolio>('/profiles/portfolio')
        .then(({ data: result }) => {
          setData(result)
          setError('')
        })
        .catch((cause) => {
          setError(apiErrorMessage(cause, 'Could not load your profile. Please retry.'))
        }),
    []
  )
  useEffect(() => {
    void load()
  }, [load])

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
        {error || 'Loading saved profile...'}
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

  const next = data.completion.sections.findIndex((s) => !s.complete)
  const legacy = data.legacy
  return (
    <div className="workspace-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">STUDENT PROFILE</p>
          <h1>My profile</h1>
          <p>Everything you have saved, in one place.</p>
        </div>
        <Link href={'/onboarding?step=' + (next < 0 ? 1 : next + 1)} className="ws-button">
          {next < 0 ? 'Edit profile' : 'Complete my profile'}
        </Link>
      </header>
      {error && (
        <div className="workspace-alert" role="alert">
          <p>{error}</p>
        </div>
      )}
      <section className="workspace-panel profile-card" aria-label="Profile overview">
        <ProfileAvatar url={user?.avatarUrl} name={data.account.firstName} size={88} />
        <div className="profile-card-who">
          <h2>
            {data.account.firstName} {data.account.lastName}
          </h2>
          <p>
            {data.account.email} - {data.account.isEmailVerified ? 'Verified' : 'Not verified'}
          </p>
          <p>{data.account.phone || 'Phone not supplied'}</p>
          <div className="button-row">
            <input
              ref={photoInput}
              type="file"
              className="sr-only"
              aria-label="Choose profile photo"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void photo(e.target.files?.[0])}
            />
            <button
              className="ws-button secondary"
              disabled={photoBusy}
              onClick={() => photoInput.current?.click()}
            >
              {photoBusy ? 'Updating photo...' : 'Change photo'}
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
            <Link className="ws-text-button" href="/settings">
              Edit name and phone
            </Link>
          </div>
        </div>
        <div className="completion-meter">
          <strong>{data.completion.percentage}% complete</strong>
          <progress max={100} value={data.completion.percentage} aria-label="Profile completion" />
          <p>Profile information only, not visa eligibility.</p>
        </div>
      </section>
      <div className="profile-grid">
        {data.schema.map((section, i) => {
          const records = data.records[section.key] ?? []
          const done = data.completion.sections[i].complete
          return (
            <section className="workspace-panel profile-section" key={section.key}>
              <header>
                <h2>{section.title}</h2>
                <span className={done ? 'profile-badge done' : 'profile-badge'}>
                  {done ? 'Complete' : 'Pending'}
                </span>
              </header>
              {records.map((record) => (
                <dl key={String(record.id)}>
                  {section.fields
                    .filter((field) => filled(record[field.key]))
                    .map((field) => (
                      <div key={field.key}>
                        <dt>{field.label}</dt>
                        <dd>{show(record[field.key])}</dd>
                      </div>
                    ))}
                </dl>
              ))}
              {!records.length && <p className="ws-muted">Nothing added yet.</p>}
              <Link
                className="ws-button secondary"
                href={'/onboarding?step=' + (i + 1)}
                aria-label={(records.length ? 'Edit ' : 'Add ') + section.title}
              >
                {records.length ? 'Edit' : 'Add details'}
              </Link>
            </section>
          )
        })}
      </div>
      {legacy &&
        (Number(legacy.annualBudgetInr) > 0 ||
          legacy.careerGoals ||
          legacy.workExperience?.length) && (
          <details className="workspace-panel">
            <summary>Previously saved profile details</summary>
            <p className="ws-muted">
              These earlier details are preserved. Amounts and experience are not automatically
              reinterpreted.
            </p>
            <dl>
              {Number(legacy.annualBudgetInr) > 0 && (
                <>
                  <dt>Earlier annual budget (INR)</dt>
                  <dd>{Number(legacy.annualBudgetInr).toLocaleString('en-IN')}</dd>
                </>
              )}
              {legacy.careerGoals && (
                <>
                  <dt>Career goals</dt>
                  <dd>{legacy.careerGoals}</dd>
                </>
              )}
              {legacy.priorRefusalDetails && (
                <>
                  <dt>Earlier refusal details</dt>
                  <dd>{legacy.priorRefusalDetails}</dd>
                </>
              )}
              {Number(legacy.academicGapMonths) > 0 && (
                <>
                  <dt>Earlier academic gap</dt>
                  <dd>{legacy.academicGapMonths} months</dd>
                </>
              )}
            </dl>
            {legacy.workExperience?.map((job, i) => (
              <p key={i}>
                {job.role} at {job.company} - {job.durationMonths} months. {job.description}
              </p>
            ))}
          </details>
        )}
    </div>
  )
}
