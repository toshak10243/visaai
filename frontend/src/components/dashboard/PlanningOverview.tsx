'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { StatusBadge } from '@/components/ui'

// Read existing user-owned records only. Failed requests remain unknown, never invented zeroes.
export function PlanningOverview() {
  const [counts, setCounts] = useState<(number | null)[]>([null, null, null])
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    let active = true
    Promise.allSettled(
      ['/discovery/saved', '/discovery/recommendations', '/visa-preparation/cases'].map((p) =>
        api.get(p)
      )
    ).then((rows) => {
      if (!active) return
      setCounts(
        rows.map((r) =>
          r.status === 'fulfilled' && Array.isArray(r.value.data) ? r.value.data.length : null
        )
      )
      setLoaded(true)
    })
    return () => {
      active = false
    }
  }, [])
  return (
    <section aria-label="Study planning and visa preparation" className="planning-overview">
      {[
        {
          title: 'Shortlisted programmes',
          href: '/universities',
          note: 'Review your saved study options.',
        },
        {
          title: 'Recommendation history',
          href: '/universities',
          note: 'Revisit your recent saved matching runs.',
        },
        {
          title: 'Visa & financial plans',
          href: '/visa-preparation',
          note: 'Review costs, funding and evidence gaps.',
        },
      ].map((item, i) => (
        <Link key={item.title} href={item.href} className="planning-summary">
          <div>
            <h2>{item.title}</h2>
            <span aria-hidden="true">↗</span>
          </div>
          <strong>{counts[i] === null ? '—' : counts[i]}</strong>
          <p>
            {loaded && counts[i] === null
              ? 'Information unavailable. Open the workspace to retry.'
              : item.note}
          </p>
          {i === 2 && <StatusBadge tone="neutral">Preparation only</StatusBadge>}
        </Link>
      ))}
    </section>
  )
}
