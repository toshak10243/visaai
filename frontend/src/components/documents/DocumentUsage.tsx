'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/axios';
import { useAuthStore } from '@/store/auth.store';
type Usage = {
  enforced: boolean;
  expiresAt: string | null;
  entitlement: { policyVersion: string; limits: Record<string, number> } | null;
  totals: { metric: string; used: string }[];
};
export function DocumentUsage() {
  const [data, setData] = useState<Usage | null>(null),
    [error, setError] = useState(false);
  const role = useAuthStore((s) => s.user?.role);
  useEffect(() => {
    let active = true;
    api
      .get<Usage>('/document-usage')
      .then((r) => {
        if (active) setData(r.data);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <section className="workspace-panel">
      <h2>Document service allowance</h2>
      {error ? (
        <p role="alert">Could not load usage. Reload to retry.</p>
      ) : !data ? (
        <p>Loading usage...</p>
      ) : (
        <>
          <p>
            {data.entitlement
              ? `Policy: ${data.entitlement.policyVersion}`
              : 'Commercial limits are awaiting company approval.'}{' '}
            {!data.enforced
              ? 'Development tracking is active; commercial limits are not enforced here.'
              : ''}
          </p>
          {data.expiresAt && (
            <p>Plan expiry: {new Date(data.expiresAt).toLocaleString()}</p>
          )}
          <ul>
            {['documents', 'ocrAttempts', 'ocrPages', 'correctionRounds'].map(
              (metric) => (
                <li key={metric}>
                  {metric.replace(/([A-Z])/g, ' $1')}:{' '}
                  {data.totals.find((t) => t.metric === metric)?.used || 0}
                  {data.entitlement
                    ? ` / ${data.entitlement.limits[metric]}`
                    : ''}
                </li>
              ),
            )}
          </ul>
          <p>
            Inspected page counts determine reservations. Legacy files without
            page metadata reserve up to five pages. Unused pages and
            failed-extraction reservations are released. Attempts and accepted
            uploads remain counted. Reload for current totals.
          </p>
        </>
      )}
      {role === 'admin' && (
        <Link href="/documents/policies">Manage approved policies</Link>
      )}
    </section>
  );
}
