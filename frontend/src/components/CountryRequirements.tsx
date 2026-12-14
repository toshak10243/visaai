'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/axios';
import { apiErrorMessage } from '@/lib/api-error';
type Rule = {
  country: string;
  currency: string;
  version: string;
  checkedOn: string;
  reviewAfter: string;
  freshness: string;
  guidance: string[];
  sources: { title: string; url: string }[];
};
type Result = {
  id: string;
  createdAt: string;
  result: {
    status: string;
    currency: string;
    livingMinor: number | null;
    requiredMinor: number | null;
    confirmedMinor: number;
    unconfirmedMinor: number;
    shortfallMinor: number | null;
    blockedAccountShortfallMinor: number | null;
    reasons: string[];
    nextAction: string;
    ruleSnapshot: Rule;
  };
};
const moneyInput = (text: string) => {
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(text))
    throw new Error(
      'Enter all amounts with up to two decimal places, including zero where applicable.',
    );
  const [whole, part = ''] = text.split('.');
  return Number(whole) * 100 + Number(part.padEnd(2, '0'));
};
export default function CountryRequirements() {
  const [rules, setRules] = useState<Rule[]>([]),
    [history, setHistory] = useState<Result[]>([]),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [country, setCountry] = useState('CA'),
    [date, setDate] = useState(''),
    [family, setFamily] = useState('1'),
    [days, setDays] = useState('365'),
    [months, setMonths] = useState('9'),
    [route, setRoute] = useState('available_funds'),
    [quebec, setQuebec] = useState(''),
    [offshore, setOffshore] = useState('');
  const [tuition, setTuition] = useState(''),
    [travel, setTravel] = useState(''),
    [other, setOther] = useState(''),
    [savings, setSavings] = useState(''),
    [blocked, setBlocked] = useState(''),
    [confirmed, setConfirmed] = useState(false),
    [complete, setComplete] = useState(false),
    [reconciled, setReconciled] = useState(false);
  const rule = rules.find((r) => r.country === country);
  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<Rule[]>('/country-requirements'),
      api.get<Result[]>('/country-requirements/assessments'),
    ])
      .then(([r, h]) => {
        if (active) {
          setRules(r.data);
          setHistory(h.data);
        }
      })
      .catch((e) => {
        if (active)
          setError(apiErrorMessage(e, 'Could not load country rules.'));
      });
    return () => {
      active = false;
    };
  }, []);
  async function save() {
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post<Result>(
        '/country-requirements/assessments',
        {
          country,
          currency: rule?.currency,
          applicationDate: date,
          familySize: Number(family),
          stayDays: Number(days),
          route,
          ...(country === 'CA' && quebec !== ''
            ? { quebec: quebec === 'yes' }
            : {}),
          ...(country === 'AU' && offshore !== ''
            ? { applyingOffshore: offshore === 'yes' }
            : {}),
          ...(country === 'DE' && route === 'seeking_place'
            ? { seekingMonths: Number(months) }
            : {}),
          unpaidTuitionMinor: moneyInput(tuition),
          travelMinor: moneyInput(travel),
          otherCostsMinor: moneyInput(other),
          costsComplete: complete,
          balancesExcludeTransfers: reconciled,
          funds: [
            {
              reference: 'remaining-funds',
              label: 'Remaining available funds',
              kind: 'savings',
              amountMinor: moneyInput(savings),
              confirmed,
            },
            ...(country === 'DE'
              ? [
                  {
                    reference: 'blocked-account',
                    label: 'Blocked account',
                    kind: 'blocked_account',
                    amountMinor: moneyInput(blocked),
                    confirmed,
                  },
                ]
              : []),
          ],
        },
      );
      setHistory((h) => [data, ...h].slice(0, 20));
    } catch (e) {
      setError(
        e instanceof Error && !('response' in e)
          ? e.message
          : apiErrorMessage(e, 'Could not save country comparison.'),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="workspace-panel" id="country-funding">
      <h2>Official country financial requirements</h2>
      <p>
        Check the supported visa funding route separately from your personal
        budget. Funding evidence, admission and visa decisions still require
        review.
      </p>
      {error && <p role="alert">{error}</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <fieldset disabled={busy || !rule} className="space-y-4">
          <legend>Country and application context</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label>
              Country
              <select
                className="block border rounded p-2 w-full"
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  setRoute(
                    e.target.value === 'DE'
                      ? 'blocked_account'
                      : 'available_funds',
                  );
                  setTuition('');
                  setTravel('');
                  setOther('');
                  setSavings('');
                  setBlocked('');
                  setComplete(false);
                  setConfirmed(false);
                  setReconciled(false);
                  setQuebec('');
                  setOffshore('');
                }}
              >
                {[
                  ['CA', 'Canada'],
                  ['AU', 'Australia'],
                  ['DE', 'Germany'],
                ].map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Intended application date
              <input
                required
                type="date"
                className="block border rounded p-2 w-full"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <label>
              Family members including yourself
              <input
                required
                type="number"
                min="1"
                max="20"
                className="block border rounded p-2 w-full"
                value={family}
                onChange={(e) => setFamily(e.target.value)}
              />
            </label>
            <label>
              Intended stay (days)
              <input
                required
                type="number"
                min="1"
                max="3650"
                className="block border rounded p-2 w-full"
                value={days}
                onChange={(e) => setDays(e.target.value)}
              />
            </label>
            <label>
              Funding route
              <select
                className="block border rounded p-2 w-full"
                value={route}
                onChange={(e) => setRoute(e.target.value)}
              >
                {country === 'DE' ? (
                  <>
                    <option value="blocked_account">
                      Admitted study: blocked account
                    </option>
                    <option value="seeking_place">
                      Seeking university admission: blocked account
                    </option>
                  </>
                ) : (
                  <option value="available_funds">Available funds</option>
                )}
                <option value="alternative">
                  Alternative / consultant review
                </option>
              </select>
            </label>
            {country === 'CA' && (
              <label>
                Studying in Quebec?
                <select
                  className="block border rounded p-2 w-full"
                  value={quebec}
                  onChange={(e) => setQuebec(e.target.value)}
                >
                  <option value="">Not confirmed</option>
                  <option value="no">No</option>
                  <option value="yes">Yes</option>
                </select>
              </label>
            )}
            {country === 'AU' && (
              <label>
                Applying from outside Australia?
                <select
                  className="block border rounded p-2 w-full"
                  value={offshore}
                  onChange={(e) => setOffshore(e.target.value)}
                >
                  <option value="">Not confirmed</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </label>
            )}
            {country === 'DE' && route === 'seeking_place' && (
              <label>
                Months of admission-seeking funding
                <input
                  required
                  type="number"
                  min="1"
                  max="9"
                  className="block border rounded p-2 w-full"
                  value={months}
                  onChange={(e) => setMonths(e.target.value)}
                />
              </label>
            )}
          </div>
          {rule && (
            <div className="border rounded p-3">
              <p>
                {rule.version} · Checked {rule.checkedOn} · Review due after{' '}
                {rule.reviewAfter} · {rule.freshness.replaceAll('_', ' ')}
              </p>
              <ul className="list-disc pl-5">
                {rule.guidance.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
              <ul>
                {rule.sources.map((s) => (
                  <li key={s.url}>
                    <a
                      className="underline"
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p>
            Enter {rule?.currency} amounts only. Tuition means unpaid fees for
            the first 12 months, or the entire shorter course. Remaining funds
            must exclude any money already transferred to a separately counted
            blocked account. Pending loans, future wages and property valuations
            must not be included as available funds.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              ['Unpaid tuition', tuition, setTuition],
              [
                'Travel for applicant and accompanying family',
                travel,
                setTravel,
              ],
              ['Insurance, semester fees and other costs', other, setOther],
              ['Remaining available funds', savings, setSavings],
              ...(country === 'DE'
                ? [['Blocked account balance', blocked, setBlocked]]
                : []),
            ].map(([label, value, setter]) => (
              <label key={String(label)}>
                {String(label)} ({rule?.currency})
                <input
                  required
                  inputMode="decimal"
                  className="block border rounded p-2 w-full"
                  value={String(value)}
                  onChange={(e) => {
                    (setter as (v: string) => void)(e.target.value);
                    setComplete(false);
                    setConfirmed(false);
                    setReconciled(false);
                  }}
                />
              </label>
            ))}
          </div>
          <label className="block">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />{' '}
            I have confirmation of the funds entered; consultant verification is
            pending.
          </label>
          <label className="block">
            <input
              type="checkbox"
              checked={complete}
              onChange={(e) => setComplete(e.target.checked)}
            />{' '}
            Costs cover the applicable first year or shorter period, and I have
            a financing plan for any remaining study period.
          </label>
          <label className="block">
            <input
              type="checkbox"
              checked={reconciled}
              onChange={(e) => setReconciled(e.target.checked)}
            />{' '}
            Funds are accessible for this purpose and no transferred funds are
            counted twice.
          </label>
          <button type="submit" className="ws-button">
            {busy ? 'Saving...' : 'Compare and save country snapshot'}
          </button>
        </fieldset>
      </form>
      <h3 className="mt-6">Saved country comparisons</h3>
      <p>
        Historical snapshots retain their original rules. Recalculate after a
        source update or input change.
      </p>
      {history.map((s) => {
        const r = s.result;
        const money = (v: number | null) =>
          v === null
            ? 'Not calculated'
            : new Intl.NumberFormat('en-IN', {
                style: 'currency',
                currency: r.currency,
              }).format(v / 100);
        return (
          <article key={s.id} className="border rounded p-4 my-3">
            <h4>
              {r.ruleSnapshot.country}: {r.status.replaceAll('_', ' ')}
            </h4>
            <p>
              {new Date(s.createdAt).toLocaleString()} ·{' '}
              {r.ruleSnapshot.version} · Sources checked{' '}
              {r.ruleSnapshot.checkedOn}
            </p>
            <p>
              Living benchmark: {money(r.livingMinor)} · Total:{' '}
              {money(r.requiredMinor)} · Confirmed: {money(r.confirmedMinor)} ·
              Unconfirmed (excluded): {money(r.unconfirmedMinor)} · Shortfall:{' '}
              {money(r.shortfallMinor)}
            </p>
            {r.blockedAccountShortfallMinor !== null && (
              <p>
                Blocked account shortfall:{' '}
                {money(r.blockedAccountShortfallMinor)}
              </p>
            )}
            <ul>
              {r.reasons.map((v) => (
                <li key={v}>{v}</li>
              ))}
            </ul>
            <p>{r.nextAction}</p>
            <details>
              <summary>Sources for this snapshot</summary>
              {r.ruleSnapshot.sources.map((v) => (
                <p key={v.url}>
                  <a
                    className="underline"
                    href={v.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {v.title}
                  </a>
                </p>
              ))}
            </details>
          </article>
        );
      })}
    </section>
  );
}
