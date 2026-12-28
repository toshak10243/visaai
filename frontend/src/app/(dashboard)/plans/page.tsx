'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Script from 'next/script'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'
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
type Order = {
  policyVersion: string | null
  keyId: string
  orderId: string
  amount: number
  currency: string
  plan: PaidPlan
  status: string
}
type Callback = {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}
type RazorpayInstance = { open: () => void; on: (event: string, handler: () => void) => void }
declare global {
  interface Window {
    Razorpay?: new (options: {
      key: string
      order_id: string
      amount: number
      currency: string
      name: string
      description: string
      handler: (response: Callback) => void
      modal: { ondismiss: () => void }
    }) => RazorpayInstance
  }
}
const plans = [
  {
    id: 'starter' as const,
    name: 'Document preparation',
    price: 999,
    months: 6,
    description: 'Document upload, OCR extraction and consultant preparation review.',
  },
  {
    id: 'pro' as const,
    name: 'Visa and university preparation',
    price: 1999,
    months: 30,
    description:
      'Document preparation plus programme eligibility, shortlisting and application support. Academic support includes limited sessions; extra sessions are paid separately.',
  },
]
export default function PlansPage() {
  const [billing, setBilling] = useState<Billing | null>(null),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('')
  const requestKeys = useRef<Partial<Record<PaidPlan, string>>>({})
  const user = useAuthStore((s) => s.user)
  const load = useCallback(async () => {
    const r = await api.get<Billing>('/payments/my-plan')
    setBilling(r.data)
  }, [])
  useEffect(() => {
    void Promise.resolve()
      .then(load)
      .catch((e) => setError(apiErrorMessage(e, 'Could not load billing.')))
  }, [load])
  async function purchase(plan: PaidPlan) {
    if (!window.Razorpay || !ready) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const requestKey =
        requestKeys.current[plan] || (requestKeys.current[plan] = crypto.randomUUID())
      const r = await api.post<Order>('/payments/orders', { plan, requestKey })
      if (r.data.status !== 'created') {
        await load()
        setNotice('This checkout already has a recorded result. Review payment history.')
        setBusy(false)
        return
      }
      const order = r.data
      if (order.policyVersion !== (billing?.policies?.[plan]?.version || null)) {
        delete requestKeys.current[plan]
        await load()
        setError(
          'Service terms changed. Review the refreshed policy before starting checkout again.'
        )
        setBusy(false)
        return
      }
      const checkout = new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'DigiAbroad',
        description: plans.find((p) => p.id === plan)!.name,
        handler: (response) => {
          void verify(response)
        },
        modal: {
          ondismiss: () => {
            setBusy(false)
            setNotice(
              'Checkout closed. If money was debited, check payment status below before retrying.'
            )
            void Promise.resolve().then(load)
          },
        },
      })
      checkout.on('payment.failed', () => {
        setError(
          'Checkout reported an unsuccessful attempt. Check payment history before retrying.'
        )
        setBusy(false)
      })
      checkout.open()
    } catch (e) {
      setError(apiErrorMessage(e, 'Checkout could not be started.'))
      setBusy(false)
    }
  }
  async function verify(body: Callback) {
    setBusy(true)
    try {
      const r = await api.post<{ status: string; plan?: Billing['currentPlan'] }>(
        '/payments/verify',
        body
      )
      setNotice(
        r.data.status === 'succeeded'
          ? 'Captured payment verified. Your plan period has started.'
          : r.data.status === 'needs_review'
            ? 'Captured payment needs support review. Your existing plan was preserved.'
            : 'Payment is awaiting captured confirmation. Check status below.'
      )
      if (user && r.data.plan) useAuthStore.getState().setUser({ ...user, plan: r.data.plan })
      await load()
    } catch (e) {
      setError(
        apiErrorMessage(
          e,
          'Payment confirmation is pending. Check status below before paying again.'
        )
      )
    } finally {
      setBusy(false)
    }
  }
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
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
        onReady={() => setReady(true)}
        onError={() => setError('Razorpay checkout script could not load. Refresh and retry.')}
      />
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">PLANS AND PAYMENTS</p>
          <h1>Your DigiAbroad plan</h1>
          <p>
            Launch destinations: Canada, Ireland, Dubai (UAE), Australia and the UK. Availability
            depends on verified country rules. Programme data and external services depend on
            verified availability. No visa, admission, document-authenticity or job guarantee is
            included.
          </p>
        </div>
      </header>
      {/* Old plans stay until payments for the new fees are built (docs/process/PHASE_PLAN.md, P7). */}
      <p role="status" className="workspace-alert route-current">
        The plans below are older and are being replaced. See <Link href="/my-route">My route &amp; fees</Link>{' '}
        for current charges before paying anything.
      </p>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <section className="workspace-panel">
        <h2>Current plan: {billing?.currentPlan || 'Loading'}</h2>
        <p>Checkout mode: {billing?.mode || 'Loading'}</p>
        {billing?.planExpiresAt && (
          <p>
            Started: {new Date(billing.planStartedAt!).toLocaleString()} / Ends:{' '}
            {new Date(billing.planExpiresAt).toLocaleString()}
          </p>
        )}
        {billing?.legacyReview && (
          <p role="alert">
            Your earlier plan record needs reconciliation with support before another purchase.
          </p>
        )}
        {billing && !billing.checkoutReady && (
          <p>{billing.checkoutBlockedReason || 'Checkout is currently unavailable.'}</p>
        )}
        <button
          className="ws-button secondary"
          disabled={busy}
          onClick={() => {
            setError('')
            void Promise.resolve()
              .then(load)
              .catch((e) => setError(apiErrorMessage(e, 'Could not refresh billing.')))
          }}
        >
          Refresh billing
        </button>
      </section>
      <div className="application-forms">
        {plans.map((p) => (
          <section className="workspace-panel" key={p.id}>
            <h2>{p.name}</h2>
            <strong>
              INR {p.price} / {p.months} months
            </strong>
            <p>{p.description}</p>
            {billing?.policies?.[p.id] && (
              <div>
                <p>Service policy: {billing.policies[p.id]!.version}</p>
                <ul>
                  {Object.entries(billing.policies[p.id]!.limits).map(([metric, value]) => (
                    <li key={metric}>
                      {metric.replace(/([A-Z])/g, ' $1')}: {value}
                    </li>
                  ))}
                </ul>
                <a
                  href={billing.policies[p.id]!.policyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Read approved service terms
                </a>
              </div>
            )}
            <p>
              Validity starts when the captured payment is confirmed. Both plans start at purchase,
              including the 30-month plan. Session/page limits and service terms require the
              published company policy before live sales.
            </p>
            <button
              className="ws-button"
              disabled={
                busy ||
                !ready ||
                !billing?.checkoutReady ||
                (!!billing?.policiesRequired && !billing?.policies?.[p.id]) ||
                billing.legacyReview ||
                billing.currentPlan === p.id ||
                billing.currentPlan === 'pro' ||
                billing.currentPlan === 'premium'
              }
              onClick={() => void purchase(p.id)}
            >
              {billing?.currentPlan === p.id ? 'Current plan' : 'Open Razorpay checkout'}
            </button>
          </section>
        ))}
      </div>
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
