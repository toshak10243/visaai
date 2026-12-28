'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'
import {
  Programme,
  Preferences,
  Run,
  destinations,
  categories,
  fee,
  feeCoversIntake,
} from '@/lib/discovery'
import './discovery.css'
import MaintenancePanel from './MaintenancePanel'
import { ResponsiveFilters } from '@/components/ui/ResponsiveFilters'
const initial: Preferences = { destinations: [], currency: 'INR', budgetBasis: 'annual' }
type CatalogueMetrics = {
  destinations: {
    country: string
    state: string
    institutions: number
    programmes: number
    incomplete_requirements: number
    missing_international_tuition: number
    stale: number
    missing_english: number
    missing_intakes: number
    missing_academic_information: number
    missing_deadlines: number
  }[]
  categories: { subject: string; level: string; state: string; programmes: number }[]
  imports: { id: string; format: string; record_count: number; created_at: string }[]
  verification: {
    programmes: number
    with_sources: number
    complete_requirements: number
    oldest_verification: string
    newest_verification: string
  }
  note: string
}
function OfficialLink({ url, children }: { url?: string; children: React.ReactNode }) {
  return url && /^https:\/\//.test(url) ? (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {children} ↗
    </a>
  ) : (
    <span className="ws-muted">Not yet verified</span>
  )
}
function Facts({ item }: { item: Programme }) {
  const f = item.facts
  return (
    <div className="discovery-detail">
      <p>{f.overview || 'Programme overview unavailable.'}</p>
      <dl>
        <dt>Campus</dt>
        <dd>
          {item.campus}, {item.city}
        </dd>
        <dt>Qualification / mode</dt>
        <dd>
          {f.qualification || 'Unavailable'} · {f.mode || 'Unavailable'}
        </dd>
        <dt>Duration</dt>
        <dd>{f.durationMonths ? `${f.durationMonths} months` : 'Unavailable'}</dd>
        <dt>Tuition</dt>
        <dd>{fee(item)}</dd>
        {f.tuitionOptions?.map((o) => (
          <dd key={o.intake}>
            {o.intake}: {o.fee.currency} {o.fee.amount.toLocaleString()} / {o.fee.basis} ·{' '}
            {o.fee.academicYear} · {o.fee.international ? 'international' : 'audience needs review'}
          </dd>
        ))}
        {!!f.durationOptions?.length && <dt>Intake-specific duration</dt>}
        {f.durationOptions?.map((o) => (
          <dd key={o.intake}>
            {o.intake}: {o.months} months · intake-specific duration
          </dd>
        ))}
        <dt>Living cost</dt>
        <dd>
          {f.living
            ? `${f.living.currency} ${f.living.amount.toLocaleString()} / ${f.living.basis} · ${f.living.estimated ? 'estimate' : 'published'}`
            : 'Unavailable; excluded from total'}
        </dd>
        <dt>Application fee</dt>
        <dd>
          {f.applicationFee
            ? `${f.applicationFee.currency} ${f.applicationFee.amount}`
            : 'Unavailable'}
        </dd>
        <dt>Intakes / deadlines</dt>
        <dd>
          {f.intakes.length
            ? f.intakes.map((i) => (
                <p key={i.month}>
                  {i.month} · {i.deadline || 'Deadline unavailable'}
                </p>
              ))
            : 'Next intake unavailable'}
        </dd>
      </dl>
      <h4>Published requirements</h4>
      {f.admissionNotes?.map((n, i) => (
        <p key={i}>
          <strong>{n.kind.replaceAll('_', ' ')}</strong>: {n.label}{' '}
          <OfficialLink url={n.source}>Source — manual review required</OfficialLink>
        </p>
      ))}
      {!f.requirementsComplete && (
        <p className="discovery-warning">
          Requirement modelling is incomplete. Official admissions review is required.
        </p>
      )}
      <ul>
        {f.requirements.map((r) => (
          <li key={r.key}>
            {r.label} <OfficialLink url={r.source}>Source</OfficialLink>
          </li>
        ))}
      </ul>
      <h4>English proficiency</h4>
      {f.english.length ? (
        f.english.map((e) => (
          <p key={e.test}>
            {e.test} overall {e.overall}
            {e.sections
              ? ' · ' +
                Object.entries(e.sections)
                  .map(([k, v]) => `${k} ${v}`)
                  .join(', ')
              : ''}
            . <OfficialLink url={e.source}>Source</OfficialLink>
          </p>
        ))
      ) : (
        <p>Test requirements unavailable. No waiver is assumed.</p>
      )}
      <h4>Required documents</h4>
      <p>{f.documents?.join(', ') || 'Not yet modelled; check official instructions.'}</p>
      <h4>Scholarships</h4>
      {f.scholarships?.length ? (
        f.scholarships.map((s) => (
          <p key={s.name}>
            <strong>{s.name}</strong> — {s.benefit}. {s.criteria}.{' '}
            {s.separateApplication ? 'Separate application required.' : ''}{' '}
            <OfficialLink url={s.source}>Official details</OfficialLink>
          </p>
        ))
      ) : (
        <p>
          Verified scholarship information unavailable; this does not mean no scholarships exist.
        </p>
      )}
      <h4>Sources and verification</h4>
      <p>
        Verified {f.verifiedOn} · review after {f.staleAfterDays} days · revision {item.revision}
      </p>
      <ul>
        {f.sources.map((s) => (
          <li key={s.url}>
            <OfficialLink url={s.url}>{s.note}</OfficialLink> · retrieved {s.retrievedOn}
          </li>
        ))}
      </ul>
      <div className="programme-official-links">
        <OfficialLink url={f.programmeUrl}>Official programme</OfficialLink>
        <OfficialLink url={f.applyUrl}>Official application instructions</OfficialLink>
      </div>
    </div>
  )
}
export default function Discovery({ programmeId }: { programmeId?: string }) {
  const user = useAuthStore((s) => s.user),
    admin = user?.role === 'admin',
    student = user?.role === 'student'
  const [tab, setTab] = useState('discover'),
    [preferences, setPreferences] = useState<Preferences>(initial),
    [revision, setRevision] = useState(0),
    [run, setRun] = useState<Run | null>(null),
    [catalogue, setCatalogue] = useState<Programme[]>([]),
    [saved, setSaved] = useState<Programme[]>([]),
    [history, setHistory] = useState<Run[]>([]),
    [comparison, setComparison] = useState<Programme[]>([]),
    [selected, setSelected] = useState<string[]>([]),
    [total, setTotal] = useState(0),
    [page, setPage] = useState(1),
    [search, setSearch] = useState(''),
    [country, setCountry] = useState(''),
    [category, setCategory] = useState(''),
    [sort, setSort] = useState('relevance'),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [loadingCatalogue, setLoadingCatalogue] = useState(true),
    [filtersReady, setFiltersReady] = useState(false),
    [filters, setFilters] = useState<Record<string, string>>({}),
    [priorityGap, setPriorityGap] = useState(''),
    [detail, setDetail] = useState<Programme | null>(null),
    [importText, setImportText] = useState(''),
    [importFormat, setImportFormat] = useState<'json' | 'csv'>('json'),
    [metrics, setMetrics] = useState<CatalogueMetrics | null>(null),
    [weightsText, setWeightsText] = useState(
      '{"academic":30,"relevance":25,"budget":20,"english":10,"destination":10,"timing":5}'
    ),
    [preview, setPreview] = useState<
      { index: number; valid: boolean; duplicate?: boolean; error?: string }[] | null
    >(null),
    [coverage, setCoverage] = useState<
      { country: string; universities: number; programmes: number }[]
    >([])
  async function action(fn: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(apiErrorMessage(e, 'Request failed. Try again.'))
    } finally {
      setBusy(false)
    }
  }
  async function refreshSaved() {
    if (student) setSaved((await api.get('/discovery/saved')).data)
  }
  useEffect(() => {
    if (!filtersReady) return
    let active = true
    Promise.all([
      api.get(tab === 'manage' && admin ? '/discovery/management' : '/discovery/catalogue', {
        params: {
          ...filters,
          ...(tab === 'manage' && priorityGap ? { incomplete: priorityGap } : {}),
          page,
          country: country || undefined,
          search: search || undefined,
          sort,
        },
      }),
      programmeId ? api.get(`/discovery/programmes/${programmeId}`) : Promise.resolve(null),
    ])
      .then(([c, d]) => {
        if (active) {
          setCatalogue(c.data.items)
          setTotal(c.data.total)
          setCoverage(c.data.coverage)
          if (d) setDetail(d.data)
        }
      })
      .catch((e) => {
        if (active) setError(apiErrorMessage(e, 'Could not load programmes'))
      })
      .finally(() => {
        if (active) setLoadingCatalogue(false)
      })
    return () => {
      active = false
    }
  }, [page, country, search, programmeId, filters, sort, tab, admin, filtersReady, priorityGap])
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const s = JSON.parse(sessionStorage.getItem('abroados-discovery-filters') || 'null')
        if (s) {
          setCountry(s.country || '')
          setSearch(s.search || '')
          setSort(s.sort || 'relevance')
          setFilters(s.filters || {})
        }
      } catch {
        /* Optional browser storage */
      }
      setFiltersReady(true)
    })
    return () => cancelAnimationFrame(frame)
  }, [])
  useEffect(() => {
    if (!filtersReady) return
    try {
      sessionStorage.setItem(
        'abroados-discovery-filters',
        JSON.stringify({ country, search, sort, filters })
      )
    } catch {
      /* Optional browser storage */
    }
  }, [country, search, sort, filters, filtersReady])
  useEffect(() => {
    if (!student) return
    let active = true
    Promise.all([
      api.get('/discovery/preferences'),
      api.get('/discovery/saved'),
      api.get('/discovery/recommendations'),
    ])
      .then(([p, s, h]) => {
        if (active) {
          setPreferences(p.data.preferences)
          setRevision(p.data.revision)
          setSaved(s.data)
          setHistory(h.data)
        }
      })
      .catch((e) => {
        if (active) setError(apiErrorMessage(e, 'Could not load preferences'))
      })
    return () => {
      active = false
    }
  }, [student])
  const change = (key: keyof Preferences, value: unknown) =>
    setPreferences((p) => {
      const next = { ...p, [key]: value }
      if (value === '' || value === undefined) delete next[key]
      return next
    })
  async function generate() {
    await action(async () => {
      const p = await api.put('/discovery/preferences', { preferences, revision })
      setRevision(p.data.revision)
      const r = await api.post('/discovery/recommendations')
      setRun(r.data)
      setPage(1)
      setNotice('Recommendations generated from your saved profile. No external AI used.')
      setHistory((await api.get('/discovery/recommendations')).data)
    })
  }
  async function toggle(item: Programme) {
    await action(async () => {
      if (saved.some((s) => s.id === item.id)) await api.delete(`/discovery/saved/${item.id}`)
      else await api.post('/discovery/saved', { programmeId: item.id })
      await refreshSaved()
    })
  }
  let items = tab === 'saved' ? saved : run ? run.results : catalogue
  items = items.filter(
    (i) =>
      (!category || i.assessment?.category === category) &&
      (!country || i.country === country) &&
      (!search ||
        (!run && tab === 'discover') ||
        `${i.title} ${i.university} ${i.subject}`.toLowerCase().includes(search.toLowerCase()))
  )
  if (run || tab === 'saved')
    items = items.filter((i) => {
      const tuition = i.facts.tuitionOptions?.length
        ? i.facts.tuitionOptions.find((o) => o.intake === filters.intake)?.fee
        : i.facts.tuition
      const duration = i.facts.durationOptions?.length
        ? i.facts.durationOptions.find((o) => o.intake === filters.intake)?.months
        : i.facts.durationMonths
      return (
        (!filters.level || i.level === filters.level) &&
        (!filters.city || i.city.toLowerCase() === filters.city.toLowerCase()) &&
        (!filters.subject ||
          `${i.title} ${i.subject}`.toLowerCase().includes(filters.subject.toLowerCase())) &&
        (!filters.maxDuration || (!!duration && duration <= Number(filters.maxDuration))) &&
        (!filters.englishTest || i.facts.english.some((e) => e.test === filters.englishTest)) &&
        (!filters.intake || i.facts.intakes.some((n) => n.month === filters.intake)) &&
        (!filters.scholarship || !!i.facts.scholarships?.length) &&
        (!filters.maxTuition ||
          (!!tuition &&
            tuition.international &&
            feeCoversIntake(tuition.academicYear, filters.intake) &&
            tuition.currency === filters.currency &&
            tuition.basis === filters.feeBasis &&
            tuition.amount <= Number(filters.maxTuition)))
      )
    })
  if (sort === 'tuition')
    items = [...items].sort((a, b) => {
      const x = a.facts.tuition,
        y = b.facts.tuition
      return x && y && x.currency === y.currency && x.basis === y.basis
        ? x.amount - y.amount
        : x
          ? y
            ? a.title.localeCompare(b.title)
            : -1
          : 1
    })
  if (sort === 'duration')
    items = [...items].sort(
      (a, b) => (a.facts.durationMonths ?? Infinity) - (b.facts.durationMonths ?? Infinity)
    )
  if (sort === 'deadline')
    items = [...items].sort((a, b) =>
      (a.facts.intakes.find((i) => i.deadline)?.deadline || '9999').localeCompare(
        b.facts.intakes.find((i) => i.deadline)?.deadline || '9999'
      )
    )
  const visible = run || tab === 'saved' ? items.slice((page - 1) * 12, page * 12) : items
  return (
    <div className="workspace-page discovery">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">STUDY DISCOVERY</p>
          <h1>{detail ? detail.title : 'Find a programme that fits your goals'}</h1>
          <p>Browse universities below, or let us pick the ones that fit your profile.</p>
        </div>
        <Link className="ws-text-button" href="/universities/legacy">
          Previous shortlist
        </Link>
      </header>
      {error && (
        <p role="alert" className="discovery-warning">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <p className="discovery-disclaimer">
        Profile match is not admission probability. Admission and visa approval are decided by the
        relevant institutions and authorities. Catalogue coverage is limited.
      </p>
      {detail ? (
        <section className="workspace-panel programme-detail-panel">
          <p>
            {detail.university} · {destinations[detail.country]} · {detail.city}
          </p>
          <Facts item={detail} />
          <div className="programme-detail-actions">
          {student && (
            <button
              className="ws-button"
              disabled={busy || detail.state !== 'published'}
              onClick={() => toggle(detail)}
            >
              {saved.some((s) => s.id === detail.id) ? 'Remove from shortlist' : 'Save programme'}
            </button>
          )}
          <Link className="ws-button secondary" href="/universities">Back to discovery</Link>
          </div>
        </section>
      ) : (
        <>
          <nav aria-label="Discovery views" className="discovery-tabs">
            {[
              ['discover', 'Discover programmes'],
              ...(student
                ? [
                    ['saved', `My shortlist (${saved.length})`],
                    ['history', 'Recommendation history'],
                  ]
                : []),
              ...(admin ? [['manage', 'Manage catalogue']] : []),
            ].map(([id, label]) => (
              <button
                key={id}
                className={'ws-button ' + (tab === id ? '' : 'secondary')}
                aria-pressed={tab === id}
                onClick={() => {
                  setTab(id)
                  setPage(1)
                }}
              >
                {label}
              </button>
            ))}
          </nav>
          {tab === 'discover' && student && !run && (
            <section className="workspace-panel discovery-start" aria-label="Get your matches">
              <div>
                <h2>Which programmes suit you?</h2>
                <p>We compare your profile with each programme. You can change preferences below.</p>
              </div>
              <button className="ws-button" disabled={busy} onClick={generate}>
                {busy ? 'Working…' : 'Show my matches'}
              </button>
            </section>
          )}
          {tab === 'discover' && student && (
            <details className="workspace-panel">
              <summary>Change my preferences (optional)</summary>
              <p>
                Existing profile information is reused; confirm the prefilled budget period. Confirm
                OCR corrections in Documents and explicitly reconcile them into your profile before
                generating recommendations.
              </p>
              <fieldset>
                <legend>Destinations · leave empty to explore all</legend>
                <div className="discovery-checks">
                  {Object.entries(destinations).map(([code, label]) => (
                    <label key={code}>
                      <input
                        type="checkbox"
                        checked={preferences.destinations.includes(code)}
                        onChange={(e) =>
                          change(
                            'destinations',
                            e.target.checked
                              ? [...preferences.destinations, code]
                              : preferences.destinations.filter((c) => c !== code)
                          )
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="discovery-form">
                <label>
                  Study level
                  <select
                    value={preferences.level || ''}
                    onChange={(e) => change('level', e.target.value)}
                  >
                    <option value="">Undecided</option>
                    {['undergraduate', 'postgraduate', 'doctoral'].map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                {[
                  ['subject', 'Subject area'],
                  ['specialization', 'Specialization'],
                  ['qualification', 'Preferred qualification'],
                  ['city', 'Preferred city'],
                ].map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <input
                      maxLength={150}
                      value={String(preferences[key as keyof Preferences] || '')}
                      onChange={(e) => change(key as keyof Preferences, e.target.value)}
                    />
                  </label>
                ))}
                <label>
                  Intake
                  <input
                    type="month"
                    value={preferences.intake || ''}
                    onChange={(e) => change('intake', e.target.value)}
                  />
                </label>
                <label>
                  Budget currency
                  <select
                    value={preferences.currency}
                    onChange={(e) => change('currency', e.target.value)}
                  >
                    {['INR', 'CAD', 'EUR', 'AED', 'AUD', 'GBP', 'USD'].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Budget period
                  <select
                    value={preferences.budgetBasis}
                    onChange={(e) => change('budgetBasis', e.target.value)}
                  >
                    <option value="annual">Annual</option>
                    <option value="programme">Whole programme</option>
                  </select>
                </label>
                {[
                  ['tuitionBudget', 'Maximum tuition budget'],
                  ['totalBudget', 'Maximum overall budget'],
                  ['maxDurationMonths', 'Maximum duration (months)'],
                ].map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <input
                      type="number"
                      min={0}
                      max={key === 'maxDurationMonths' ? 120 : 1000000000}
                      value={
                        preferences[key as keyof Preferences] === undefined
                          ? ''
                          : String(preferences[key as keyof Preferences])
                      }
                      onChange={(e) =>
                        change(
                          key as keyof Preferences,
                          e.target.value === '' ? undefined : Number(e.target.value)
                        )
                      }
                    />
                  </label>
                ))}
                <label className="discovery-wide">
                  Career goals
                  <textarea
                    aria-label="Career goals"
                    maxLength={2000}
                    rows={3}
                    value={preferences.careerGoals || ''}
                    onChange={(e) => change('careerGoals', e.target.value)}
                  />
                </label>
              </div>
              <label>
                <input
                  type="checkbox"
                  checked={preferences.scholarshipInterest || false}
                  onChange={(e) => change('scholarshipInterest', e.target.checked)}
                />{' '}
                Interested in verified scholarship information
              </label>
              <p className="ws-muted">
                No automatic grade or currency conversion. Overall affordability stays unknown when
                costs are incomplete.
              </p>
              <button className="ws-button" disabled={busy} onClick={generate}>
                {busy
                  ? 'Working…'
                  : run
                    ? 'Update preferences & regenerate'
                    : 'Save preferences & find matches'}
              </button>
            </details>
          )}
          {tab === 'discover' && run && (
            <section className="workspace-panel">
              <h2>Your recommendation overview</h2>
              <div className="discovery-stats">
                {Object.entries(run.summary.categories).map(([k, v]) => (
                  <div key={k}>
                    <strong>{v}</strong>
                    <span>{categories[k]}</span>
                    <meter
                      aria-label={categories[k]}
                      min={0}
                      max={Math.max(1, run.summary.candidateCount)}
                      value={v}
                    />
                  </div>
                ))}
              </div>
              <p>{run.summary.coverageWarning}</p>
              <details>
                <summary>Destination and tuition budget breakdown</summary>
                <div className="discovery-stats">
                  {Object.entries(run.summary.destinations).map(([k, v]) => (
                    <div key={k}>
                      <strong>{v}</strong>
                      <span>{destinations[k]}</span>
                      <meter
                        min={0}
                        max={Math.max(1, run.summary.candidateCount)}
                        value={v}
                        aria-label={`${destinations[k]} programmes in this run`}
                      />
                    </div>
                  ))}
                </div>
                <p>
                  Tuition budget suitability in this run:{' '}
                  {run.summary.budgetDistribution
                    ? Object.entries(run.summary.budgetDistribution)
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(' · ')
                    : 'Not recorded in this historical run; regenerate for current data.'}
                </p>
              </details>
              {run.summary.truncated && (
                <p>Narrow your preferences: only 200 candidate programmes were evaluated.</p>
              )}
              <details>
                <summary>Missing profile information and scoring method</summary>
                <ul>
                  {run.summary.missingProfile.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
                <p>
                  Default weights: academics 30%, course/career 25%, budget 20%, English 10%,
                  destination 10%, intake/duration 5%. Score is withheld below 60% evaluable weight.
                  Missing inputs receive zero; mandatory gaps remain visible.
                </p>
                {run.summary.methodology && (
                  <p>
                    Weights used for this run:{' '}
                    {Object.entries(run.summary.methodology)
                      .map(([k, v]) => `${k} ${v}%`)
                      .join(' · ')}
                    .
                  </p>
                )}
                <Link href="/profile">Review your profile</Link>
              </details>
            </section>
          )}
          {['discover', 'saved'].includes(tab) && (
            <>
              <ResponsiveFilters>
                <label>
                  Search programmes
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value)
                      setPage(1)
                    }}
                  />
                </label>
                <label>
                  Destination
                  <select
                    value={country}
                    onChange={(e) => {
                      setCountry(e.target.value)
                      setPage(1)
                    }}
                  >
                    <option value="">All destinations</option>
                    {Object.entries(destinations).map(([c, n]) => (
                      <option key={c} value={c}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Match category
                  <select
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value)
                      setPage(1)
                    }}
                  >
                    <option value="">All / not assessed</option>
                    {Object.entries(categories).map(([c, n]) => (
                      <option key={c} value={c}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Sort
                  <select value={sort} onChange={(e) => setSort(e.target.value)}>
                    <option value="relevance">Profile relevance</option>
                    <option value="tuition">Tuition (same currency/period)</option>
                    <option value="duration">Duration</option>
                    <option value="deadline">Deadline</option>
                  </select>
                </label>
              </ResponsiveFilters>
              <details className="workspace-panel">
                <summary>More filters</summary>
                <div className="discovery-form">
                  {[
                    ['level', 'Qualification level', ['undergraduate', 'postgraduate', 'doctoral']],
                    ['englishTest', 'Accepted English test', ['IELTS', 'PTE', 'TOEFL', 'Duolingo']],
                    ['institutionType', 'Institution type', ['public', 'private']],
                  ].map(([key, label, options]) => (
                    <label key={String(key)}>
                      {String(label)}
                      <select
                        value={filters[String(key)] || ''}
                        onChange={(e) => {
                          setFilters((f) => ({ ...f, [String(key)]: e.target.value }))
                          setPage(1)
                        }}
                      >
                        <option value="">Any / undecided</option>
                        {(options as string[]).map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                  {[
                    ['subject', 'Subject text', 'text'],
                    ['city', 'City', 'text'],
                    ['intake', 'Intake month', 'month'],
                    ['maxDuration', 'Maximum duration months', 'number'],
                    ['maxTuition', 'Maximum tuition', 'number'],
                  ].map(([key, label, type]) => (
                    <label key={key}>
                      {label}
                      <input
                        type={type}
                        min={0}
                        value={filters[key] || ''}
                        onChange={(e) => {
                          setFilters((f) => ({ ...f, [key]: e.target.value }))
                          setPage(1)
                        }}
                      />
                    </label>
                  ))}
                  <label>
                    Fee currency
                    <select
                      value={filters.currency || ''}
                      onChange={(e) => setFilters((f) => ({ ...f, currency: e.target.value }))}
                    >
                      <option value="">Choose for tuition filter</option>
                      {['INR', 'CAD', 'EUR', 'AED', 'AUD', 'GBP', 'USD'].map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Fee period
                    <select
                      value={filters.feeBasis || ''}
                      onChange={(e) => setFilters((f) => ({ ...f, feeBasis: e.target.value }))}
                    >
                      <option value="">Choose for tuition filter</option>
                      <option value="annual">Annual</option>
                      <option value="programme">Whole programme</option>
                    </select>
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={filters.scholarship === 'true'}
                      onChange={(e) =>
                        setFilters((f) => ({ ...f, scholarship: e.target.checked ? 'true' : '' }))
                      }
                    />
                    Verified scholarship listed
                  </label>
                </div>
                <p>
                  Missing fees and unverified scholarships are excluded by these filters. Related
                  subject terminology is supported in the catalogue search.
                </p>
                <button
                  className="ws-text-button"
                  onClick={() => {
                    setFilters({})
                    setPage(1)
                  }}
                >
                  Clear additional filters
                </button>
              </details>
              {tab === 'saved' && (
                <button
                  className="ws-button"
                  disabled={busy || selected.length < 2 || selected.length > 4}
                  onClick={() =>
                    action(async () =>
                      setComparison((await api.post('/discovery/compare', { ids: selected })).data)
                    )
                  }
                >
                  Compare selected ({selected.length}/4)
                </button>
              )}
              {comparison.length > 0 && tab === 'saved' && (
                <section
                  className="workspace-panel discovery-comparison"
                  aria-label="Programme comparison"
                  tabIndex={0}
                >
                  <table>
                    <caption>
                      Compare original currencies and periods; unavailable amounts are not zero.
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Programme</th>
                        {comparison.map((p) => (
                          <th key={p.id} scope="col">
                            {p.title}
                            <p>{p.university}</p>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ['Destination', (p: Programme) => `${destinations[p.country]} · ${p.city}`],
                        ['Tuition', fee],
                        ['Qualification level', (p: Programme) => p.level],
                        [
                          'Living cost',
                          (p: Programme) =>
                            p.facts.living
                              ? `${p.facts.living.currency} ${p.facts.living.amount} / ${p.facts.living.basis}${p.facts.living.estimated ? ' · estimate' : ''}`
                              : 'Unavailable',
                        ],
                        [
                          'Modelled total',
                          (p: Programme) =>
                            p.assessment?.totalCost?.amount != null
                              ? `${p.assessment.totalCost.currency} ${p.assessment.totalCost.amount} / ${p.assessment.totalCost.basis} · excludes unmodelled costs`
                              : 'Unavailable / incomplete cost coverage',
                        ],
                        [
                          'Intakes / deadlines',
                          (p: Programme) =>
                            p.facts.intakes
                              .map((i) => `${i.month} · ${i.deadline || 'Deadline unavailable'}`)
                              .join('; ') || 'Unavailable',
                        ],
                        [
                          'Verification',
                          (p: Programme) => `${p.facts.verifiedOn} · revision ${p.revision}`,
                        ],
                        [
                          'Duration',
                          (p: Programme) =>
                            p.facts.durationMonths
                              ? `${p.facts.durationMonths} months`
                              : 'Unavailable',
                        ],
                        [
                          'Requirements',
                          (p: Programme) =>
                            p.facts.requirements.map((r) => r.label).join('; ') || 'Unavailable',
                        ],
                        [
                          'English',
                          (p: Programme) =>
                            p.facts.english.map((e) => `${e.test} ${e.overall}`).join('; ') ||
                            'Unavailable',
                        ],
                        [
                          'Match',
                          (p: Programme) =>
                            p.assessment ? categories[p.assessment.category] : 'Unavailable',
                        ],
                        [
                          'Missing information',
                          (p: Programme) =>
                            p.assessment?.checks
                              .filter((c) => c.status !== 'met')
                              .map((c) => c.reason)
                              .join('; ') || 'See official sources',
                        ],
                      ].map(([label, render]) => (
                        <tr key={String(label)}>
                          <th scope="row">{String(label)}</th>
                          {comparison.map((p) => (
                            <td key={p.id}>{(render as (p: Programme) => string)(p)}</td>
                          ))}
                        </tr>
                      ))}
                      <tr>
                        <th scope="row">Official links</th>
                        {comparison.map((p) => (
                          <td key={p.id}>
                            <OfficialLink url={p.facts.programmeUrl}>Programme</OfficialLink>
                            <br />
                            <OfficialLink url={p.facts.applyUrl}>
                              Application instructions
                            </OfficialLink>
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </section>
              )}
              <div className="discovery-grid">
                {visible.map((item) => (
                  <article key={item.id} className="workspace-panel">
                    <p className="ws-eyebrow">
                      {destinations[item.country]} · {item.city}
                    </p>
                    <h2>
                      <Link href={`/universities/${item.id}`}>{item.title}</Link>
                    </h2>
                    <p>{item.university}</p>
                    <dl className="programme-facts">
                      <div>
                        <dt>Tuition fee</dt>
                        <dd>{item.facts.tuition ? fee(item) : 'Not published yet'}</dd>
                      </div>
                      <div>
                        <dt>Duration</dt>
                        <dd>{item.facts.durationMonths ? `${item.facts.durationMonths} months` : 'Not published yet'}</dd>
                      </div>
                      <div>
                        <dt>English test</dt>
                        <dd>{item.facts.english.length ? item.facts.english.map((e) => e.test).join(', ') : 'Not published yet'}</dd>
                      </div>
                      <div>
                        <dt>Intake</dt>
                        <dd>{item.facts.intakes.length ? item.facts.intakes.map((n) => n.month).join(', ') : 'Not published yet'}</dd>
                      </div>
                    </dl>
                    {item.archived && (
                      <p className="discovery-warning">Archived · retained on your shortlist</p>
                    )}
                    {item.versionChanged && <p>Programme details changed since saving.</p>}
                    {item.assessment && (
                      <>
                        <p className="discovery-badge">
                          {categories[item.assessment.category]} ·{' '}
                          {item.assessment.score === null
                            ? 'Score needs more information'
                            : `${item.assessment.score}/100 profile alignment`}
                        </p>
                        <p>
                          Mandatory requirements: {item.assessment.mandatory.replaceAll('_', ' ')} ·
                          data completeness {item.assessment.dataCompleteness}%
                        </p>
                        <p>{item.assessment.budget.reason}</p>
                        {item.assessment.totalCost && <p>{item.assessment.totalCost.reason}</p>}
                        <details>
                          <summary>Why this result?</summary>
                          <ul>
                            {item.assessment.checks.map((c) => (
                              <li key={c.key}>
                                <strong>{c.status}</strong> — {c.reason}
                              </li>
                            ))}
                          </ul>
                          <p>{item.assessment.nextActions.join(' ')}</p>
                        </details>
                      </>
                    )}
                    <p className="ws-muted">Checked on {item.facts.verifiedOn}</p>
                    <details>
                      <summary>Programme details & official sources</summary>
                      <Facts item={item} />
                    </details>
                    {student && (
                      <div className="discovery-actions">
                        <Link
                          className="ws-button secondary"
                          href={`/visa-preparation?programmeId=${item.id}`}
                        >
                          Prepare visa assessment
                        </Link>
                        <button
                          className="ws-button secondary"
                          disabled={busy}
                          onClick={() => toggle(item)}
                        >
                          {saved.some((s) => s.id === item.id) ? 'Remove saved' : 'Save programme'}
                        </button>
                        {tab === 'saved' && (
                          <label>
                            <input
                              type="checkbox"
                              checked={selected.includes(item.id)}
                              disabled={!selected.includes(item.id) && selected.length >= 4}
                              onChange={(e) =>
                                setSelected(
                                  e.target.checked
                                    ? [...selected, item.id]
                                    : selected.filter((id) => id !== item.id)
                                )
                              }
                            />
                            Compare
                          </label>
                        )}
                      </div>
                    )}
                    {tab === 'saved' && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault()
                          const form = new FormData(e.currentTarget)
                          action(async () => {
                            await api.post('/discovery/saved', {
                              programmeId: item.id,
                              notes: String(form.get('notes')),
                              priority: Number(form.get('priority')),
                            })
                            await refreshSaved()
                            setNotice('Private note saved.')
                          })
                        }}
                      >
                        <label>
                          Private notes
                          <textarea
                            name="notes"
                            aria-label="Private notes"
                            rows={3}
                            maxLength={2000}
                            defaultValue={item.saved?.notes}
                          />
                        </label>
                        <label>
                          Priority (0–50)
                          <input
                            name="priority"
                            type="number"
                            min={0}
                            max={50}
                            defaultValue={item.saved?.priority || 0}
                          />
                        </label>
                        <button disabled={busy} className="ws-text-button">
                          Save note
                        </button>
                      </form>
                    )}
                  </article>
                ))}
              </div>
              {loadingCatalogue && !run && (
                <p role="status">Loading verified programme information…</p>
              )}
              {!visible.length && !loadingCatalogue && (
                <section className="workspace-panel">
                  <h2>No programmes in this view</h2>
                  <p>
                    Try broader preferences or ask an administrator to add verified programme
                    sources. We do not fill catalogue gaps with invented data.
                  </p>
                </section>
              )}
              <div className="discovery-actions">
                <button
                  className="ws-button secondary"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </button>
                <span>Page {page}</span>
                <button
                  className="ws-button secondary"
                  disabled={page * 12 >= (run || tab === 'saved' ? items.length : total)}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </button>
              </div>
              <p className="ws-muted">
                Published coverage:{' '}
                {coverage
                  .map(
                    (c) =>
                      `${destinations[c.country]}: ${c.universities} institution(s), ${c.programmes} programme(s)`
                  )
                  .join(' · ') || 'No verified records published yet'}
                .
              </p>
            </>
          )}
          {tab === 'history' && (
            <section className="workspace-panel">
              <h2>Previous recommendation runs</h2>
              <p>Historical evidence is preserved; regenerate for current requirements.</p>
              {history.length ? (
                history.map((h) => (
                  <p key={h.id}>
                    <button
                      className="ws-text-button"
                      onClick={() =>
                        action(async () => {
                          setRun((await api.get('/discovery/recommendations/' + h.id)).data)
                          setTab('discover')
                          setNotice('Historical result loaded. Regenerate for current data.')
                        })
                      }
                    >
                      {new Date(h.created_at).toLocaleString()} · {h.summary.candidateCount}{' '}
                      programmes
                    </button>
                  </p>
                ))
              ) : (
                <p>No recommendation runs yet.</p>
              )}
            </section>
          )}
          {tab === 'manage' && admin && (
            <section className="workspace-panel">
              <h2>Verified catalogue management</h2>
              <label>
                Prioritize catalogue gaps
                <select
                  aria-label="Prioritize catalogue gaps"
                  value={priorityGap}
                  onChange={(e) => {
                    setPriorityGap(e.target.value)
                    setPage(1)
                  }}
                >
                  <option value="">All records</option>
                  <option value="academic">Missing academic detail</option>
                  <option value="english">Missing English thresholds</option>
                  <option value="tuition">Missing international tuition</option>
                  <option value="intake">Missing dated intake</option>
                  <option value="deadline">Missing dated deadline</option>
                  <option value="rules">Incomplete admission rules</option>
                  <option value="stale">Expired verification</option>
                </select>
              </label>
              <MaintenancePanel />
              <button
                className="ws-button secondary"
                disabled={busy}
                onClick={() =>
                  action(async () =>
                    setMetrics((await api.get('/discovery/management/metrics')).data)
                  )
                }
              >
                Refresh coverage & import history
              </button>
              {metrics && (
                <div className="discovery-detail discovery-metrics" aria-live="polite">
                  <h3>Source coverage and outstanding data</h3>
                  <p>
                    {metrics.verification.programmes} programmes ·{' '}
                    {metrics.verification.with_sources} with sources ·{' '}
                    {metrics.verification.complete_requirements} with complete requirements
                  </p>
                  <p>
                    Verification range: {metrics.verification.oldest_verification} to{' '}
                    {metrics.verification.newest_verification}
                  </p>
                  <div
                    className="discovery-metrics-scroll"
                    tabIndex={0}
                    role="region"
                    aria-label="Catalogue coverage table"
                  >
                    <table>
                      <caption>
                        Destination completeness, including drafts and archived records separately
                      </caption>
                      <thead>
                        <tr>
                          {[
                            'Destination',
                            'State',
                            'Institutions',
                            'Programmes',
                            'Incomplete rules',
                            'Missing international fees',
                            'Stale',
                            'Missing English',
                            'Missing intakes',
                            'Missing academic detail',
                            'No dated deadline',
                          ].map((x) => (
                            <th key={x} scope="col">
                              {x}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {metrics.destinations.map((r) => (
                          <tr key={r.country + r.state}>
                            <th scope="row">{destinations[r.country] || r.country}</th>
                            <td>{r.state}</td>
                            <td>{r.institutions}</td>
                            <td>{r.programmes}</td>
                            <td>{r.incomplete_requirements}</td>
                            <td>{r.missing_international_tuition}</td>
                            <td>{r.stale}</td>
                            <td>{r.missing_english}</td>
                            <td>{r.missing_intakes}</td>
                            <td>{r.missing_academic_information}</td>
                            <td>{r.missing_deadlines}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <details>
                    <summary>Programme categories and levels</summary>
                    <ul>
                      {metrics.categories.map((r) => (
                        <li key={r.subject + r.level + r.state}>
                          {r.subject} · {r.level} · {r.state}: {r.programmes}
                        </li>
                      ))}
                    </ul>
                  </details>
                  <details>
                    <summary>Recent successful import batches</summary>
                    {metrics.imports.length ? (
                      <ul>
                        {metrics.imports.map((r) => (
                          <li key={r.id}>
                            {new Date(r.created_at).toLocaleString()} · {r.format} ·{' '}
                            {r.record_count} records · {r.id}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>No import batches recorded.</p>
                    )}
                  </details>
                  <p>{metrics.note}</p>
                </div>
              )}
              <div className="discovery-actions">
                <button
                  className="ws-button secondary"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous catalogue page
                </button>
                <span>
                  Page {page} · {total} records
                </span>
                <button
                  className="ws-button secondary"
                  disabled={page * 12 >= total}
                  onClick={() => setPage(page + 1)}
                >
                  Next catalogue page
                </button>
              </div>
              <details>
                <summary>Recommendation scoring configuration</summary>
                <p>
                  Integer percentages must total 100. Changes affect new runs; historical runs
                  remain unchanged.
                </p>
                <label>
                  Scoring weights JSON
                  <textarea
                    rows={4}
                    aria-label="Scoring weights JSON"
                    value={weightsText}
                    onChange={(e) => setWeightsText(e.target.value)}
                  />
                </label>
                <button
                  disabled={busy}
                  className="ws-button secondary"
                  onClick={() =>
                    action(async () =>
                      setWeightsText(
                        JSON.stringify(
                          (await api.get('/discovery/management/configuration')).data.weights,
                          null,
                          2
                        )
                      )
                    )
                  }
                >
                  Load active weights
                </button>
                <button
                  disabled={busy}
                  className="ws-button"
                  onClick={() =>
                    action(async () => {
                      await api.put('/discovery/management/weights', {
                        weights: JSON.parse(weightsText),
                      })
                      setNotice('Scoring configuration saved for future runs.')
                    })
                  }
                >
                  Save weights
                </button>
              </details>
              <p>
                Import structured JSON or lossless CSV (one record_json column). Imports become
                drafts; publication requires checking every official source. Existing revisions must
                be supplied to update safely. No URLs are fetched by this interface.
              </p>
              <label>
                Import format
                <select
                  value={importFormat}
                  onChange={(e) => {
                    setImportFormat(e.target.value as 'json' | 'csv')
                    setPreview(null)
                  }}
                >
                  <option value="json">JSON records</option>
                  <option value="csv">CSV — record_json column</option>
                </select>
              </label>
              <label>
                Catalogue JSON
                <textarea
                  rows={16}
                  aria-label="Catalogue JSON"
                  value={importText}
                  onChange={(e) => {
                    setImportText(e.target.value)
                    setPreview(null)
                  }}
                />
              </label>
              <div className="discovery-actions">
                <button
                  disabled={busy}
                  className="ws-button secondary"
                  onClick={() =>
                    action(async () =>
                      setPreview(
                        (
                          await api.post(
                            importFormat === 'csv'
                              ? '/discovery/management/csv'
                              : '/discovery/management/preview',
                            importFormat === 'csv'
                              ? { csv: importText, previewOnly: true }
                              : { records: JSON.parse(importText) }
                          )
                        ).data
                      )
                    )
                  }
                >
                  Validate & preview
                </button>
                <button
                  disabled={busy || !preview?.length || preview.some((p) => !p.valid)}
                  className="ws-button"
                  onClick={() =>
                    action(async () => {
                      const r = await api.post(
                        importFormat === 'csv'
                          ? '/discovery/management/csv'
                          : '/discovery/management/import',
                        importFormat === 'csv'
                          ? { csv: importText, previewOnly: false }
                          : { records: JSON.parse(importText) }
                      )
                      setNotice(`${r.data.ids.length} drafts imported. Review before publishing.`)
                      setCatalogue((await api.get('/discovery/management')).data.items)
                    })
                  }
                >
                  Import as drafts
                </button>
                <button
                  className="ws-button secondary"
                  onClick={() =>
                    action(async () =>
                      setCatalogue((await api.get('/discovery/management')).data.items)
                    )
                  }
                >
                  Load draft / archived records
                </button>
              </div>
              {preview && (
                <ul>
                  {preview.map((p) => (
                    <li key={p.index}>
                      Row {p.index + 1}:{' '}
                      {p.valid
                        ? p.duplicate
                          ? 'Update existing revision'
                          : 'Valid new draft'
                        : p.error}
                    </li>
                  ))}
                </ul>
              )}
              {catalogue.map((p) => (
                <details key={p.id}>
                  <summary>
                    {p.title} · {p.state} · revision {p.revision}
                  </summary>
                  <Facts item={p} />
                  <button
                    className="ws-button secondary"
                    disabled={busy}
                    onClick={() =>
                      action(async () => {
                        const r = await api.get(`/discovery/management/${p.id}/edit`)
                        setImportText(JSON.stringify([r.data], null, 2))
                        setImportFormat('json')
                        setPreview(null)
                        setNotice(
                          'Current revision loaded in the catalogue JSON editor. Changes import as a new draft.'
                        )
                      })
                    }
                  >
                    Edit current revision
                  </button>
                  <p>
                    To edit: copy the JSON schema, supply this record’s slug and current revision,
                    change supported fields, preview and re-import.
                  </p>
                  <button
                    className="ws-button secondary"
                    onClick={() =>
                      action(async () => {
                        const rows = (await api.get(`/discovery/management/${p.id}/revisions`)).data
                        setNotice(
                          `${rows.length} catalogue revisions available; current revision ${p.revision}.`
                        )
                      })
                    }
                  >
                    Check revision history
                  </button>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      const data = new FormData(e.currentTarget)
                      action(async () => {
                        await api.post(`/discovery/management/${p.id}/state`, {
                          revision: p.revision,
                          state: 'published',
                          sourcesVerified: data.get('verified') === 'on',
                        })
                        setCatalogue((await api.get('/discovery/management')).data.items)
                        setNotice('Verified programme published.')
                      })
                    }}
                  >
                    <label>
                      <input type="checkbox" name="verified" required />I reviewed the official
                      sources and dated requirements.
                    </label>
                    <button className="ws-button" disabled={busy}>
                      Publish verified revision
                    </button>
                    <button
                      type="button"
                      className="ws-button secondary"
                      disabled={busy}
                      onClick={() =>
                        action(async () => {
                          await api.post(`/discovery/management/${p.id}/state`, {
                            revision: p.revision,
                            state: 'archived',
                            sourcesVerified: false,
                          })
                          setCatalogue((await api.get('/discovery/management')).data.items)
                        })
                      }
                    >
                      Archive
                    </button>
                  </form>
                </details>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  )
}
