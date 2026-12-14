'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/axios';
import { apiErrorMessage } from '@/lib/api-error';
import { useAuthStore } from '@/store/auth.store';
import { RuleEvidence } from '@/components/eligibility/RuleEvidence';
import { eligibilityCountries, outcomeLabels } from '@/lib/eligibility';
import type {
  EligibilityCountry,
  RulePage,
  Assessment,
} from '@/lib/eligibility';

export default function EligibilityPage() {
  const user = useAuthStore((s) => s.user);
  const [country, setCountry] = useState<EligibilityCountry>('CA'),
    [page, setPage] = useState(1),
    [catalog, setCatalog] = useState<RulePage | null>(null),
    [ruleId, setRuleId] = useState('');
  const [result, setResult] = useState<Assessment | null>(null),
    [history, setHistory] = useState<Assessment[]>([]),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const requestSequence = useRef(0);
  const load = useCallback(async () => {
    const sequence = ++requestSequence.current;
    try {
      const r = await api.get<RulePage>('/eligibility/rules', {
        params: { country, page },
      });
      if (sequence === requestSequence.current) {
        setCatalog(r.data);
        setError('');
      }
    } catch (e) {
      if (sequence === requestSequence.current)
        setError(apiErrorMessage(e, 'Could not load rules.'));
    } finally {
      if (sequence === requestSequence.current) setLoading(false);
    }
  }, [country, page]);
  const loadHistory = useCallback(
    () =>
      api
        .get<Assessment[]>('/eligibility/assessments')
        .then((r) => setHistory(r.data))
        .catch((e) =>
          setError(apiErrorMessage(e, 'Could not load assessment history.')),
        ),
    [],
  );
  useEffect(() => {
    const sequence = requestSequence;
    void Promise.resolve().then(load);
    return () => {
      sequence.current++;
    };
  }, [load]);
  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);
  const selected = catalog?.items.find((rule) => rule.id === ruleId);
  async function assess() {
    setBusy(true);
    setError('');
    try {
      const response = await api.post<Assessment>('/eligibility/assessments', {
        country,
        ...(ruleId ? { ruleSetId: ruleId } : {}),
      });
      setResult(response.data);
      await loadHistory();
    } catch (e) {
      setError(
        apiErrorMessage(
          e,
          'Assessment could not be completed. Refresh the rules and retry.',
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
          <p className="ws-eyebrow">PRELIMINARY ASSESSMENT</p>
          <h1>Programme requirements check</h1>
          <p>
            Compare your saved profile with a specific verified programme rule.
            This is not a visa prediction or an admission decision.
          </p>
        </div>
        <Link className="ws-button secondary" href="/profile">
          Update profile
        </Link>
      </header>
      {['admin', 'consultant'].includes(user?.role || '') && (
        <Link className="ws-button secondary" href="/eligibility/rules">
          Manage programme rules
        </Link>
      )}
      {error && (
        <div className="workspace-panel" role="alert">
          <p>{error}</p>
          <button
            disabled={busy}
            className="ws-button secondary"
            onClick={() => {
              void load();
              void loadHistory();
            }}
          >
            Retry
          </button>
        </div>
      )}
      <form
        className="workspace-panel eligibility-form"
        onSubmit={(e) => {
          e.preventDefault();
          void assess();
        }}
      >
        <h2>Select your assessment scope</h2>
        <label>
          Country
          <select
            disabled={busy}
            value={country}
            onChange={(e) => {
              setCountry(e.target.value as EligibilityCountry);
              setPage(1);
              setCatalog(null);
              setRuleId('');
              setResult(null);
              setLoading(true);
            }}
          >
            {Object.entries(eligibilityCountries).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {loading ? (
          <p role="status">Loading published programme rules…</p>
        ) : catalog?.items.length ? (
          <>
            <label>
              Institution, programme and intake
              <select
                disabled={busy}
                required
                value={ruleId}
                onChange={(e) => {
                  setRuleId(e.target.value);
                  setResult(null);
                }}
              >
                <option value="">Choose a verified programme</option>
                {catalog.items.map((rule) => (
                  <option key={rule.id} value={rule.id}>
                    {rule.institution} / {rule.programme} / {rule.intakeDate} /
                    v{rule.version}
                  </option>
                ))}
              </select>
            </label>
            <p>
              This explicit programme selection is the scope of the check. It
              can differ from the study preferences saved in your profile.
            </p>
          </>
        ) : catalog ? (
          <div className="ws-empty">
            <h3>
              Verified rules/data pending for {eligibilityCountries[country]}
            </h3>
            <p>
              No current published programme rules are available on this page.
              This does not mean you are ineligible. A consultant must enter
              sourced requirements and an administrator must approve them.
            </p>
            <Link
              className="ws-button secondary"
              href={
                ['admin', 'consultant'].includes(user?.role || '')
                  ? '/eligibility/rules'
                  : '/financial'
              }
            >
              {['admin', 'consultant'].includes(user?.role || '')
                ? 'Manage verified requirements'
                : 'Review country funding requirements'}
            </Link>
          </div>
        ) : (
          <p>Rules unavailable. Retry before assessing.</p>
        )}
        {catalog && (
          <div className="button-row">
            <button
              type="button"
              className="ws-button secondary"
              disabled={busy || loading || page === 1}
              onClick={() => {
                setPage((p) => p - 1);
                setRuleId('');
                setResult(null);
                setLoading(true);
              }}
            >
              Previous programmes
            </button>
            <span>
              Page {page} · {catalog.total} rules
            </span>
            <button
              type="button"
              className="ws-button secondary"
              disabled={
                busy || loading || page * catalog.pageSize >= catalog.total
              }
              onClick={() => {
                setPage((p) => p + 1);
                setRuleId('');
                setResult(null);
                setLoading(true);
              }}
            >
              Next programmes
            </button>
          </div>
        )}
        {selected && <RuleEvidence rule={selected} />}
        <button className="ws-button" disabled={busy || loading || !catalog}>
          {busy ? 'Assessing…' : 'Run preliminary check'}
        </button>
        <p>
          Academic scores are compared on the same grading scale. The budget
          check is an annual INR planning estimate, not verified available
          funds. Language validity is measured at assessment time;
          intake-specific conditions may need manual confirmation.
        </p>
      </form>
      {result && (
        <section className="workspace-panel" aria-live="polite">
          <p className="ws-eyebrow">SAVED ASSESSMENT SNAPSHOT</p>
          <h2>{outcomeLabels[result.result.outcome]}</h2>
          <p>
            {eligibilityCountries[result.country]} ·{' '}
            {new Date(result.createdAt).toLocaleString()}
          </p>
          {result.result.reason && <p>{result.result.reason}</p>}
          <p>{result.result.disclaimer}</p>
          <p>
            Changes to your profile or published rules do not alter this saved
            result. Run a new check after making changes.
          </p>
          {result.ruleSnapshot && <RuleEvidence rule={result.ruleSnapshot} />}
          <ul className="eligibility-checks">
            {result.result.checks.map((check) => (
              <li key={check.key}>
                <strong>
                  {check.status === 'met'
                    ? 'Met'
                    : check.status === 'gap'
                      ? 'Gap'
                      : check.status === 'manual'
                        ? 'Manual confirmation'
                        : 'Information needed'}
                </strong>
                <p>{check.reason}</p>
                <p>Next: {check.nextAction}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="workspace-panel">
        <h2>Recent assessment history</h2>
        <p>
          Latest 20 saved checks. Each is a historical snapshot, not a live
          eligibility status.
        </p>
        {history.length ? (
          <ul className="record-list">
            {history.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{outcomeLabels[item.result.outcome]}</strong>
                  <p>
                    {eligibilityCountries[item.country]} ·{' '}
                    {new Date(item.createdAt).toLocaleString()}
                    {item.ruleSnapshot
                      ? ` · ${item.ruleSnapshot.programme} v${item.ruleSnapshot.version}`
                      : ''}
                  </p>
                </div>
                <button
                  className="ws-button secondary"
                  onClick={() => setResult(item)}
                >
                  View snapshot
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>No assessments saved yet.</p>
        )}
      </section>
    </div>
  );
}
