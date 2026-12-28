'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
type PaidPlan = 'starter' | 'pro'
type Checkout = {
  id: string
  orderId: string
  plan: PaidPlan
  amountPaise: number
  status: 'created' | 'succeeded' | 'needs_review'
  createdAt: string
  appliedAt: string | null
}
type Billing = {
  currentPlan: 'free' | 'starter' | 'pro' | 'premium'
  checkoutReady: boolean
  checkoutBlockedReason?: string | null
  policiesRequired?: boolean
  policies?: Record<
    PaidPlan,
    { version: string; policyUrl: string; limits: Record<string, number> } | null
  >
  mode: string
  legacyReview: boolean
  planStartedAt: string | null
  planExpiresAt: string | null
  checkouts: Checkout[]
}
export default function PlansPage() {
  const [billing, setBilling] = useState<Billing | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('')
  const load = useCallback(async () => {
    const r = await api.get<Billing>('/payments/my-plan')
    setBilling(r.data)
  }, [])
  useEffect(() => {
    void Promise.resolve()
      .then(load)
      .catch((e) => setError(apiErrorMessage(e, 'Could not load billing.')))
  }, [load])
  async function reconcile(orderId: string) {
    setBusy(true)
    setError('')
    try {
      const r = await api.post<{ status: string }>('/payments/orders/' + orderId + '/reconcile')
      setNotice('Current provider verification: ' + r.data.status)
      await load()
    } catch (e) {
      setError(
        apiErrorMessage(
          e,
          'Could not reconcile this payment. Contact support with your order reference.'
        )
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="workspace-page eligibility-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">PAYMENTS</p>
          <h1>Fees and payment history</h1>
          <p>
            Launch destinations: Canada, Ireland, Dubai (UAE), Australia and the UK. Availability
            depends on verified country rules. Programme data and external services depend on
            verified availability. No visa, admission, document-authenticity or job guarantee is
            included.
          </p>
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      <section className="workspace-panel">
        <h2>Current fees</h2>
        <p>
          Your charges depend on your route. Online payment is not available yet, so do not send
          money through any link that claims to be DigiAbroad checkout.
        </p>
        <Link className="ws-button" href="/my-route">
          See My route &amp; fees
        </Link>
      </section>
      {notice && <p role="status">{notice}</p>}
      <section className="workspace-panel">
        <h2>Checkout history</h2>
        <p>
          Plan activation requires server verification of a captured payment. Test payments are for
          integration testing. Contact support for refunds or payment reconciliation.
        </p>
        {billing?.checkouts.length ? (
          <ul className="record-list">
            {billing.checkouts.map((c) => (
              <li key={c.id}>
                <div>
                  <strong>
                    {c.plan} / INR {c.amountPaise / 100}
                  </strong>
                  <p>
                    {c.status === 'succeeded'
                      ? 'Captured and plan applied'
                      : c.status === 'needs_review'
                        ? 'Captured; support reconciliation required'
                        : 'Awaiting captured verification'}
                  </p>
                  <p>Order: {c.orderId}</p>
                  <small>{new Date(c.createdAt).toLocaleString()}</small>
                </div>
                {c.status === 'created' && (
                  <button
                    className="ws-button secondary"
                    disabled={busy}
                    onClick={() => void reconcile(c.orderId)}
                  >
                    Check payment status
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p>No Razorpay checkout records.</p>
        )}
      </section>
    </div>
  )
}
