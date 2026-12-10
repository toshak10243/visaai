'use client'
import {AssignedConsultant} from '@/components/layout/AssignedConsultant'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { PLAN_NAMES } from '@/lib/student-profile'
import type { StudentProfile } from '@/lib/student-profile'
import { useAuthStore } from '@/store/auth.store'
import { reviewLabels } from '@/lib/document-review'

interface Summary {
  documentReviews?: { pending:number; accepted:number; needsAction:number; items:{id:string;title:string;stage:string;reason:string|null}[] }
  profile: StudentProfile
  stats: { uploadedDocuments: number; checklistItems: number; completedChecklistItems: number }
  recentDocuments: {id: string; title: string; status: string; updatedAt: string}[]
  applications: {id: string; targetCountry: string; targetCourse: string | null; status: string}[]
  deadlines: {id: string; title: string; category: string; deadlineDate: string}[]
  nextSteps: {label: string; detail: string; href: string}[]
}
export default function DashboardPage() {
  const user = useAuthStore(s => s.user)
  const [data, setData] = useState<Summary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const load = useCallback(() => api.get<Summary>('/profiles/dashboard')
    .then(({ data }) => { setData(data); setError(null) })
    .catch(cause => { setError(apiErrorMessage(cause,'Could not load your dashboard. Please retry.')) })
    .finally(() => { setLoading(false) }), [])
  useEffect(() => {void load()}, [load])
  if (loading && !data) return <div className="workspace-panel skeleton-block" role="status">Loading your dashboard...</div>
  if (error) return <div className="workspace-panel" role="alert"><p>{error}</p><button className="ws-button secondary" onClick={() => void load()}>Retry</button></div>
  if (!data) return null
  const {profile,stats} = data
  return <div className="workspace-page">
    <header className="workspace-title"><div><p className="ws-eyebrow">YOUR STUDY JOURNEY</p><h1>Welcome, {user?.firstName}</h1><p>{profile.targetCountry ? 'Your destination: '+profile.targetCountry+'. Keep your profile and preparation up to date.' : 'Start with your study plans. Your next steps will appear here.'}</p></div><Link className="ws-button" href={'/onboarding?step='+profile.onboardingStep}>{profile.onboardingCompletedAt ? 'Review your profile' : 'Continue onboarding'}</Link></header>
    <AssignedConsultant/>
    <section className="workspace-panel"><h2>Financial readiness</h2><p>Plan costs, reconcile funding sources and identify budget gaps before consultant review.</p><Link className="ws-button secondary" href="/financial">Check your funding budget</Link></section>
    <section className="workspace-panel overview-strip" aria-label="Journey overview">
      <div><span>Profile completion</span><strong>{profile.profileCompletionPercentage}%</strong><progress value={profile.profileCompletionPercentage} max={100} aria-label="Profile completion"/></div>
      <div><span>Files uploaded</span><strong>{stats.uploadedDocuments}</strong><small>Stored documents</small></div>
      <div><span>Checklist progress</span><strong>{stats.completedChecklistItems} / {stats.checklistItems}</strong><small>Collected or uploaded items</small></div>
      <div><span>Membership</span><strong>{PLAN_NAMES[user?.plan || 'free']}</strong><Link href="/settings">Account settings</Link></div>
    </section>
    <section className="workspace-panel"><div className="section-row"><h2>Document reviews</h2>{['admin','consultant'].includes(user?.role||'')&&<Link className="ws-button secondary" href="/consultants">Consultant workspace</Link>}<Link className="ws-button secondary" href="/documents">Open documents</Link></div><p>{data.documentReviews?.pending || 0} awaiting review · {data.documentReviews?.needsAction || 0} need your action · {data.documentReviews?.accepted || 0} accepted for preparation</p>{data.documentReviews?.items.length ? <ul className="record-list">{data.documentReviews.items.map(item => <li key={item.id}><div><strong>{item.title}</strong><p>{reviewLabels[item.stage] || item.stage}</p>{item.reason && <p>{item.reason}</p>}</div><Link href="/documents">{['correction_required','unreadable'].includes(item.stage) ? 'Fix and resubmit' : 'View details'}</Link></li>)}</ul> : <p>Submit your extracted document details to request consultant review.</p>}</section>
    <section className="workspace-panel"><div className="section-row"><h2>Preliminary programme eligibility</h2><Link className="ws-button secondary" href="/eligibility">Check programme requirements</Link></div><p>Compare your saved profile with verified programme rules for Canada, Australia and Germany. Results explain configured gaps and missing information.</p></section>
    <div className="dashboard-columns">
      <section className="workspace-panel"><div className="section-row"><h2>Your next steps</h2><span className="ws-tag">{data.nextSteps.length ? 'Profile in progress' : 'Profile complete'}</span></div>
        {data.nextSteps.length ? <ol className="next-steps">{data.nextSteps.map((item,index) => <li key={item.href}><span className="section-number">{index+1}</span><div><Link href={item.href}>{item.label}</Link><p>{item.detail}</p></div><Link className="ws-text-button" href={item.href}>Open</Link></li>)}</ol>
          : <div className="ws-empty"><h3>Your profile information is complete.</h3><p>Review your document checklist next. A complete profile does not confirm visa eligibility.</p><Link className="ws-button secondary" href="/checklist">Open checklist</Link></div>}
      </section>
      <section className="workspace-panel"><h2>Study plans</h2><Link className="ws-button secondary" href="/universities">Explore and shortlist programmes</Link><dl className="detail-list"><div><dt>Country</dt><dd>{profile.targetCountry || 'Not selected'}</dd></div><div><dt>Course</dt><dd>{profile.targetCourse || 'Not added'}</dd></div><div><dt>University</dt><dd>{profile.targetUniversity || 'Exploring options'}</dd></div><div><dt>Annual budget</dt><dd>{profile.annualBudgetInr > 0 ? new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(profile.annualBudgetInr) : 'Not added'}</dd></div></dl><Link className="ws-text-button" href="/profile">Edit study plans</Link></section>
    </div>
    <section className="workspace-panel"><div className="section-row"><h2>Upcoming and outstanding dates</h2><button className="ws-text-button" disabled={loading} onClick={() => void load()}>{loading ? 'Refreshing...' : 'Refresh dashboard'}</button></div>
      {data.deadlines.length ? <ul className="record-list">{data.deadlines.map(item => <li key={item.id}><div><strong>{item.title}</strong><p>{item.category}</p></div><time dateTime={item.deadlineDate}>{new Date(item.deadlineDate.slice(0,10)+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</time></li>)}</ul>
        : <div className="ws-empty compact"><p>No saved deadlines yet. Dates will appear when they are added to your journey.</p></div>}
    </section>
    <div className="dashboard-columns">
      <section className="workspace-panel"><h2>Recent document uploads</h2>{data.recentDocuments.length ? <ul className="record-list">{data.recentDocuments.map(doc => <li key={doc.id}><strong>{doc.title}</strong><span className="ws-tag">{doc.status.replaceAll('_',' ')}</span></li>)}</ul> : <div className="ws-empty compact"><p>You have not uploaded any documents yet.</p><Link className="ws-text-button" href="/checklist">Review your checklist</Link></div>}</section>
      <section className="workspace-panel"><h2>University applications</h2><Link className="ws-button secondary" href="/applications">Open applications and offers</Link><h3>Visa preparation records</h3>{data.applications.length ? <ul className="record-list">{data.applications.map(item => <li key={item.id}><div><strong>{item.targetCountry}</strong><p>{item.targetCourse || 'Course not linked yet'}</p></div><span className="ws-tag">{item.status.replaceAll('_',' ')}</span></li>)}</ul> : <div className="ws-empty compact"><p>No visa preparation records yet. Use applications and offers above for university tracking.</p></div>}</section>
    </div>
  </div>
}
