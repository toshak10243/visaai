'use client'

import Link from 'next/link'
import { DocumentPendencySummary } from '@/components/support/DocumentPendencySummary'
import {
  ArrowRightIcon,
  ArrowPathIcon,
  DocumentTextIcon,
  AcademicCapIcon,
  MicrophoneIcon,
  BanknotesIcon,
  ClipboardDocumentCheckIcon,
  Squares2X2Icon,
} from '@heroicons/react/24/outline'
import { AssignedConsultant } from '@/components/layout/AssignedConsultant'
import type { Summary } from '@/lib/dashboard'
import { destinationLabel } from '@/lib/workspace-navigation'
import { PLAN_NAMES } from '@/lib/student-profile'
import { reviewLabels } from '@/lib/document-review'
import { cn } from '@/lib/utils'
import { Button, CardHeading } from '@/components/ui'
import { PlanningOverview } from './PlanningOverview'
import './dashboard.css'

const tools = [
  {
    href: '/documents',
    title: 'Document centre',
    detail: 'Upload, check and review your documents.',
    icon: DocumentTextIcon,
  },
  {
    href: '/universities',
    title: 'University shortlist',
    detail: 'Explore verified programmes and save options.',
    icon: AcademicCapIcon,
  },
  {
    href: '/interviews',
    title: 'Interview practice',
    detail: 'Prepare answers and revisit your sessions.',
    icon: MicrophoneIcon,
  },
  {
    href: '/financial',
    title: 'Financial readiness',
    detail: 'Understand your funding and cost gaps.',
    icon: BanknotesIcon,
  },
  {
    href: '/eligibility',
    title: 'Eligibility check',
    detail: 'Compare your profile with published rules.',
    icon: ClipboardDocumentCheckIcon,
  },
  {
    href: '/applications',
    title: 'Applications & offers',
    detail: 'Keep decisions and updates together.',
    icon: Squares2X2Icon,
  },
]

