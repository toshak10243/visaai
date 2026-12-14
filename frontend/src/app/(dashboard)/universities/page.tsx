'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/axios';
import { apiErrorMessage } from '@/lib/api-error';
import { useAuthStore } from '@/store/auth.store';
import { RuleEvidence } from '@/components/eligibility/RuleEvidence';
import { eligibilityCountries, outcomeLabels } from '@/lib/eligibility';
import type {
  EligibilityCountry,
  EligibilityRule,
  Assessment,
} from '@/lib/eligibility';
type ProgrammeResult = {
  programme: EligibilityRule;
  assessment: Assessment['result'];
};
type Catalogue = {
  items: (ProgrammeResult & { shortlistId: string | null })[];
  total: number;
  page: number;
  pageSize: number;
};
type Saved = ProgrammeResult & {
  id: string;
  savedAt: string;
  savedVersion: number;
  availability: 'current' | 'unavailable';
  versionChanged: boolean;
};
const money = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value);
function ProgrammeDetails({ item }: { item: ProgrammeResult }) {
  return (
    <details>
      <summary>Requirements, sources and assessment reasons</summary>
      <p>{item.assessment.disclaimer}</p>
      {item.assessment.reason && <p>{item.assessment.reason}</p>}
      <p>
        Calculated {new Date(item.assessment.assessedAt).toLocaleString()} from
        your current saved profile. This view is not a saved assessment
        snapshot.
      </p>
      <ul>
        {item.assessment.checks.map((c) => (
          <li key={c.key}>
            <strong>{c.status}</strong>: {c.reason}
            <p>Next: {c.nextAction}</p>
          </li>
        ))}
      </ul>
      <RuleEvidence rule={item.programme} />
    </details>
  );
}
export default function UniversitiesPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user),
    staff = ['admin', 'consultant'].includes(user?.role || '');
  const [country, setCountry] = useState<EligibilityCountry>('CA'),
    [query, setQuery] = useState(''),
    [search, setSearch] = useState(''),
    [page, setPage] = useState(1);
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null),
    [saved, setSaved] = useState<Saved[]>([]),
    [selected, setSelected] = useState<string[]>([]),
    [comparison, setComparison] = useState<Saved[] | null>(null);
  const [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [loading, setLoading] = useState(true),
    [savedLoading, setSavedLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const request = useRef(0),
    savedRequest = useRef(0);
  const loadCatalogue = useCallback(async () => {
    const seq = ++request.current;
    try {
      const r = await api.get<Catalogue>('/shortlisting/catalogue', {
        params: { country, search, page },
      });
      if (seq === request.current) setCatalogue(r.data);
    } catch (e) {
      if (seq === request.current) {
        setCatalogue(null);
        setError(apiErrorMessage(e, 'Could not load verified programmes.'));
      }
    } finally {
      if (seq === request.current) setLoading(false);
    }
  }, [country, search, page]);
  const loadSaved = useCallback(async () => {
    const seq = ++savedRequest.current;
    try {
      const r = await api.get<Saved[]>('/shortlisting/saved');
      if (seq === savedRequest.current) {
        setSaved(r.data);
        setSelected((old) =>
          old.filter((id) => r.data.some((item) => item.id === id)),
        );
      }
    } catch (e) {
      if (seq === savedRequest.current)
        setError(apiErrorMessage(e, 'Could not load your shortlist.'));
    } finally {
      if (seq === savedRequest.current) setSavedLoading(false);
    }
  }, []);
  useEffect(() => {
    const sequence = request;
    void Promise.resolve().then(loadCatalogue);
    return () => {
      sequence.current++;
    };
  }, [loadCatalogue]);
  useEffect(() => {
    const sequence = savedRequest;
    void Promise.resolve().then(loadSaved);
    return () => {
      sequence.current++;
    };
  }, [loadSaved]);
  async function mutate(action: 'save' | 'remove', id: string) {
    setBusy(true);
    setError('');
    setNotice('');
    setComparison(null);
    try {
      if (action === 'save')
        await api.post('/shortlisting/saved', { ruleSetId: id });
      else await api.delete('/shortlisting/saved/' + id);
      setNotice(
        action === 'save'
          ? 'Programme saved to your shortlist.'
          : 'Programme removed from your shortlist.',
      );
      await Promise.all([loadCatalogue(), loadSaved()]);
    } catch (e) {
      setError(
        apiErrorMessage(
          e,
          'Could not update your shortlist. Refresh and retry.',
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  async function createApplication(shortlistId: string) {
    setBusy(true);
    setError('');
    try {
      await api.post('/programme-applications', { shortlistId });
      router.push('/applications');
    } catch (e) {
      setError(
        apiErrorMessage(
          e,
          'Could not create the tracking record. Refresh programme data and retry.',
        ),
      );
      setBusy(false);
    }
  }
  async function compare() {
    setBusy(true);
    setError('');
    setComparison(null);
    try {
      const r = await api.post<Saved[]>('/shortlisting/compare', {
        ids: selected,
      });
      setComparison(r.data);
    } catch (e) {
      setError(
        apiErrorMessage(
          e,
          'Could not compare these programmes. Refresh your shortlist.',
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  function refresh() {
    setError('');
    setLoading(true);
    setSavedLoading(true);
    setComparison(null);
    void Promise.all([loadCatalogue(), loadSaved()]);
  }
  return (
    <div className="workspace-page eligibility-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">UNIVERSITY SHORTLISTING</p>
          <h1>Explore verified programmes</h1>
          <p>
            Canada, Australia and Germany. Compare sourced programme
            requirements with your saved profile. There is no ranking or
            admission probability.
          </p>
        </div>
        <Link className="ws-button secondary" href="/profile">
          Update profile
        </Link>
      </header>
      <div className="button-row">
        <Link className="ws-button secondary" href="/eligibility">
          Save a detailed eligibility assessment
        </Link>
        {staff && (
          <Link className="ws-button secondary" href="/eligibility/rules">
            Manage verified programme versions
          </Link>
        )}
        <button
          className="ws-button secondary"
          disabled={busy || loading || savedLoading}
          onClick={refresh}
        >
          Refresh current data
        </button>
      </div>
      {error && (
        <div className="workspace-panel" role="alert">
          <p>{error}</p>
          <button
            className="ws-button secondary"
            disabled={busy}
            onClick={refresh}
          >
            Retry
          </button>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      <form
        className="workspace-panel eligibility-form"
        onSubmit={(e) => {
          e.preventDefault();
          setCatalogue(null);
          setLoading(true);
          setPage(1);
          if (search === query.trim() && page === 1) void loadCatalogue();
          else setSearch(query.trim());
        }}
      >
        <div className="ws-form-grid">
          <label>
            Country
            <select
              disabled={busy}
              value={country}
              onChange={(e) => {
                setCountry(e.target.value as EligibilityCountry);
                setPage(1);
                setCatalogue(null);
                setLoading(true);
              }}
            >
              {Object.entries(eligibilityCountries).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Institution or programme
            <input
              maxLength={100}
              disabled={busy}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search published programmes"
            />
          </label>
        </div>
        <button className="ws-button" disabled={busy || loading}>
          Search programmes
        </button>
      </form>
      <section aria-label="Verified programme catalogue">
        {loading ? (
          <p role="status">Loading verified programmes...</p>
        ) : catalogue?.items.length ? (
          catalogue.items.map((item) => (
            <article
              className="workspace-panel programme-card"
              key={item.programme.id}
            >
              <h2>{item.programme.programme}</h2>
              <p>
                {item.programme.institution} /{' '}
                {eligibilityCountries[item.programme.country]} / Intake{' '}
                {item.programme.intakeDate}
              </p>
              <p>
                Annual planning cost: {money(item.assessment.annualCostInr!)} /
                Rule v{item.programme.version}
              </p>
              <strong>{outcomeLabels[item.assessment.outcome]}</strong>
              <ProgrammeDetails item={item} />
              <button
                className="ws-button secondary"
                disabled={busy || savedLoading || !!item.shortlistId}
                onClick={() => void mutate('save', item.programme.id)}
              >
                {item.shortlistId ? 'Already shortlisted' : 'Save programme'}
              </button>
            </article>
          ))
        ) : catalogue ? (
          <div className="workspace-panel ws-empty">
            <h2>
              {search
                ? 'No matching verified programmes'
                : 'Verified programme data pending'}
            </h2>
            <p>
              {search
                ? 'Try another search or country.'
                : 'The catalogue will appear after sourced programme requirements are entered and approved. An empty catalogue does not mean you are ineligible.'}
            </p>
            {search ? (
              <button
                type="button"
                className="ws-button secondary"
                disabled={busy}
                onClick={() => {
                  setQuery('');
                  setSearch('');
                  setPage(1);
                  setLoading(true);
                }}
              >
                Clear search
              </button>
            ) : (
              <Link
                className="ws-button secondary"
                href={staff ? '/eligibility/rules' : '/profile'}
              >
                {staff
                  ? 'Add verified programme requirements'
                  : 'Review study preferences'}
              </Link>
            )}
          </div>
        ) : (
          <p>Catalogue unavailable. Retry loading.</p>
        )}
        {catalogue && (
          <div className="button-row">
            <button
              className="ws-button secondary"
              disabled={busy || loading || page === 1}
              onClick={() => {
                setPage((p) => p - 1);
                setCatalogue(null);
                setLoading(true);
              }}
            >
              Previous
            </button>
            <span>
              Page {page} / {catalogue.total} matching programmes
            </span>
            <button
              className="ws-button secondary"
              disabled={
                busy || loading || page * catalogue.pageSize >= catalogue.total
              }
              onClick={() => {
                setPage((p) => p + 1);
                setCatalogue(null);
                setLoading(true);
              }}
            >
              Next
            </button>
          </div>
        )}
      </section>
      <section className="workspace-panel">
        <h2>Your shortlist</h2>
        <p>
          Save up to 50 programmes across countries. Select 2 or 3 to compare.
          Current published versions are used automatically; saved versions
          remain identified below. Refresh after changing your profile.
        </p>
        {savedLoading ? (
          <p role="status">Loading shortlist...</p>
        ) : saved.length ? (
          <ul className="record-list">
            {saved.map((item) => (
              <li key={item.id}>
                <div>
                  <label>
                    <input
                      type="checkbox"
                      checked={selected.includes(item.id)}
                      disabled={
                        busy ||
                        (!selected.includes(item.id) && selected.length >= 3)
                      }
                      onChange={(e) => {
                        setSelected((old) =>
                          e.target.checked
                            ? [...old, item.id]
                            : old.filter((id) => id !== item.id),
                        );
                        setComparison(null);
                      }}
                    />{' '}
                    Compare {item.programme.programme}
                  </label>
                  <p>
                    {item.programme.institution} /{' '}
                    {eligibilityCountries[item.programme.country]} /{' '}
                    {item.programme.intakeDate}
                  </p>
                  <p>
                    Saved v{item.savedVersion} / Displayed v
                    {item.programme.version}
                    {item.versionChanged
                      ? ' - updated requirements since you saved'
                      : ''}
                  </p>
                  {item.availability === 'unavailable' && (
                    <p role="status">
                      Unavailable: showing the historical saved programme.
                      Current requirements need consultant verification.
                    </p>
                  )}
                  <strong>{outcomeLabels[item.assessment.outcome]}</strong>
                  <ProgrammeDetails item={item} />
                </div>
                <button
                  className="ws-button secondary"
                  disabled={busy || item.availability !== 'current'}
                  onClick={() => void createApplication(item.id)}
                >
                  Create application record
                </button>
                <button
                  className="ws-button secondary"
                  disabled={busy}
                  onClick={() => void mutate('remove', item.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>No saved programmes yet.</p>
        )}
        <button
          className="ws-button"
          disabled={busy || savedLoading || selected.length < 2}
          onClick={() => void compare()}
        >
          Compare selected ({selected.length}/3)
        </button>
      </section>
      {comparison && (
        <section className="workspace-panel" aria-live="polite">
          <h2>Programme comparison</h2>
          <p>
            Point-in-time comparison of the current saved profile and published
            rules. Costs are annual INR planning estimates, not proof of funds
            or whole-course totals. Unavailable programmes show historical
            details only.
          </p>
          <div
            className="programme-comparison"
            role="region"
            aria-label="Programme comparison table"
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  <th scope="col">Criterion</th>
                  {comparison.map((item) => (
                    <th scope="col" key={item.id}>
                      {item.programme.programme}
                      <p>{item.programme.institution}</p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    'Country',
                    'Intake',
                    'Version',
                    'Availability',
                    'Tuition / year',
                    'Living / year',
                    'Other / year',
                    'Total / year',
                    'Academic minimum',
                    'Accepted English tests',
                    'Preliminary result',
                  ] as const
                ).map((label, index) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {comparison.map((item) => {
                      const p = item.programme,
                        c = p.criteria;
                      const values = [
                        eligibilityCountries[p.country],
                        p.intakeDate,
                        'v' + p.version,
                        item.availability,
                        money(c.annualTuitionInr),
                        money(c.annualLivingInr),
                        money(c.otherAnnualCostsInr),
                        money(
                          c.annualTuitionInr +
                            c.annualLivingInr +
                            c.otherAnnualCostsInr,
                        ),
                        `${c.minimumAcademicScore} (${c.gradingScale})`,
                        c.englishTests
                          .map((t) => `${t.type}: ${t.minimumScore}`)
                          .join('; '),
                        outcomeLabels[item.assessment.outcome],
                      ];
                      return <td key={item.id}>{values[index]}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {comparison.map((item) => (
            <div key={item.id}>
              <h3>
                {item.programme.programme} / {item.programme.institution}
              </h3>
              <ProgrammeDetails item={item} />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
