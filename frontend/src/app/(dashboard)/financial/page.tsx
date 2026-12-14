'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/axios';
import { apiErrorMessage } from '@/lib/api-error';
import CountryRequirements from '@/components/CountryRequirements';

type Cost = { label: string; amount: string };
type Fund = Cost & { reference: string; kind: string; confirmed: boolean };
type Snapshot = {
  id: string;
  createdAt: string;
  inputs: { country: string; currency: string };
  result: {
    status: string;
    requiredMinor: number;
    confirmedMinor: number;
    unconfirmedMinor: number;
    shortfallMinor: number;
    surplusMinor: number;
    reasons: string[];
    nextAction: string;
  };
};
const minor = (value: string) => {
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(value))
    throw new Error(
      'Enter a non-negative amount with up to two decimal places.',
    );
  const [whole, fraction = ''] = value.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
};
export default function FinancialPage() {
  const [country, setCountry] = useState('CA'),
    [currency, setCurrency] = useState('CAD');
  const [costs, setCosts] = useState<Cost[]>([
    { label: 'Tuition for the selected period', amount: '' },
    { label: 'Living expenses for the selected period', amount: '' },
    { label: 'Insurance and other costs', amount: '' },
  ]);
  const [funds, setFunds] = useState<Fund[]>([
    {
      label: 'Remaining savings after transfers',
      amount: '',
      reference: 'savings-1',
      kind: 'savings',
      confirmed: false,
    },
  ]);
  const [complete, setComplete] = useState(false),
    [reconciled, setReconciled] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [history, setHistory] = useState<Snapshot[]>([]);
  useEffect(() => {
    let active = true;
    api
      .get<Snapshot[]>('/financial-readiness')
      .then((r) => {
        if (active) setHistory(r.data);
      })
      .catch((e) => {
        if (active)
          setError(apiErrorMessage(e, 'Could not load saved assessments.'));
      });
    return () => {
      active = false;
    };
  }, []);
  async function save() {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post<Snapshot>('/financial-readiness', {
        country,
        currency,
        costs: costs.map((c) => ({
          label: c.label,
          amountMinor: minor(c.amount),
        })),
        funds: funds.map((f) => ({
          label: f.label,
          reference: f.reference,
          kind: f.kind,
          confirmed: f.confirmed,
          amountMinor: minor(f.amount),
        })),
        costsComplete: complete,
        balancesExcludeTransfers: reconciled,
      });
      setHistory((h) => [data, ...h].slice(0, 20));
    } catch (e) {
      setError(
        e instanceof Error && !('response' in e)
          ? e.message
          : apiErrorMessage(e, 'Could not save assessment.'),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="workspace-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">FUNDING PREPARATION</p>
          <h1>Financial readiness</h1>
          <p>
            Understand your costs and funding gap. Use the country comparison
            for a supported funding route, and the personal budget for your own
            planning. Funding evidence still needs consultant review.
          </p>
        </div>
        <Link href="/dashboard">Back to dashboard</Link>
      </header>
      <nav className="journey-tools funding-tools" aria-label="Financial planning tools">
        <a className="journey-tool" href="#country-funding">
          <strong>Country funding comparison</strong>
          <span>
            Use sourced living-cost benchmarks and your application context.
          </span>
          <small>Open country comparison →</small>
        </a>
        <a className="journey-tool" href="#personal-budget">
          <strong>Personal study budget</strong>
          <span>Add your own costs and funding sources in one currency.</span>
          <small>Open budget planner →</small>
        </a>
      </nav>
      <CountryRequirements />
      {error && (
        <p role="alert" className="workspace-panel">
          {error}
        </p>
      )}
      <form
        className="workspace-panel"
        id="personal-budget"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <fieldset disabled={busy}>
          <legend>Budget assumptions</legend>
          <p>
            Use one currency and the same cost period throughout. Convert
            amounts yourself using a dated quote; no exchange rate is assumed.
            Changing currency resets amounts.
          </p>
          <div className="flex flex-wrap gap-4">
            <label>
              Destination
              <select
                className="block border rounded p-2"
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  setComplete(false);
                }}
              >
                <option value="CA">Canada</option>
                <option value="AU">Australia</option>
                <option value="DE">Germany</option>
              </select>
            </label>
            <label>
              Currency
              <select
                className="block border rounded p-2"
                value={currency}
                onChange={(e) => {
                  setCurrency(e.target.value);
                  setCosts((c) => c.map((v) => ({ ...v, amount: '' })));
                  setFunds((f) =>
                    f.map((v) => ({ ...v, amount: '', confirmed: false })),
                  );
                  setComplete(false);
                  setReconciled(false);
                }}
              >
                {['CAD', 'AUD', 'EUR', 'INR'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
          <h2 className="mt-6">Costs</h2>
          {costs.map((c, i) => (
            <div key={i} className="flex flex-wrap gap-3 my-3">
              <label className="min-w-0 flex-1">
                Cost and period
                <input
                  required
                  maxLength={80}
                  className="block border rounded p-2 w-full"
                  value={c.label}
                  onChange={(e) => {
                    setCosts((rows) =>
                      rows.map((r, j) =>
                        i === j ? { ...r, label: e.target.value } : r,
                      ),
                    );
                    setComplete(false);
                  }}
                />
              </label>
              <label>
                Amount ({currency})
                <input
                  required
                  inputMode="decimal"
                  className="block border rounded p-2 w-full"
                  value={c.amount}
                  onChange={(e) => {
                    setCosts((rows) =>
                      rows.map((r, j) =>
                        i === j ? { ...r, amount: e.target.value } : r,
                      ),
                    );
                    setComplete(false);
                  }}
                />
              </label>
              <button
                type="button"
                disabled={costs.length === 1}
                onClick={() => {
                  setCosts((rows) => rows.filter((_, j) => j !== i));
                  setComplete(false);
                }}
              >
                Remove cost {i + 1}
              </button>
            </div>
          ))}
          <button
            type="button"
            className="ws-button secondary"
            disabled={costs.length >= 20}
            onClick={() => {
              setCosts((c) => [...c, { label: '', amount: '' }]);
              setComplete(false);
            }}
          >
            Add cost
          </button>
          <h2 className="mt-6">Funding sources</h2>
          <p>
            Give every source a unique nickname, not an account number. Count
            only the remaining savings balance after transfers to GIC/blocked
            accounts. A pending loan or scholarship is not confirmed funding.
          </p>
          {funds.map((f, i) => (
            <div className="border rounded p-3 my-3" key={i}>
              <div className="flex flex-wrap gap-3">
                <label>
                  Source label
                  <input
                    required
                    maxLength={80}
                    className="block border rounded p-2 w-full"
                    value={f.label}
                    onChange={(e) =>
                      setFunds((rows) =>
                        rows.map((r, j) =>
                          i === j ? { ...r, label: e.target.value } : r,
                        ),
                      )
                    }
                  />
                </label>
                <label>
                  Unique source nickname
                  <input
                    required
                    maxLength={80}
                    className="block border rounded p-2 w-full"
                    value={f.reference}
                    onChange={(e) =>
                      setFunds((rows) =>
                        rows.map((r, j) =>
                          i === j ? { ...r, reference: e.target.value } : r,
                        ),
                      )
                    }
                  />
                </label>
                <label>
                  Source type
                  <select
                    className="block border rounded p-2"
                    value={f.kind}
                    onChange={(e) =>
                      setFunds((rows) =>
                        rows.map((r, j) =>
                          i === j ? { ...r, kind: e.target.value } : r,
                        ),
                      )
                    }
                  >
                    {[
                      'savings',
                      'loan',
                      'scholarship',
                      'gic',
                      'blocked_account',
                      'other',
                    ].map((k) => (
                      <option key={k} value={k}>
                        {k.replaceAll('_', ' ')}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Amount ({currency})
                  <input
                    required
                    inputMode="decimal"
                    className="block border rounded p-2 w-full"
                    value={f.amount}
                    onChange={(e) => {
                      setFunds((rows) =>
                        rows.map((r, j) =>
                          i === j ? { ...r, amount: e.target.value } : r,
                        ),
                      );
                      setReconciled(false);
                    }}
                  />
                </label>
              </div>
              <label className="block my-3">
                <input
                  type="checkbox"
                  checked={f.confirmed}
                  onChange={(e) =>
                    setFunds((rows) =>
                      rows.map((r, j) =>
                        i === j ? { ...r, confirmed: e.target.checked } : r,
                      ),
                    )
                  }
                />{' '}
                I have confirmation of this funding (consultant verification
                remains pending)
              </label>
              <button
                type="button"
                onClick={() => {
                  setFunds((rows) => rows.filter((_, j) => i !== j));
                  setReconciled(false);
                }}
              >
                Remove source {i + 1}
              </button>
            </div>
          ))}
          <button
            type="button"
            className="ws-button secondary"
            disabled={funds.length >= 20}
            onClick={() => {
              setFunds((f) => [
                ...f,
                {
                  label: '',
                  amount: '',
                  reference: '',
                  kind: 'savings',
                  confirmed: false,
                },
              ]);
              setReconciled(false);
            }}
          >
            Add funding source
          </button>
          <label className="block my-4">
            <input
              type="checkbox"
              checked={complete}
              onChange={(e) => setComplete(e.target.checked)}
            />{' '}
            I included all known costs for the same period, labelled above.
          </label>
          <label className="block my-4">
            <input
              type="checkbox"
              checked={reconciled}
              onChange={(e) => setReconciled(e.target.checked)}
            />{' '}
            Balances exclude transferred money; no funding is counted twice.
          </label>
          <button className="ws-button" type="submit">
            {busy ? 'Saving...' : 'Calculate and save snapshot'}
          </button>
        </fieldset>
      </form>
      <section className="workspace-panel">
        <h2>Saved assessments</h2>
        <p>
          Snapshots preserve the inputs at assessment time. They do not update
          automatically when your profile or funding changes.
        </p>
        {history.length === 0 ? (
          <p>No saved assessments.</p>
        ) : (
          history.map((s) => {
            const money = (n: number) =>
              new Intl.NumberFormat('en-IN', {
                style: 'currency',
                currency: s.inputs.currency,
              }).format(n / 100);
            return (
              <article className="border rounded p-4 my-4" key={s.id}>
                <h3>{s.result.status.replaceAll('_', ' ')}</h3>
                <p>
                  {s.inputs.country} · {new Date(s.createdAt).toLocaleString()}
                </p>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    ['Planned costs', s.result.requiredMinor],
                    ['Confirmed funding', s.result.confirmedMinor],
                    ['Unconfirmed (excluded)', s.result.unconfirmedMinor],
                    ['Shortfall', s.result.shortfallMinor],
                    ['Surplus', s.result.surplusMinor],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{money(Number(value))}</dd>
                    </div>
                  ))}
                </dl>
                <p>
                  Personal budget snapshot only. Use the separate official
                  country comparison above to assess a supported funding route.
                </p>
                <ul>
                  {s.result.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
                <p>
                  <strong>Next action:</strong> {s.result.nextAction}
                </p>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
