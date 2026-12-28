'use client'
import { REPORT_BRAND_SYMBOL } from '@/lib/brand'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { feeCoversIntake } from '@/lib/discovery'
import { useAuthStore } from '@/store/auth.store'
import '../discovery/discovery.css'
type Fact = string | number | boolean
type Fund = {
  id: string
  assetRef: string
  kind: string
  owner: string
  amount: string
  currency: string
  status: string
  availableOn?: string
  sponsorId?: string
  restrictions?: string
  lender?: string
  sanctionDate?: string
  proposedAmount?: string
  sanctionedAmount?: string
  disbursedAmount?: string
  purchaseStatus?: 'planned' | 'purchased'
  evidenceIds: string[]
}
type Sponsor = {
  id: string
  relationship: string
  country: string
  currency: string
  income?: string
  commitments?: string
  occupation?: string
  declaration: boolean
  evidenceIds: string[]
}
type Draft = {
  country?: string
  programmeId?: string
  institution?: string
  programme?: string
  intake?: string
  step: number
  facts: Record<string, Fact>
  costs: Record<string, string>
  funds: Fund[]
  sponsors: Sponsor[]
  evidence: { kind: string; documentId: string; versionId: string; resultId?: string }[]
}
type Source = { url: string; note: string }
type Bundle = {
  id: string
  country: string
  revision: number
  state: string
  definition: {
    category: string
    verifiedOn: string
    reviewAfter: string
    effectiveFrom: string
    limitations: string[]
    sources: Source[]
    rules: {
      key: string
      label: string
      description: string
      source: string
      requiredEvidence: string[]
    }[]
  }
}
type Context = {
  profileRevision: number
  portfolio: Record<string, Record<string, unknown>[]>
  documents: {
    id: string
    title: string
    documentType: string
    currentVersionId: string
    result_id?: string
    review_status?: string
  }[]
  programme?: {
    id: string
    revision: number
    country: string
    institution: string
    facts: {
      title: string
      durationMonths?: number
      tuition?: { amount: number; currency: string; basis: string; academicYear: string }
      tuitionOptions?: {
        intake: string
        fee: { amount: number; currency: string; basis: string; academicYear: string }
      }[]
    }
  }
}
type Result = {
  id: string
  caseId: string
  createdAt: string
  assessmentDate: string
  potentiallyOutdated: boolean
  outdatedReasons: string[]
  draft: Draft
  rule?: { revision: number; definition: Bundle['definition'] }
  reviews: { id: string; note: string; createdAt: string }[]
  result: {
    status: string
    disclaimer: string
    funding: {
      id: string
      kind: string
      amount: string
      currency: string
      status: string
      reasons: string[]
    }[]
    results: { key: string; label: string; status: string; reason: string; source?: string }[]
    finance: {
      currency: string
      remainingTuition: string | null
      publishedLivingSubtotal: string | null
      publishedFinancialSubtotal: string | null
      estimatedStudyCost: string | null
      estimatedCostIncomplete: boolean
      byCurrency: Record<
        string,
        {
          declared: string
          documentSupported: string
          requiringManualReview: string
          acceptedByVisaRules: null
        }
      >
      declaredPlanningShortfall: string | null
      acceptedFundingShortfall: null
      notes: string[]
      conversion: string
    }
    nextActions: { requirement: string; action: string; priority: number }[]
    checklist: { requirement: string; kind: string; status: string }[]
    coverage: { documentItems: number; confirmedDocumentItems: number }
  }
}
const countries: Record<string, string> = {
  CA: 'Canada',
  IE: 'Ireland',
  AE: 'UAE / Dubai',
  AU: 'Australia',
  GB: 'United Kingdom',
}
const currencies = ['INR', 'CAD', 'EUR', 'AED', 'AUD', 'GBP']
const empty = (): Draft => ({
  step: 0,
  facts: {},
  costs: { currency: 'INR' },
  funds: [],
  sponsors: [],
  evidence: [],
})
const steps = [
  'Study plan',
  'Admission & circumstances',
  'Profile & language',
  'Financial plan',
  'Funding sources',
  'Sponsors & family',
  'Document checklist',
  'Results & history',
]
const label = (s: string) => s.replaceAll('_', ' ')
const stepHelp = [
  'Tell us where and what you want to study.',
  'Your admission and travel details. Leave anything you do not know yet.',
  'Check your saved profile and language test details.',
  'Enter your study costs. Leave unknown amounts empty.',
  'Add the money you will use to pay for your studies.',
  'Add family travelling with you and anyone sponsoring you.',
  'Link your uploaded documents as proof.',
  'See what is complete and what is still missing.',
]
const fieldNames: Record<string, string> = {
  institution: 'Institution',
  programme: 'Programme',
  intake: 'Intake (for example September 2027)',
  assetRef: 'Short name for this money (no account number)',
  owner: 'Whose money is it?',
  amount: 'Amount',
  availableOn: 'Available from date',
  lender: 'Lender (for loans)',
  sanctionDate: 'Loan approval date',
  restrictions: 'Any restrictions',
  proposedAmount: 'Loan amount requested',
  sanctionedAmount: 'Loan amount approved',
  disbursedAmount: 'Loan amount paid out',
  relationship: 'Relationship to you',
  country: 'Sponsor country',
  income: 'Yearly income',
  commitments: 'Yearly commitments (loans, expenses)',
  occupation: 'Occupation',
  dependants: 'Dependants',
  partner: 'Partner',
  schoolChildren: 'School-age children',
}
const acronyms: Record<string, string> = {
  pal: 'PAL / TAL',
  caq: 'CAQ',
  atas: 'ATAS',
  emirates_id: 'Emirates ID',
}
const sentence = (s: string) => acronyms[s] || label(s).replace(/^./, (c) => c.toUpperCase())
const numberFacts = ['age', 'courseMonths', 'stayDays', 'dependants', 'partner', 'schoolChildren']
function FactInput({
  name,
  title,
  draft,
  change,
  type = 'boolean',
}: {
  name: string
  title: string
  draft: Draft
  change: (d: Draft) => void
  type?: string
}) {
  const value = draft.facts[name]
  return (
    <label>
      {title}
      {type === 'boolean' ? (
        <select
          value={value === undefined ? '' : String(value)}
          onChange={(e) => {
            const facts = { ...draft.facts }
            if (e.target.value === '') delete facts[name]
            else facts[name] = e.target.value === 'true'
            change({ ...draft, facts })
          }}
        >
          <option value="">Not yet established</option>
          <option value="true">Yes — declared, evidence still required</option>
          <option value="false">No</option>
        </select>
      ) : (
        <input
          type={type}
          value={value === undefined ? '' : String(value)}
          min={type === 'number' ? 0 : undefined}
          onChange={(e) => {
            const facts = { ...draft.facts }
            if (!e.target.value) delete facts[name]
            else facts[name] = numberFacts.includes(name) ? Number(e.target.value) : e.target.value
            change({ ...draft, facts })
          }}
        />
      )}
    </label>
  )
}
function EvidencePicker({
  selected,
  onChange,
  draft,
  context,
}: {
  selected: string[]
  onChange: (ids: string[]) => void
  draft: Draft
  context: Context | null
}) {
  return (
    <fieldset>
      <legend>Linked document evidence</legend>
      {draft.evidence.length ? (
        draft.evidence.map((e) => (
          <label key={e.documentId + e.kind}>
            <input
              type="checkbox"
              checked={selected.includes(e.documentId)}
              onChange={(v) =>
                onChange(
                  v.target.checked
                    ? [...selected, e.documentId]
                    : selected.filter((id) => id !== e.documentId)
                )
              }
            />
            {label(e.kind)} ·{' '}
            {context?.documents.find((d) => d.id === e.documentId)?.title || 'Linked document'}
          </label>
        ))
      ) : (
        <p>Link evidence in Document checklist first.</p>
      )}
    </fieldset>
  )
}

