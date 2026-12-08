import type { ReviewEvent } from '@/lib/document-review'
import { reviewLabels } from '@/lib/document-review'

export function ReviewHistory({ events }: { events: ReviewEvent[] }) {
  return (
    <section className="review-history">
      <h3>Review history</h3>
      <p>Latest 100 events. Times are shown in your browser’s timezone.</p>
      {events.length ? (
        <ol>
          {events.map((event) => (
            <li key={event.id}>
              <strong>
                {reviewLabels[event.action] ||
                  event.action.replaceAll('_', ' ')}
              </strong>
              <p>
                {event.actorName} ·{' '}
                <time dateTime={event.createdAt}>
                  {new Date(event.createdAt).toLocaleString()}
                </time>{' '}
                · revision {event.revision}
              </p>
              {event.reason && <p className="review-reason">{event.reason}</p>}
              {event.snapshot?.confirmedFields &&
                Object.keys(event.snapshot.confirmedFields).length > 0 && (
                  <details>
                    <summary>Submitted details at this point</summary>
                    <dl>
                      {Object.entries(event.snapshot.confirmedFields).map(
                        ([key, value]) => (
                          <div key={key}>
                            <dt>{key.replace(/([A-Z])/g, ' $1')}</dt>
                            <dd>{value || 'Not provided'}</dd>
                          </div>
                        ),
                      )}
                    </dl>
                  </details>
                )}
            </li>
          ))}
        </ol>
      ) : (
        <p>No review events yet.</p>
      )}
    </section>
  )
}
