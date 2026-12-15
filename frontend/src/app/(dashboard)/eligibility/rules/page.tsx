'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'
import { RuleForm } from '@/components/eligibility/RuleForm'
import { RuleEvidence } from '@/components/eligibility/RuleEvidence'
import { eligibilityCountries } from '@/lib/eligibility'
import type { EligibilityCountry, EligibilityRule, RulePage } from '@/lib/eligibility'
export default function RuleManagementPage() {
  const user = useAuthStore((s) => s.user),
    allowed = ['admin', 'consultant'].includes(user?.role || '')
  const [country, setCountry] = useState<EligibilityCountry>('CA'),
    [page, setPage] = useState(1),
    [data, setData] = useState<RulePage | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false)
  const [template, setTemplate] = useState<EligibilityRule | null>(null),
    [formKey, setFormKey] = useState(0),
    [verified, setVerified] = useState<Record<string, boolean>>({})
  const requestSequence = useRef(0)
  const load = useCallback(async () => {
    if (!allowed) return
    const sequence = ++requestSequence.current
    try {
      const r = await api.get<RulePage>('/eligibility/rule-management', {
        params: { country, page },
      })
      if (sequence === requestSequence.current) {
        setData(r.data)
        setError('')
      }
    } catch (e) {
      if (sequence === requestSequence.current)
        setError(apiErrorMessage(e, 'Could not load rules.'))
    } finally {
      if (sequence === requestSequence.current) setLoading(false)
    }
  }, [allowed, country, page])
  useEffect(() => {
    const sequence = requestSequence
    void Promise.resolve().then(load)
    return () => {
      sequence.current++
    }
  }, [load])
  async function stateChange(rule: EligibilityRule, action: 'publish' | 'retire') {
    if (
      !window.confirm(
        `${action === 'publish' ? 'Publish' : 'Retire'} version ${rule.version} for ${rule.institution} / ${rule.programme}? ${action === 'publish' ? 'This replaces the currently published version for the same scope.' : 'New assessments will no longer use this version.'}`
      )
    )
      return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await api.post(
        `/eligibility/rules/${rule.id}/${action}`,
        action === 'publish' ? { sourcesVerified: verified[rule.id] === true } : {}
      )
      setVerified({})
      await load()
      setNotice(
        action === 'publish'
          ? 'Verified rule version published.'
          : 'Rule version retired. Historical assessments are unchanged.'
      )
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not update this rule state. Reload before retrying.'))
    } finally {
      setBusy(false)
    }
  }
  if (!allowed)
    return (
      <section className="workspace-panel">
        <h1>Staff access required</h1>
        <p>Consultants can create sourced draft versions. Administrators approve publication.</p>
      </section>
    )
  return (
    <div className="workspace-page eligibility-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">RULE MANAGEMENT</p>
          <h1>Verified programme requirements</h1>
          <p>
            Launch destinations: Canada, Ireland, Dubai (UAE), Australia and the UK. Availability
            depends on verified country rules. No default eligibility thresholds are seeded. Drafts
            require source evidence and administrator approval.
          </p>
        </div>
        <Link className="ws-button secondary" href="/eligibility">
          Student assessment view
        </Link>
      </header>
      {error && (
        <div role="alert" className="workspace-panel">
          <p>{error}</p>
          <button className="ws-button secondary" onClick={() => void load()}>
            Reload rules
          </button>
        </div>
      )}
      {notice && (
        <p className="workspace-panel" role="status">
          {notice}
        </p>
      )}
      <section className="workspace-panel">
        <label>
          Country
          <select
            disabled={busy}
            value={country}
            onChange={(e) => {
              setCountry(e.target.value as EligibilityCountry)
              setPage(1)
              setData(null)
              setLoading(true)
              setTemplate(null)
              setFormKey((key) => key + 1)
              setNotice('')
            }}
          >
            {Object.entries(eligibilityCountries).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button
          className="ws-button secondary"
          disabled={busy}
          onClick={() => {
            setTemplate(null)
            setFormKey((key) => key + 1)
          }}
        >
          Start a blank draft
        </button>
      </section>
      <RuleForm
        key={`${country}-${formKey}`}
        country={country}
        template={template}
        onSaved={(rule) => {
          setNotice(
            `Draft version ${rule.version} saved. It is not available to students until published.`
          )
          setTemplate(null)
          setFormKey((key) => key + 1)
          void load()
        }}
      />
      <section className="workspace-panel">
        <h2>Rule versions</h2>
        {loading ? (
          <p role="status">Loading versions…</p>
        ) : !data ? (
          <p>Rule list unavailable.</p>
        ) : (
          <>
            <p>
              {data.total} versions · page {page}
            </p>
            {data.items.length ? (
              data.items.map((rule) => (
                <article key={rule.id} className="eligibility-rule">
                  <div className="section-row">
                    <h3>
                      {rule.institution} / {rule.programme}
                    </h3>
                    <strong>
                      {rule.state} · v{rule.version}
                    </strong>
                  </div>
                  <RuleEvidence rule={rule} />
                  <div className="button-row">
                    <button
                      disabled={busy}
                      className="ws-button secondary"
                      onClick={() => {
                        setTemplate(rule)
                        setFormKey((key) => key + 1)
                        setNotice(
                          'Copied into a new draft form. Recheck sources and enter fresh verification/validity dates.'
                        )
                      }}
                    >
                      Copy into new version
                    </button>
                    {user?.role === 'admin' && rule.state === 'published' && (
                      <button
                        className="ws-button secondary"
                        disabled={busy}
                        onClick={() => void stateChange(rule, 'retire')}
                      >
                        Retire version
                      </button>
                    )}
                  </div>
                  {rule.state === 'draft' &&
                    (user?.role === 'admin' ? (
                      <div className="eligibility-publication">
                        <label>
                          <input
                            type="checkbox"
                            checked={verified[rule.id] || false}
                            onChange={(e) =>
                              setVerified((old) => ({ ...old, [rule.id]: e.target.checked }))
                            }
                          />{' '}
                          I checked every source, grading/test scale, annual cost conversion and
                          manual condition. These requirements apply to this programme and intake.
                        </label>
                        <button
                          disabled={busy || !verified[rule.id]}
                          className="ws-button"
                          onClick={() => void stateChange(rule, 'publish')}
                        >
                          Approve and publish version
                        </button>
                      </div>
                    ) : (
                      <p>Administrator source approval is required to publish.</p>
                    ))}
                </article>
              ))
            ) : (
              <p>
                No rule data exists yet. Enter verified client data; do not create example rules for
                real students.
              </p>
            )}
            <div className="button-row">
              <button
                disabled={busy || page === 1}
                className="ws-button secondary"
                onClick={() => {
                  setPage((p) => p - 1)
                  setLoading(true)
                }}
              >
                Previous
              </button>
              <button
                disabled={busy || page * data.pageSize >= data.total}
                className="ws-button secondary"
                onClick={() => {
                  setPage((p) => p + 1)
                  setLoading(true)
                }}
              >
                Next
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