export default function VisaPreparation() {
  const user = useAuthStore((s) => s.user),
    query = useSearchParams(),
    programmeId = query.get('programmeId') || undefined
  const [context, setContext] = useState<Context | null>(null),
    [draft, setDraft] = useState<Draft>(empty),
    [caseId, setCaseId] = useState(''),
    [revision, setRevision] = useState(0),
    [editRevision, setEditRevision] = useState(0),
    [savedEditRevision, setSavedEditRevision] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [cases, setCases] = useState<{ id: string; country: string; programme?: string }[]>([]),
    [history, setHistory] = useState<{ id: string; created_at: string }[]>([]),
    [snapshot, setSnapshot] = useState<Result | null>(null),
    [rules, setRules] = useState<Bundle[]>([]),
    [tab, setTab] = useState<'student' | 'rules'>('student'),
    [ruleJson, setRuleJson] = useState(''),
    [ruleNote, setRuleNote] = useState(''),
    [reviewed, setReviewed] = useState(false),
    [studentId, setStudentId] = useState(''),
    [reviewNote, setReviewNote] = useState(''),
    [comparison, setComparison] = useState<Result | null>(null),
    [preview, setPreview] = useState<string>('')
  const saving = useRef(false)
  const dirty = editRevision !== savedEditRevision
  function edit(d: Draft) {
    setEditRevision((r) => r + 1)
    setDraft(d)
    setNotice('Unsaved changes')
  }
  async function action(fn: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(apiErrorMessage(e, 'Visa preparation request failed.'))
    } finally {
      setBusy(false)
    }
  }
  async function loadCases() {
    setCases((await api.get('/visa-preparation/cases')).data)
  }
  useEffect(() => {
    let live = true
    Promise.all([
      api.get('/visa-preparation/context', { params: { programmeId } }),
      api.get('/visa-preparation/cases'),
      api.get('/visa-preparation/rules'),
    ])
      .then(([c, list, r]) => {
        if (!live) return
        setContext(c.data)
        setCases(list.data)
        setRules(r.data)
        const initial = empty(),
          personal = c.data.portfolio.personal?.[0]
        if (personal?.nationality) initial.facts.nationality = personal.nationality
        if (personal?.residenceCountry) initial.facts.residence = personal.residenceCountry
        if (c.data.programme) {
          initial.programmeId = c.data.programme.id
          initial.country = c.data.programme.country
          initial.institution = c.data.programme.institution
          initial.programme = c.data.programme.facts.title
          if (c.data.programme.facts.durationMonths)
            initial.facts.courseMonths = c.data.programme.facts.durationMonths
        }
        setDraft(initial)
      })
      .catch((e) => {
        if (live) setError(apiErrorMessage(e, 'Could not load saved profile and evidence.'))
      })
    return () => {
      live = false
    }
  }, [programmeId])
  async function save() {
    if (saving.current) return null
    saving.current = true
    setBusy(true)
    setError('')
    const g = editRevision
    try {
      const response = caseId
        ? await api.put(`/visa-preparation/cases/${caseId}`, { draft, revision })
        : await api.post('/visa-preparation/cases', { draft })
      const id = caseId || response.data.id
      setCaseId(id)
      setRevision(response.data.revision)
      setSavedEditRevision(g)
      {
        setNotice('Draft saved')
      }
      await loadCases()
      return { id, revision: response.data.revision }
    } catch (e) {
      setError(
        apiErrorMessage(
          e,
          'Save failed. Your edits remain here; reload if another device changed this draft.'
        )
      )
      return null
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  useEffect(() => {
    if (!dirty || !caseId || busy || error) return
    const timer = setTimeout(() => void save(), 1400)
    return () => clearTimeout(timer)
  }, [draft, dirty, caseId, busy, error]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])
  async function open(id: string) {
    if (dirty && !window.confirm('Discard unsaved changes and open this saved assessment?')) return
    const r = (await api.get(`/visa-preparation/cases/${id}`)).data
    setCaseId(id)
    setRevision(r.revision)
    setDraft(r.draft)
    setEditRevision(0)
    setSavedEditRevision(0)
    setSnapshot(null)
    setComparison(null)
    setHistory((await api.get(`/visa-preparation/cases/${id}/history`)).data)
    setNotice('Saved draft loaded')
  }
  async function assess() {
    const saved = await save()
    if (!saved) return
    await action(async () => {
      setSnapshot(
        (await api.post(`/visa-preparation/cases/${saved.id}/assess`, { revision: saved.revision }))
          .data
      )
      setHistory((await api.get(`/visa-preparation/cases/${saved.id}/history`)).data)
      setDraft((d) => ({ ...d, step: 7 }))
      setNotice('Assessment snapshot saved. No profile information was automatically changed.')
    })
  }
  async function download() {
    if (!snapshot) return
    const data = (await api.get(`/visa-preparation/snapshots/${snapshot.id}/report`)).data as Result
    const escape = (v: unknown) =>
      String(v ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
      )
    const body = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>DigiAbroad preparation report</title><style>body{font-family:system-ui;max-width:960px;margin:40px auto;padding:20px;color:#142c50}pre{white-space:pre-wrap;overflow-wrap:anywhere}li{margin:12px 0}</style><img width="40" height="40" alt="DigiAbroad" src="${REPORT_BRAND_SYMBOL}"><p>digiabroad.com</p><h1>DigiAbroad visa preparation report</h1><p>Private informational report — not an authority approval or certificate.</p><p>Reference ${escape(data.id)} · ${escape(data.assessmentDate)} · ${escape(countries[data.draft.country || ''])}</p><h2>${escape(data.draft.institution)} / ${escape(data.draft.programme)}</h2><p>${escape(data.result.disclaimer)}</p><h2>Requirement findings</h2><ul>${data.result.results.map((r) => `<li><strong>${escape(r.label)} — ${escape(label(r.status))}</strong><p>${escape(r.reason)}</p><p>${escape(r.source)}</p></li>`).join('')}</ul><h2>Declared cost inputs</h2><pre>${escape(JSON.stringify(data.draft.costs, null, 2))}</pre><h2>Financial breakdown</h2><pre>${escape(JSON.stringify(data.result.finance, null, 2))}</pre><h2>Declared funding and sponsors</h2><pre>${escape(JSON.stringify({ funds: data.draft.funds.map((f) => ({ kind: f.kind, amount: f.amount, currency: f.currency, status: f.status })), sponsors: data.draft.sponsors.map((s) => ({ relationship: s.relationship, country: s.country, declaration: s.declaration })) }, null, 2))}</pre><h2>Checklist and next actions</h2><pre>${escape(JSON.stringify({ checklist: data.result.checklist, nextActions: data.result.nextActions }, null, 2))}</pre><h2>Sources and rule version</h2><pre>${escape(JSON.stringify(data.rule, null, 2))}</pre></html>`
    const url = URL.createObjectURL(new Blob([body], { type: 'text/html' })),
      a = document.createElement('a')
    a.href = url
    a.download = `DigiAbroad-visa-preparation-${data.id}.html`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  function updateFund(index: number, patch: Partial<Fund>) {
    edit({ ...draft, funds: draft.funds.map((f, i) => (i === index ? { ...f, ...patch } : f)) })
  }
  const currentRules = rules
    .filter((r) => r.country === draft.country && r.state === 'published')
    .sort((a, b) => b.revision - a.revision)[0]
  if (!context) return <div className="discovery"><p role="status">{error || 'Loading saved profile and secure document references…'}</p></div>
  return (
    <div className="discovery">
      <header className="workspace-title">
        <div>
          <p className="workspace-eyebrow">VISA PREPARATION</p>
          <h1>Visa eligibility & financial assessment</h1>
          <p>
            Fill the steps below to see what is ready and what is missing. This does not predict visa
            approval.
          </p>
        </div>
        <Link href="/universities" className="ws-button secondary">
          University discovery
        </Link>
      </header>
      <p className="workspace-alert" style={{ color: '#142c50', background: '#f1f5fb', borderColor: '#ccd8e9' }}>
        This is a preparation guide only. Amounts you type or read from documents are not yet
        accepted proof of funds.
      </p>
      <div role="status" aria-live="polite">
        {notice}
        {busy ? ' · Saving or loading…' : ''}
      </div>
      {error && (
        <p role="alert" className="workspace-alert" style={{ color: '#b91c1c' }}>
          {error}
        </p>
      )}
      {user?.role === 'admin' && (
        <div className="discovery-actions">
          <button className="ws-button secondary" onClick={() => setTab('student')}>
            Assessments
          </button>
          <button
            className="ws-button secondary"
            onClick={() =>
              void action(async () => {
                setRules((await api.get('/visa-preparation/management/rules')).data)
                setTab('rules')
              })
            }
          >
            Manage visa rules
          </button>
        </div>
      )}
      {tab === 'rules' ? (
        <section className="workspace-panel">
          <h2>Official rule revisions</h2>
          <p>
            Drafts must cite official destination authorities. Publishing does not change historical
            assessments. No automatic source verification renewal.
          </p>
          <label htmlFor="visa-rule-json">Rule definition JSON</label>
          <textarea id="visa-rule-json" rows={16} value={ruleJson} onChange={(e) => setRuleJson(e.target.value)} />
          <button
            className="ws-button"
            disabled={busy}
            onClick={() =>
              void action(async () => {
                await api.post('/visa-preparation/management/rules', {
                  definition: JSON.parse(ruleJson),
                })
                setRules((await api.get('/visa-preparation/management/rules')).data)
              })
            }
          >
            Validate & save new draft
          </button>
          <button
            className="ws-button secondary"
            disabled={busy || !ruleJson.trim()}
            onClick={() =>
              void action(async () => {
                setPreview(
                  JSON.stringify(
                    (
                      await api.post('/visa-preparation/management/preview', {
                        definition: JSON.parse(ruleJson),
                        draft,
                      })
                    ).data,
                    null,
                    2
                  )
                )
              })
            }
          >
            Preview current planning inputs
          </button>
          {preview && (
            <details>
              <summary>Rule impact preview — current inputs, no snapshot saved</summary>
              <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{preview}</pre>
            </details>
          )}
          <label htmlFor="visa-rule-note">Source review / publication note</label>
            <textarea id="visa-rule-note"
              value={ruleNote}
              maxLength={1500}
              onChange={(e) => setRuleNote(e.target.value)}
            />
          <label>
            <input
              type="checkbox"
              checked={reviewed}
              onChange={(e) => setReviewed(e.target.checked)}
            />
            I have reviewed the official sources, applicability, exceptions, effective dates and
            thresholds.
          </label>
          {rules.map((r) => (
            <article key={r.id}>
              <h3>
                {countries[r.country]} · revision {r.revision} · {r.state}
              </h3>
              <p>
                Verified {r.definition.verifiedOn}; review by {r.definition.reviewAfter}; applies
                from {r.definition.effectiveFrom}.
              </p>
              <div className="discovery-actions">
                <button
                  className="ws-button secondary"
                  onClick={() => setRuleJson(JSON.stringify(r.definition, null, 2))}
                >
                  Use as draft template
                </button>
                <button
                  className="ws-button secondary"
                  disabled={busy || !ruleNote.trim() || (r.state === 'draft' && !reviewed)}
                  onClick={() =>
                    void action(async () => {
                      await api.put(`/visa-preparation/management/rules/${r.id}/state`, {
                        state: r.state === 'draft' ? 'published' : 'archived',
                        sourcesReviewed: reviewed,
                        note: ruleNote,
                      })
                      setReviewed(false)
                      setRules((await api.get('/visa-preparation/management/rules')).data)
                    })
                  }
                >
                  {r.state === 'draft' ? 'Publish reviewed draft' : 'Archive revision'}
                </button>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <>
          <section className="workspace-panel">
            <h2>Saved assessments</h2>
            <div className="discovery-actions">
              <button
                className="ws-button secondary"
                disabled={busy}
                onClick={() => {
                  if (dirty && !window.confirm('Discard unsaved changes?')) return
                  setDraft(empty())
                  setCaseId('')
                  setRevision(0)
                  setEditRevision(0)
                  setSavedEditRevision(0)
                  setSnapshot(null)
                  setHistory([])
                }}
              >
                New assessment
              </button>
              {cases.map((c) => (
                <button
                  className="ws-button secondary"
                  disabled={busy}
                  key={c.id}
                  onClick={() => void action(() => open(c.id))}
                >
                  {countries[c.country] || 'Undecided'} · {c.programme || 'Study plan'}
                </button>
              ))}
            </div>
            {user?.role === 'consultant' || user?.role === 'admin' ? (
              <div>
                <label>
                  Assigned student reference
                  <input value={studentId} onChange={(e) => setStudentId(e.target.value)} />
                </label>
                <button
                  className="ws-button secondary"
                  onClick={() =>
                    void action(async () =>
                      setCases(
                        (await api.get('/visa-preparation/cases', { params: { studentId } })).data
                      )
                    )
                  }
                >
                  Load authorized student assessments
                </button>
              </div>
            ) : null}
          </section>
          <nav className="discovery-tabs" aria-label="Assessment steps">
            {steps.map((name, i) => (
              <button
                key={name}
                className="ws-button secondary"
                aria-current={draft.step === i ? 'step' : undefined}
                disabled={busy}
                onClick={() => edit({ ...draft, step: i })}
              >
                {i + 1}. {name}
              </button>
            ))}
          </nav>
          <section className="workspace-panel">
            <p className="workspace-eyebrow">
              STEP {draft.step + 1} OF {steps.length}
            </p>
            <h2>{steps[draft.step]}</h2>
            <p className="visa-step-help">{stepHelp[draft.step]}</p>
            <fieldset disabled={busy}>
              {draft.step === 0 && (
                <div className="discovery-form">
                  <label>
                    Destination
                    <select
                      value={draft.country || ''}
                      onChange={(e) => edit({ ...draft, country: e.target.value || undefined })}
                    >
                      <option value="">Undecided — planning draft</option>
                      {Object.entries(countries).map(([code, name]) => (
                        <option key={code} value={code}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {(['institution', 'programme', 'intake'] as const).map((k) => (
                    <label key={k}>
                      {fieldNames[k]}
                      <input
                        value={draft[k] || ''}
                        onChange={(e) => edit({ ...draft, [k]: e.target.value || undefined })}
                      />
                    </label>
                  ))}
                  <p>
                    Tip: open a programme in University discovery and choose “Prepare visa assessment”
                    to fill these from the official listing. Offers you type yourself need proof later.
                  </p>
                </div>
              )}
              {draft.step === 1 && (
                <>
                  <div className="discovery-form">
                    <FactInput
                      name="applicationDate"
                      title="Intended application date"
                      type="date"
                      draft={draft}
                      change={edit}
                    />
                    <FactInput
                      name="courseMonths"
                      title="Course duration in months"
                      type="number"
                      draft={draft}
                      change={edit}
                    />
                    <FactInput
                      name="admission"
                      title="Admission received"
                      draft={draft}
                      change={edit}
                    />
                    <FactInput
                      name="institutionEligible"
                      title="Institution/course official eligibility checked"
                      draft={draft}
                      change={edit}
                    />
                    <FactInput
                      name="passportValid"
                      title="Travel document valid"
                      draft={draft}
                      change={edit}
                    />
                    {draft.country === 'CA' && (
                      <>
                        <FactInput
                          name="quebec"
                          title="Studying in Quebec"
                          draft={draft}
                          change={edit}
                        />
                        <FactInput
                          name="pal"
                          title="PAL/TAL obtained"
                          draft={draft}
                          change={edit}
                        />
                        <FactInput
                          name="palExemption"
                          title="Possible PAL/TAL exemption — requires review"
                          draft={draft}
                          change={edit}
                        />
                        <FactInput
                          name="caq"
                          title="CAQ obtained where applicable"
                          draft={draft}
                          change={edit}
                        />
                      </>
                    )}
                    {draft.country === 'IE' && (
                      <FactInput
                        name="visaRequired"
                        title="Visa-required nationality pathway established"
                        draft={draft}
                        change={edit}
                      />
                    )}
                    {draft.country === 'AE' && (
                      <>
                        <FactInput
                          name="sponsorship"
                          title="Institution sponsorship arranged"
                          draft={draft}
                          change={edit}
                        />
                        <FactInput
                          name="medicalRequired"
                          title="Medical fitness applicable"
                          draft={draft}
                          change={edit}
                        />
                      </>
                    )}
                    {draft.country === 'AU' && (
                      <>
                        <FactInput name="coe" title="CoE obtained" draft={draft} change={edit} />
                        <FactInput
                          name="gs"
                          title="GS preparation evidence ready"
                          draft={draft}
                          change={edit}
                        />
                        <FactInput
                          name="stayDays"
                          title="Intended stay in days"
                          type="number"
                          draft={draft}
                          change={edit}
                        />
                      </>
                    )}
                    {draft.country === 'GB' && (
                      <>
                        <FactInput name="cas" title="CAS obtained" draft={draft} change={edit} />
                        <FactInput
                          name="london"
                          title="Course location within defined London area"
                          draft={draft}
                          change={edit}
                        />
                        <FactInput
                          name="uk12Months"
                          title="Possible qualifying 12-month UK residence exemption"
                          draft={draft}
                          change={edit}
                        />
                        <FactInput
                          name="atasRequired"
                          title="ATAS required"
                          draft={draft}
                          change={edit}
                        />
                        <FactInput
                          name="tbRequired"
                          title="TB test required"
                          draft={draft}
                          change={edit}
                        />
                      </>
                    )}
                  </div>
                  {currentRules && (
                    <details>
                      <summary>Published sources and limitations</summary>
                      {currentRules.definition.sources.map((s) => (
                        <p key={s.url}>
                          <a href={s.url} target="_blank" rel="noopener noreferrer">
                            Official source
                          </a>{' '}
                          · {s.note}
                        </p>
                      ))}
                      {currentRules.definition.limitations.map((s) => (
                        <p key={s}>{s}</p>
                      ))}
                    </details>
                  )}
                </>
              )}
              {draft.step === 2 && (
                <>
                  <p>
                    Saved profile remains the source for education, language and experience.
                    Confirm/reconcile OCR in Documents before using it here.
                  </p>
                  <Link href="/profile">Review saved profile</Link>
                  <div className="discovery-form">
                    <FactInput
                      name="nationality"
                      title="Nationality (saved declaration)"
                      type="text"
                      draft={draft}
                      change={edit}
                    />
                    <FactInput
                      name="residence"
                      title="Residence country (saved declaration)"
                      type="text"
                      draft={draft}
                      change={edit}
                    />
                    <FactInput name="age" title="Age" type="number" draft={draft} change={edit} />
                    <FactInput
                      name="english"
                      title="Applicable English evidence prepared"
                      draft={draft}
                      change={edit}
                    />
                    <FactInput
                      name="refusalHistory"
                      title="Prior visa refusal voluntarily disclosed"
                      draft={draft}
                      change={edit}
                    />
                  </div>
                  {['education', 'language', 'experience'].map((section) => (
                    <div key={section}>
                      <h3>{sentence(section)}</h3>
                      <p>
                        {context?.portfolio[section]?.length || 0} saved record(s). These are
                        declarations, not independent verification.
                      </p>
                    </div>
                  ))}
                </>
              )}
              {draft.step === 3 && (
                <>
                  <p>
                    Enter one consistent planning period. Tuition paid includes deposits: do not
                    enter the same deposit again as another cost. Loan/GIC purchases and payments
                    are not performed here.
                  </p>
                  <div className="discovery-form">
                    <label>
                      Cost currency
                      <select
                        value={draft.costs.currency}
                        onChange={(e) =>
                          edit({ ...draft, costs: { ...draft.costs, currency: e.target.value } })
                        }
                      >
                        {currencies.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Tuition basis
                      <select
                        value={draft.costs.tuitionBasis || ''}
                        onChange={(e) => {
                          const costs = { ...draft.costs }
                          if (e.target.value) costs.tuitionBasis = e.target.value
                          else delete costs.tuitionBasis
                          edit({ ...draft, costs })
                        }}
                      >
                        <option value="">Not established</option>
                        <option value="annual">Annual tuition</option>
                        <option value="programme">Whole programme</option>
                        <option value="offer">First-period offer/CAS obligation</option>
                      </select>
                    </label>
                    <label>
                      Fee academic year
                      <input
                        value={draft.costs.tuitionYear || ''}
                        onChange={(e) => {
                          const costs = { ...draft.costs }
                          if (e.target.value) costs.tuitionYear = e.target.value
                          else delete costs.tuitionYear
                          edit({ ...draft, costs })
                        }}
                      />
                    </label>
                    {Object.entries({
                      tuition: 'Tuition obligation for the stated period',
                      tuitionPaid: 'Tuition already paid (including deposits)',
                      living: 'Estimated living expenses',
                      travel: 'Travel / return transport',
                      insurance: 'Insurance',
                      visaFees: 'Visa application fees',
                      healthSurcharge: 'Applicable health surcharge',
                      other: 'Other mandatory costs',
                      contingency: 'Optional contingency',
                    }).map(([key, title]) => (
                      <label key={key}>
                        {title}
                        <input
                          inputMode="decimal"
                          placeholder="Unknown"
                          value={draft.costs[key] || ''}
                          onChange={(e) => {
                            const costs = { ...draft.costs }
                            if (e.target.value) costs[key] = e.target.value
                            else delete costs[key]
                            edit({ ...draft, costs })
                          }}
                        />
                      </label>
                    ))}
                  </div>
                  {context?.programme && (
                    <button
                      className="ws-button secondary"
                      onClick={() => {
                        const p = context.programme!,
                          fee = p.facts.tuitionOptions?.length
                            ? p.facts.tuitionOptions.find((o) => o.intake === draft.intake)?.fee
                            : p.facts.tuition
                        if (!fee || !feeCoversIntake(fee.academicYear, draft.intake)) {
                          setError(
                            'No compatible catalogue tuition for this intake. Enter a documented offer or leave unknown.'
                          )
                          return
                        }
                        edit({
                          ...draft,
                          costs: {
                            ...draft.costs,
                            tuition: String(fee.amount),
                            currency: fee.currency,
                            tuitionBasis: fee.basis,
                            tuitionYear: fee.academicYear,
                          },
                        })
                        setNotice(
                          'Catalogue estimate copied; confirm against actual offer/CAS and intake year.'
                        )
                      }}
                    >
                      Use selected programme catalogue estimate
                    </button>
                  )}
                  {draft.country === 'GB' && (
                    <div className="discovery-form">
                      <label>
                        Evidence route
                        <select
                          value={String(draft.facts.fundingRoute || '')}
                          onChange={(e) =>
                            edit({
                              ...draft,
                              facts: { ...draft.facts, fundingRoute: e.target.value },
                            })
                          }
                        >
                          <option value="">Not established</option>
                          <option value="cash">Cash / deposits</option>
                          <option value="loan">Student loan</option>
                          <option value="sponsorship">Official sponsorship</option>
                        </select>
                      </label>
                      <FactInput
                        name="holdingStart"
                        title="Declared continuous-holding start"
                        type="date"
                        draft={draft}
                        change={edit}
                      />
                      <FactInput
                        name="holdingEnd"
                        title="Declared continuous-holding end"
                        type="date"
                        draft={draft}
                        change={edit}
                      />
                      <p>
                        A closing balance does not prove the minimum was maintained throughout the
                        period.
                      </p>
                    </div>
                  )}
                </>
              )}
              {draft.step === 4 && (
                <>
                  <p>
                    Use a private asset reference, not a bank/account number. Repeat assets must not
                    be entered twice. Planned loans, property and expected income are not available
                    visa funds.
                  </p>
                  {draft.funds.map((f, index) => (
                    <article key={f.id}>
                      <h3>Funding source {index + 1}</h3>
                      <div className="discovery-form">
                        {(
                          [
                            'assetRef',
                            'owner',
                            'amount',
                            'availableOn',
                            'lender',
                            'sanctionDate',
                            'restrictions',
                          ] as const
                        ).map((key) => (
                          <label key={key}>
                            {fieldNames[key]}
                            <input
                              type={key.endsWith('On') || key === 'sanctionDate' ? 'date' : 'text'}
                              value={f[key] || ''}
                              onChange={(e) =>
                                updateFund(index, {
                                  [key]: ['assetRef', 'owner', 'amount'].includes(key)
                                    ? e.target.value
                                    : e.target.value || undefined,
                                })
                              }
                            />
                          </label>
                        ))}
                        <label>
                          Category
                          <select
                            value={f.kind}
                            onChange={(e) => updateFund(index, { kind: e.target.value })}
                          >
                            {[
                              'savings',
                              'parent',
                              'sponsor',
                              'loan',
                              'scholarship',
                              'grant',
                              'deposit',
                              'gic',
                              'property',
                              'income',
                            ].map((k) => (
                              <option key={k} value={k}>
                                {k === 'gic' ? 'GIC' : sentence(k)}
                              </option>
                            ))}
                          </select>
                        </label>
                        {f.kind === 'loan' &&
                          (['proposedAmount', 'sanctionedAmount', 'disbursedAmount'] as const).map(
                            (key) => (
                              <label key={key}>
                                {fieldNames[key]}
                                <input
                                  inputMode="decimal"
                                  value={f[key] || ''}
                                  onChange={(e) =>
                                    updateFund(index, { [key]: e.target.value || undefined })
                                  }
                                />
                              </label>
                            )
                          )}
                        {f.kind === 'gic' && (
                          <label>
                            Instrument purchase status
                            <select
                              value={f.purchaseStatus || 'planned'}
                              onChange={(e) =>
                                updateFund(index, {
                                  purchaseStatus: e.target.value as 'planned' | 'purchased',
                                })
                              }
                            >
                              <option value="planned">Planned</option>
                              <option value="purchased">Purchased — evidence required</option>
                            </select>
                          </label>
                        )}
                        <label>
                          Currency
                          <select
                            value={f.currency}
                            onChange={(e) => updateFund(index, { currency: e.target.value })}
                          >
                            {currencies.map((c) => (
                              <option key={c}>{c}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Availability status
                          <select
                            value={f.status}
                            onChange={(e) => updateFund(index, { status: e.target.value })}
                          >
                            {['planned', 'applied', 'sanctioned', 'available'].map((s) => (
                              <option key={s} value={s}>
                                {sentence(s)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Sponsor
                          <select
                            value={f.sponsorId || ''}
                            onChange={(e) =>
                              updateFund(index, { sponsorId: e.target.value || undefined })
                            }
                          >
                            <option value="">No sponsor linked</option>
                            {draft.sponsors.map((s, i) => (
                              <option key={s.id} value={s.id}>
                                Sponsor {i + 1}: {s.relationship}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <EvidencePicker
                        draft={draft}
                        context={context}
                        selected={f.evidenceIds}
                        onChange={(ids) => updateFund(index, { evidenceIds: ids })}
                      />
                      <button
                        className="ws-button secondary"
                        onClick={() =>
                          edit({ ...draft, funds: draft.funds.filter((x) => x.id !== f.id) })
                        }
                      >
                        Remove funding source {index + 1}
                      </button>
                    </article>
                  ))}
                  <button
                    className="ws-button secondary"
                    disabled={draft.funds.length >= 30}
                    onClick={() =>
                      edit({
                        ...draft,
                        funds: [
                          ...draft.funds,
                          {
                            id: crypto.randomUUID(),
                            assetRef: '',
                            owner: '',
                            amount: '0',
                            currency: draft.costs.currency,
                            kind: 'savings',
                            status: 'planned',
                            evidenceIds: [],
                          },
                        ],
                      })
                    }
                  >
                    Add funding source
                  </button>
                </>
              )}
              {draft.step === 5 && (
                <>
                  <div className="discovery-form">
                    {['dependants', 'partner', 'schoolChildren'].map((name) => (
                      <FactInput
                        key={name}
                        name={name}
                        title={fieldNames[name] + ' travelling with you (enter 0 if none)'}
                        type="number"
                        draft={draft}
                        change={edit}
                      />
                    ))}
                  </div>
                  <p>
                    Dependants require separate eligibility and financial review. Sponsor income is
                    declared context, not a creditworthiness decision or invented salary threshold.
                  </p>
                  {draft.sponsors.map((s, i) => (
                    <article key={s.id}>
                      <h3>Sponsor {i + 1}</h3>
                      <label>
                        Income / commitments currency
                        <select
                          value={s.currency}
                          onChange={(e) =>
                            edit({
                              ...draft,
                              sponsors: draft.sponsors.map((x) =>
                                x.id === s.id ? { ...x, currency: e.target.value } : x
                              ),
                            })
                          }
                        >
                          {currencies.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </label>
                      <div className="discovery-form">
                        {(
                          [
                            'relationship',
                            'country',
                            'income',
                            'commitments',
                            'occupation',
                          ] as const
                        ).map((k) => (
                          <label key={k}>
                            {fieldNames[k]}
                            <input
                              value={s[k] || ''}
                              onChange={(e) =>
                                edit({
                                  ...draft,
                                  sponsors: draft.sponsors.map((x) =>
                                    x.id === s.id
                                      ? {
                                          ...x,
                                          [k]: ['relationship', 'country'].includes(k)
                                            ? e.target.value
                                            : e.target.value || undefined,
                                        }
                                      : x
                                  ),
                                })
                              }
                            />
                          </label>
                        ))}
                      </div>
                      <label>
                        <input
                          type="checkbox"
                          checked={s.declaration}
                          onChange={(e) =>
                            edit({
                              ...draft,
                              sponsors: draft.sponsors.map((x) =>
                                x.id === s.id ? { ...x, declaration: e.target.checked } : x
                              ),
                            })
                          }
                        />
                        Sponsor declaration prepared
                      </label>
                      <EvidencePicker
                        draft={draft}
                        context={context}
                        selected={s.evidenceIds}
                        onChange={(ids) =>
                          edit({
                            ...draft,
                            sponsors: draft.sponsors.map((x) =>
                              x.id === s.id ? { ...x, evidenceIds: ids } : x
                            ),
                          })
                        }
                      />
                    </article>
                  ))}
                  <button
                    className="ws-button secondary"
                    disabled={draft.sponsors.length >= 10}
                    onClick={() =>
                      edit({
                        ...draft,
                        sponsors: [
                          ...draft.sponsors,
                          {
                            id: crypto.randomUUID(),
                            relationship: '',
                            country: '',
                            currency: draft.costs.currency,
                            declaration: false,
                            evidenceIds: [],
                          },
                        ],
                      })
                    }
                  >
                    Add sponsor
                  </button>
                </>
              )}
              {draft.step === 6 && (
                <>
                  <Link href="/documents">Open secure document vault</Link>
                  <p>
                    Only current security-approved versions can be linked. Confirmation and
                    professional verification remain separate.
                  </p>
                  <FactInput
                    name="insurance"
                    title="Applicable insurance prepared"
                    draft={draft}
                    change={edit}
                  />
                  {context?.documents.map((doc) => {
                    const existing = draft.evidence.find((e) => e.documentId === doc.id)
                    return (
                      <article key={doc.id}>
                        <h3>{doc.title}</h3>
                        <p>
                          {doc.review_status
                            ? label(doc.review_status)
                            : 'Uploaded — extraction/review pending'}
                        </p>
                        <label>
                          Use as evidence
                          <select
                            value={existing?.kind || ''}
                            onChange={(e) =>
                              edit({
                                ...draft,
                                evidence: [
                                  ...draft.evidence.filter((x) => x.documentId !== doc.id),
                                  ...(e.target.value
                                    ? [
                                        {
                                          kind: e.target.value,
                                          documentId: doc.id,
                                          versionId: doc.currentVersionId,
                                          ...(doc.result_id ? { resultId: doc.result_id } : {}),
                                        },
                                      ]
                                    : []),
                                ],
                              })
                            }
                          >
                            <option value="">Not linked</option>
                            {[
                              'passport',
                              'admission',
                              'academic',
                              'english',
                              'financial',
                              'sponsorship',
                              'tuition_receipt',
                              'insurance',
                              'medical',
                              'pal',
                              'caq',
                              'atas',
                              'emirates_id',
                              'photo',
                              'study_statement',
                            ].map((k) => (
                              <option key={k} value={k}>
                                {sentence(k)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <Link href={`/documents/${doc.id}/review`}>
                          Review original and extraction
                        </Link>
                      </article>
                    )
                  })}
                  {!context?.documents.length && (
                    <p>No current security-approved documents available.</p>
                  )}
                </>
              )}
            </fieldset>
            {draft.step === steps.length - 1 && !snapshot && (
              <p>
                No result yet. Choose a destination in step 1, then press “Check my requirements”.
              </p>
            )}
            <div className="discovery-actions visa-step-actions">
              <button
                className="ws-button secondary"
                disabled={busy || draft.step === 0}
                onClick={() => edit({ ...draft, step: draft.step - 1 })}
              >
                Back
              </button>
              {draft.step < steps.length - 1 && (
                <button
                  className="ws-button"
                  disabled={busy}
                  onClick={() => edit({ ...draft, step: draft.step + 1 })}
                >
                  Next step
                </button>
              )}
              <button
                className="ws-button secondary"
                disabled={busy || user?.role !== 'student'}
                onClick={() => void save()}
              >
                Save draft
              </button>
              <button
                className="ws-button"
                disabled={busy || !draft.country || user?.role !== 'student'}
                onClick={() => void assess()}
              >
                Check my requirements
              </button>
            </div>
          </section>
          {snapshot && (
            <section className="workspace-panel" aria-label="Assessment result">
              <h2>{label(snapshot.result.status)}</h2>
              <p>{snapshot.result.disclaimer}</p>
              {snapshot.potentiallyOutdated && (
                <p role="alert">Reassessment recommended: {snapshot.outdatedReasons.join('; ')}</p>
              )}
              <p>
                {snapshot.assessmentDate} · rule revision {snapshot.rule?.revision || 'unavailable'}
              </p>
              <div className="discovery-stats">
                {Object.entries({
                  remainingTuition: 'Remaining tuition',
                  publishedLivingSubtotal: 'Published living subtotal',
                  publishedFinancialSubtotal:
                    'Published financial subtotal (not authority acceptance)',
                  estimatedStudyCost: 'Estimated study cost',
                  declaredPlanningShortfall: 'Gap against declared funds — planning only',
                }).map(([key, title]) => (
                  <div key={key}>
                    <p>{title}</p>
                    <strong>
                      {(snapshot.result.finance[
                        key as keyof Result['result']['finance']
                      ] as string) || 'Not established'}{' '}
                      {snapshot.result.finance.currency}
                    </strong>
                  </div>
                ))}
              </div>
              <p>
                Accepted-funding shortfall: requires evidence/acceptability review. Currency
                conversion unavailable.
              </p>
              {snapshot.result.finance.estimatedCostIncomplete && (
                <p>Estimated study cost is incomplete.</p>
              )}
              {snapshot.result.finance.notes.map((s) => (
                <p key={s}>{s}</p>
              ))}
              {Object.entries(snapshot.result.finance.byCurrency).map(([currency, f]) => (
                <p key={currency}>
                  {currency}: declared {f.declared}; linked confirmed-document amount{' '}
                  {f.documentSupported}; requiring manual review {f.requiringManualReview}. None is
                  certified authority-accepted.
                </p>
              ))}
              <h3>Published requirement findings</h3>
              <details>
                <summary>Official sources and calculation scope</summary>
                <p>
                  Verified {snapshot.rule?.definition.verifiedOn || 'not established'}; review by{' '}
                  {snapshot.rule?.definition.reviewAfter || 'not established'}.
                </p>
                {snapshot.rule?.definition.sources.map((s) => (
                  <p key={s.url}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer">
                      Official source
                    </a>{' '}
                    · {s.note}
                  </p>
                ))}
              </details>
              <h3>Funding evidence review</h3>
              {snapshot.result.funding.map((f) => (
                <article key={f.id}>
                  <h4>
                    {label(f.kind)} · {f.amount} {f.currency} · {label(f.status)}
                  </h4>
                  <ul>
                    {f.reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </article>
              ))}
              {snapshot.result.results.map((r) => (
                <article key={r.key}>
                  <h4>
                    {r.label} · {label(r.status)}
                  </h4>
                  <p>{r.reason}</p>
                  {r.source && (
                    <a href={r.source} target="_blank" rel="noopener noreferrer">
                      Official requirement source
                    </a>
                  )}
                </article>
              ))}
              <h3>Next actions</h3>
              <ol>
                {snapshot.result.nextActions.map((a) => (
                  <li key={a.requirement}>{a.action}</li>
                ))}
              </ol>
              <button className="ws-button secondary" onClick={() => void action(download)}>
                Download private preparation report
              </button>
              {snapshot.reviews.map((r) => (
                <blockquote key={r.id}>{r.note}</blockquote>
              ))}
              {user?.role === 'consultant' || user?.role === 'admin' ? (
                <>
                  <label>
                    Preparation review remarks
                    <textarea
                      value={reviewNote}
                      maxLength={3000}
                      onChange={(e) => setReviewNote(e.target.value)}
                    />
                  </label>
                  <button
                    className="ws-button secondary"
                    disabled={busy || !reviewNote.trim()}
                    onClick={() =>
                      void action(async () => {
                        await api.post(`/visa-preparation/snapshots/${snapshot.id}/reviews`, {
                          note: reviewNote,
                        })
                        setSnapshot(
                          (await api.get(`/visa-preparation/snapshots/${snapshot.id}`)).data
                        )
                      })
                    }
                  >
                    Record authorized review
                  </button>
                </>
              ) : null}
            </section>
          )}
          {caseId && (
            <section className="workspace-panel">
              <h2>Assessment history</h2>
              <p>
                Snapshots retain previous inputs and rule versions. Compare financial breakdowns and
                findings by opening each dated result.
              </p>
              {history.map((h) => (
                <div key={h.id} className="discovery-actions">
                  <button
                    className="ws-button secondary"
                    key={h.id}
                    onClick={() =>
                      void action(async () =>
                        setSnapshot((await api.get(`/visa-preparation/snapshots/${h.id}`)).data)
                      )
                    }
                  >
                    {new Date(h.created_at).toLocaleString()} · {h.id.slice(0, 8)}
                  </button>
                  <button
                    className="ws-button secondary"
                    disabled={!snapshot}
                    onClick={() =>
                      void action(async () =>
                        setComparison((await api.get(`/visa-preparation/snapshots/${h.id}`)).data)
                      )
                    }
                  >
                    Compare with displayed result
                  </button>
                </div>
              ))}
              {snapshot && comparison && (
                <div className="discovery-grid">
                  <article>
                    <h3>Displayed assessment · {snapshot.assessmentDate}</h3>
                    <p>{label(snapshot.result.status)}</p>
                    <p>
                      Estimated cost: {snapshot.result.finance.estimatedStudyCost || 'unknown'}{' '}
                      {snapshot.result.finance.currency}
                    </p>
                    <p>
                      Declared planning shortfall:{' '}
                      {snapshot.result.finance.declaredPlanningShortfall || 'unknown'}{' '}
                      {snapshot.result.finance.currency}
                    </p>
                    <p>{snapshot.result.nextActions.length} unresolved actions</p>
                  </article>
                  <article>
                    <h3>Comparison assessment · {comparison.assessmentDate}</h3>
                    <p>{label(comparison.result.status)}</p>
                    <p>
                      Estimated cost: {comparison.result.finance.estimatedStudyCost || 'unknown'}{' '}
                      {comparison.result.finance.currency}
                    </p>
                    <p>
                      Declared planning shortfall:{' '}
                      {comparison.result.finance.declaredPlanningShortfall || 'unknown'}{' '}
                      {comparison.result.finance.currency}
                    </p>
                    <p>{comparison.result.nextActions.length} unresolved actions</p>
                    <p>
                      Different currencies, periods or rule versions are not directly
                      interchangeable.
                    </p>
                  </article>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  )
}