const bounded = (n: number) => Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0))
const ratio = (n: number, total: number) => (total > 0 ? bounded((n / total) * 100) : 0)
const readableDate = (value: string) => {
  const date = new Date(value.slice(0, 10) + 'T12:00:00')
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

function PanelTitle({
  title,
  caption,
  href,
  action = 'View all',
}: {
  title: string
  caption?: string
  href?: string
  action?: string
}) {
  return <CardHeading title={title} description={caption} href={href} action={action}/>
}

export function StudentOverview({
  data,
  firstName,
  plan,
  error,
  refreshing,
  onRefresh,
}: {
  data: Summary
  firstName: string
  plan: string
  error: string | null
  refreshing: boolean
  onRefresh: () => void
}) {
  const { profile, stats } = data
  const completion = bounded(profile.profileCompletionPercentage)
  const checklist = ratio(stats.completedChecklistItems, stats.checklistItems)
  const reviews = data.documentReviews
  const reviewRows = [
    { label: 'Accepted for preparation', count: reviews?.accepted || 0, tone: 'accepted' },
    { label: 'Awaiting consultant review', count: reviews?.pending || 0, tone: 'pending' },
    { label: 'Needs your attention', count: reviews?.needsAction || 0, tone: 'action' },
    {
      label: 'Other uploaded documents',
      count: Math.max(
        0,
        stats.uploadedDocuments -
          (reviews?.accepted || 0) -
          (reviews?.pending || 0) -
          (reviews?.needsAction || 0)
      ),
      tone: 'other',
    },
  ]
  const profileHref = profile.onboardingCompletedAt
    ? '/profile'
    : '/onboarding?step=' + profile.onboardingStep
  const priority = reviews?.needsAction
    ? {
        href: '/documents',
        label: 'Review document corrections',
        detail: `${reviews.needsAction} document${reviews.needsAction === 1 ? '' : 's'} need your attention before preparation can continue.`,
      }
    : data.nextSteps[0] || {
        href: '/checklist',
        label: 'Review your document checklist',
        detail: 'Keep your documents ready for the next stage of your journey.',
      }
  return (
    <div className="db-page workspace-page">
      <header className="db-welcome">
        <div>
          <p className="db-kicker">YOUR STUDENT WORKSPACE</p>
          <h1>
            Welcome back, {firstName}
            <span className="db-heading-dot">.</span>
          </h1>
          <p>A clearer path to your next chapter. Let’s keep your study plans moving.</p>
        </div>
        <div className="db-header-actions">
          <Button variant="secondary"
            className="db-refresh"
            onClick={onRefresh}
            disabled={refreshing}
            aria-label="Refresh dashboard"
          >
            <ArrowPathIcon aria-hidden="true" />
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </Button>
          <Link className="ws-button" href="/documents">
            <DocumentTextIcon aria-hidden="true" />
            Upload documents
          </Link>
        </div>
      </header>
      {error && (
        <div className="workspace-alert" role="alert">
          {error} Previously loaded information is shown.{' '}
          <button onClick={onRefresh} disabled={refreshing}>
            Retry refresh
          </button>
        </div>
      )}

      <section className="db-stats" aria-label="Your preparation at a glance">
        {[
          {
            label: 'Profile completion',
            value: `${completion}%`,
            note: profile.onboardingCompletedAt
              ? 'Onboarding completed'
              : 'Build your student profile',
            href: profileHref,
            icon: AcademicCapIcon,
          },
          {
            label: 'Documents uploaded',
            value: stats.uploadedDocuments,
            note: `${reviews?.accepted || 0} accepted for preparation`,
            href: '/documents',
            icon: DocumentTextIcon,
          },
          {
            label: 'Checklist collected',
            value: `${stats.completedChecklistItems} / ${stats.checklistItems}`,
            note: stats.checklistItems
              ? 'Items collected or uploaded'
              : 'Start your document checklist',
            href: '/checklist',
            icon: ClipboardDocumentCheckIcon,
          },
          {
            label: 'Action required',
            value: reviews?.needsAction || 0,
            note: reviews?.needsAction
              ? 'Review consultant feedback'
              : 'No document corrections requested',
            href: '/documents',
            icon: Squares2X2Icon,
          },
        ].map(({ label, value, note, href, icon: Icon }) => (
          <Link className="db-stat" href={href} key={label} data-tone={label==='Action required'&&reviews?.needsAction?'warning':'neutral'}>
            <div>
              <span>{label}</span>
              <Icon aria-hidden="true" />
            </div>
            <strong>{value}</strong>
            <p>
              {note}
              <ArrowRightIcon aria-hidden="true" />
            </p>
          </Link>
        ))}
      </section>

      <PlanningOverview />
      <DocumentPendencySummary/>
      <div className="db-main-grid">
        <div className="db-main-column">
          <section className="db-card db-progress-card">
            <PanelTitle
              title="Your preparation overview"
              caption="A snapshot of your saved profile and checklist."
              href="/profile"
              action="Edit profile"
            />
            <div className="db-progress-content">
              <div className="db-ring-block">
                {completion>0 ? <div className="db-ring">
                  <svg viewBox="0 0 160 160" aria-hidden="true">
                    <circle className="db-ring-track" cx="80" cy="80" r="66" />
                    <circle
                      className="db-ring-value"
                      cx="80"
                      cy="80"
                      r="66"
                      pathLength="100"
                      strokeDasharray={`${completion} 100`}
                    />
                  </svg>
                  <div>
                    <strong>{completion}%</strong>
                    <span>Profile complete</span>
                  </div>
                </div> : <div className="db-profile-start"><AcademicCapIcon aria-hidden="true"/><strong>Build your profile</strong><p>Add your study plans, academics and preferences to get started.</p></div>}
                <Link href={profileHref}>
                  Continue your profile <ArrowRightIcon aria-hidden="true" />
                </Link>
              </div>
              <div className="db-profile-bars">
                {profile.completion.sections.map((section) => {
                  const complete = section.missing.length === 0
                  return (
                    <div className="db-profile-section" key={section.key}>
                      <div>
                        <span>{section.label}</span>
                        <small>{complete ? 'Complete' : `${section.missing.length} missing`}</small>
                      </div>
                      <div
                        className={cn('db-section-track', complete && 'is-complete')}
                        aria-hidden="true"
                      >
                        <span style={{ width: complete ? '100%' : '0%' }} />
                      </div>
                    </div>
                  )
                })}
                <div className="db-checklist-progress">
                  <div>
                    <span>Document checklist</span>
                    <strong>{Math.round(checklist)}%</strong>
                  </div>
                  <progress value={checklist} max={100} aria-label="Document checklist collected" />
                  <small>
                    {stats.completedChecklistItems} of {stats.checklistItems} items collected or
                    uploaded
                  </small>
                </div>
              </div>
            </div>
            <p className="db-chart-note">
              Preparation progress reflects saved information, not admission or visa eligibility.
            </p>
          </section>

          <section className="db-card">
            <PanelTitle
              title="Document review breakdown"
              caption="Current status of your uploaded documents."
              href="/documents"
            />
            {stats.uploadedDocuments>0&&<div className="db-review-bars">
              {reviewRows.map((row) => (
                <div className="db-review-row" key={row.tone}>
                  <span>
                    <i className={cn('db-dot', row.tone)} />
                    {row.label}
                  </span>
                  <div className="db-review-track" aria-hidden="true">
                    <div
                      className={cn('db-review-fill', row.tone)}
                      style={{ width: `${ratio(row.count, stats.uploadedDocuments)}%` }}
                    />
                  </div>
                  <strong>{row.count}</strong>
                </div>
              ))}
            </div>}
            {!stats.uploadedDocuments && (
              <div className="db-inline-empty">
                <p>Your review chart will fill as you upload documents.</p>
                <Link href="/documents">
                  Upload your first document <ArrowRightIcon aria-hidden="true" />
                </Link>
              </div>
            )}
          </section>

          <section aria-labelledby="db-tools-title">
            <div className="db-section-heading">
              <h2 id="db-tools-title">Everything you need to prepare</h2>
              <p>Your study-abroad tools, all in one place.</p>
            </div>
            <div className="db-tools">
              {tools.map(({ href, title, detail, icon: Icon }) => (
                <Link href={href} className="db-tool" key={href}>
                  <span className="db-tool-icon">
                    <Icon aria-hidden="true" />
                  </span>
                  <ArrowRightIcon className="db-tool-arrow" aria-hidden="true" />
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </Link>
              ))}
            </div>
          </section>

          <section className="db-card">
            <PanelTitle
              title="Recent documents"
              caption="Your latest uploaded files."
              href="/documents"
            />
            {data.recentDocuments.length ? (
              <ul className="db-records">
                {data.recentDocuments.map((doc) => (
                  <li key={doc.id}>
                    <span className="db-file-icon">
                      <DocumentTextIcon aria-hidden="true" />
                    </span>
                    <div>
                      <strong>{doc.title}</strong>
                      <small>Updated {readableDate(doc.updatedAt)}</small>
                    </div>
                    <span className="db-status">{doc.status.replaceAll('_', ' ')}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="db-empty">
                <DocumentTextIcon aria-hidden="true" />
                <h3>Your documents belong here</h3>
                <p>Upload your first file to begin extraction and review.</p>
                <Link href="/documents">
                  Open document centre <ArrowRightIcon aria-hidden="true" />
                </Link>
              </div>
            )}
          </section>

          {!!reviews?.items.length && (
            <section className="db-card">
              <PanelTitle title="Consultant feedback" href="/documents" />
              {reviews.items.map((item) => (
                <div className="db-feedback" key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <small>{reviewLabels[item.stage] || item.stage.replaceAll('_', ' ')}</small>
                    {item.reason && <p>{item.reason}</p>}
                  </div>
                  <Link href="/documents">
                    View details <ArrowRightIcon aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </section>
          )}
        </div>

        <aside className="db-side-column" aria-label="Study plans and next actions">
          <section className="db-priority">
            <span className="db-priority-label">YOUR NEXT BEST STEP</span>
            <h2>{priority.label}</h2>
            <p>{priority.detail}</p>
            <Link href={priority.href}>
              Continue <ArrowRightIcon aria-hidden="true" />
            </Link>
          </section>

          <section className="db-card">
            <PanelTitle title="Your study plans" href="/profile" action="Edit" />
            <dl className="db-study-details">
              <div>
                <dt>Destination</dt>
                <dd>{destinationLabel(profile.targetCountry)}</dd>
              </div>
              <div>
                <dt>Programme</dt>
                <dd>{profile.targetCourse || 'Add your preferred course'}</dd>
              </div>
              <div>
                <dt>University</dt>
                <dd>{profile.targetUniversity || 'Exploring your options'}</dd>
              </div>
              <div>
                <dt>Annual budget</dt>
                <dd>
                  {profile.annualBudgetInr > 0
                    ? new Intl.NumberFormat('en-IN', {
                        style: 'currency',
                        currency: 'INR',
                        maximumFractionDigits: 0,
                      }).format(profile.annualBudgetInr)
                    : 'Not added yet'}
                </dd>
              </div>
            </dl>
            <Link className="db-footer-link" href="/universities">
              Explore programmes <ArrowRightIcon aria-hidden="true" />
            </Link>
          </section>

          <section className="db-card">
            <PanelTitle title="Upcoming & outstanding" caption="Saved dates for your journey." />
            {data.deadlines.length ? (
              <ul className="db-deadlines">
                {data.deadlines.map((item) => (
                  <li key={item.id}>
                    <time dateTime={item.deadlineDate}>{readableDate(item.deadlineDate)}</time>
                    <strong>{item.title}</strong>
                    <small>{item.category.replaceAll('_', ' ')}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="db-quiet-empty">
                <p>No saved deadlines yet.</p>
                <span>Dates will appear here when added to your journey.</span>
              </div>
            )}
          </section>

          <section className="db-card">
            <PanelTitle title="Next actions" />
            {data.nextSteps.length ? (
              <ol className="db-actions">
                {data.nextSteps.slice(0, 4).map((step, index) => (
                  <li key={step.href}>
                    <span>{index + 1}</span>
                    <div>
                      <Link href={step.href}>
                        {step.label}
                        <ArrowRightIcon aria-hidden="true" />
                      </Link>
                      <p>{step.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="db-quiet-empty">
                <p>Your profile information is complete.</p>
                <Link href="/checklist">Continue with your checklist</Link>
              </div>
            )}
          </section>

          <AssignedConsultant />
          <section className="db-membership">
            <div>
              <span>Your membership</span>
              <strong>{PLAN_NAMES[plan] || 'Free account'}</strong>
            </div>
            <Link href="/plans">
              View plans <ArrowRightIcon aria-hidden="true" />
            </Link>
          </section>
        </aside>
      </div>

      <section className="db-card">
        <PanelTitle
          title="Visa preparation records"
          caption="Your latest saved preparation records; university application tracking is separate."
          href="/applications"
          action="Applications & offers"
        />
        {data.applications.length ? (
          <div className="db-application-grid">
            {data.applications.map((item) => (
              <div className="db-application" key={item.id}>
                <strong>{destinationLabel(item.targetCountry)}</strong>
                <p>{item.targetCourse || 'Course not added'}</p>
                <span className="db-status">{item.status.replaceAll('_', ' ')}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="db-inline-empty">
            <p>No visa preparation records yet.</p>
            <Link href="/applications">
              Open application tracking <ArrowRightIcon aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>
    </div>
  )
}
