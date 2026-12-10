'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/axios';
import { apiErrorMessage } from '@/lib/api-error';
import { useAuthStore } from '@/store/auth.store';
const metrics = [
  'documents',
  'ocrAttempts',
  'ocrPages',
  'correctionRounds',
] as const;
type Policy = {
  id: string;
  plan: string;
  version: string;
  policyUrl: string;
  limits: Record<string, number>;
};
export default function UsagePolicies() {
  const role = useAuthStore((s) => s.user?.role),
    [policies, setPolicies] = useState<Policy[]>([]),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (role !== 'admin') return;
    let active = true;
    api
      .get<Policy[]>('/document-usage/policies')
      .then((r) => {
        if (active) setPolicies(r.data);
      })
      .catch((e) => {
        if (active) setError(apiErrorMessage(e, 'Could not load policies.'));
      });
    return () => {
      active = false;
    };
  }, [role]);
  if (role !== 'admin')
    return (
      <div className="workspace-panel">Administrator access is required.</div>
    );
  return (
    <div className="workspace-page">
      <header className="workspace-title">
        <div>
          <h1>Document service policies</h1>
          <p>
            Publish approved limits only. Existing purchased periods retain
            their assigned policy.
          </p>
        </div>
        <Link href="/documents">Back to documents</Link>
      </header>
      {error && <p role="alert">{error}</p>}
      <form
        className="workspace-panel"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form);
          setBusy(true);
          setError('');
          try {
            const r = await api.post<Policy>('/document-usage/policies', {
              plan: f.get('plan'),
              version: f.get('version'),
              policyUrl: f.get('policyUrl'),
              companyApproved: f.get('companyApproved') === 'on',
              ...Object.fromEntries(metrics.map((m) => [m, Number(f.get(m))])),
            });
            setPolicies((p) => [r.data, ...p]);
            form.reset();
          } catch (c) {
            setError(
              apiErrorMessage(c, 'Check approved values and a unique version.'),
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy}>
          <legend>New approved version</legend>
          <label className="block my-3">
            Plan
            <select name="plan" className="block border p-2">
              <option value="starter">₹999 / 6 months</option>
              <option value="pro">₹1,999 / 30 months</option>
            </select>
          </label>
          <label className="block my-3">
            Unique version
            <input
              required
              name="version"
              maxLength={80}
              pattern="[A-Za-z0-9._-]+"
              className="block border rounded p-2 w-full"
            />
          </label>
          <label className="block my-3">
            Published terms URL
            <input
              required
              name="policyUrl"
              type="url"
              pattern="https://.*"
              maxLength={500}
              className="block border rounded p-2 w-full"
            />
          </label>
          {metrics.map((m) => (
            <label key={m} className="block my-3">
              {m.replace(/([A-Z])/g, ' $1')} per plan period
              <input
                required
                name={m}
                type="number"
                min={1}
                max={1000000}
                step={1}
                className="block border rounded p-2"
              />
            </label>
          ))}
          <label className="block my-4">
            <input required type="checkbox" name="companyApproved" />{' '}
            Company-approved limits and published service terms.
          </label>
          <button className="ws-button" type="submit">
            {busy ? 'Publishing...' : 'Publish approved policy'}
          </button>
        </fieldset>
      </form>
      <section className="workspace-panel">
        <h2>Published versions</h2>
        {!policies.length ? (
          <p>No policy published yet.</p>
        ) : (
          policies.map((p) => (
            <article className="border rounded p-3 my-3" key={p.id}>
              <h3>
                {p.plan} · {p.version}
              </h3>
              <p className="break-all">{p.policyUrl}</p>
              <ul>
                {metrics.map((m) => (
                  <li key={m}>
                    {m}: {p.limits[m]}
                  </li>
                ))}
              </ul>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
