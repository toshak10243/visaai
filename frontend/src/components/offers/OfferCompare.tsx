'use client'
// Side-by-side view of the offers recorded in Applications, plus how much of the
// five-application pack has been used. It only shows what was recorded; no ranking.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { applicationStatuses, type ProgrammeApplication } from '@/lib/programme-applications'

type Route = { selection: { route: 'partner' | 'own' } | null; fees: Record<string, { applications: number }> }

export function OfferCompare() {
  const [apps, setApps] = useState<ProgrammeApplication[] | null>(null)
  const [route, setRoute] = useState<Route | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api.get<ProgrammeApplication[]>('/programme-applications'), api.get<Route>('/study-route')])
      .then(([a, r]) => {
        setApps(a.data)
        setRoute(r.data)
      })
      .catch((e) => setError(apiErrorMessage(e, 'Could not load your offers.')))
  }, [])

  if (!apps || !route)
    return (
      <div className="discovery">
        <p role={error ? 'alert' : 'status'}>{error || 'Loading…'}</p>
      </div>
    )
  const offers = apps.filter((a) => a.offer && a.status === 'offer_received')
  // Anything that went to a university counts, even if it was later rejected.
  const sent = apps.filter((a) => !['preparing', 'withdrawn'].includes(a.status)).length
  const included = route.selection ? route.fees[route.selection.route].applications : null

  return (
    <div className="discovery">
      <header className="workspace-title">
        <div>
          <p className="workspace-eyebrow">OFFERS</p>
          <h1>Compare your offers</h1>
          <p>Record offers in Applications, then compare them here with your mentor.</p>
        </div>
        <Link href="/applications" className="ws-button secondary">
          Applications
        </Link>
      </header>
      <p className="workspace-alert route-current">
        {included ? (
          <>
            {sent} of {included} applications in your route have been recorded as sent.
          </>
        ) : (
          <>
            <Link href="/my-route">Choose your route</Link> to see how many applications are included.
          </>
        )}
      </p>
      {offers.length ? (
        <div className="offer-scroll">
          <table className="offer-table">
            <tbody>
              {(
                [
                  ['Programme', (a) => a.programme.programme],
                  ['University', (a) => a.programme.institution],
                  ['Intake', (a) => a.programme.intakeDate],
                  ['Offer type', (a) => (a.offer!.type === 'conditional' ? 'Conditional' : 'Unconditional')],
                  ['Conditions', (a) => a.offer!.conditions.join('; ') || 'None recorded'],
                  ['Reply by', (a) => a.offer!.acceptanceDeadline || 'Not recorded'],
                  ['Reference', (a) => a.offer!.reference],
                  ['Notes', (a) => a.offer!.notes],
                  ['Status', (a) => applicationStatuses[a.status]],
                ] as [string, (a: ProgrammeApplication) => string][]
              ).map(([label, value]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {offers.map((a) => (
                    <td key={a.id}>{value(a)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="ws-empty-card">
          <h2>No offers to compare yet</h2>
          <p>When a university sends you an offer, record it in Applications. It will show here.</p>
          <Link className="ws-button" href="/applications">
            Go to Applications
          </Link>
        </div>
      )}
    </div>
  )
}
