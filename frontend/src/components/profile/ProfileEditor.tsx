'use client'

import { useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { toast } from 'sonner'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import { assetUrl } from '@/lib/student-profile'
import type { StudentProfile, WorkExperience } from '@/lib/student-profile'
import { useAuthStore } from '@/store/auth.store'
import { useStudentProfile } from '@/components/providers/StudentProfileProvider'

interface Field { name: string; label: string; kind?: string; required?: boolean; options?: [string,string][]; hint?: string; max?: number }
const sections: { title: string; description: string; fields: Field[] }[] = [
  { title: 'Study plans', description: 'Choose a destination and tell us what you want to study. You can add a university later.', fields: [
    { name: 'targetCountry', label: 'Target country', required: true, options: [['Canada','Canada'],['Germany','Germany'],['Ireland','Ireland'],['UK','United Kingdom'],['USA','United States'],['Australia','Australia'],['New Zealand','New Zealand']] },
    { name: 'targetCourse', label: 'Target course', required: true, hint: 'For example, MBA or MSc Computer Science' },
    { name: 'targetUniversity', label: 'Target university (optional)' },
    { name: 'courseStartDate', label: 'Course start date (optional)', kind: 'date' },
    { name: 'courseEndDate', label: 'Course end date (optional)', kind: 'date' },
  ] },
  { title: 'Academics', description: 'Enter your actual qualification and result. Use the grading scale on your transcript.', fields: [
    { name: 'degreeName', label: 'Previous qualification', required: true },
    { name: 'major', label: 'Major or specialisation (optional)' },
    { name: 'institutionName', label: 'Institution', required: true },
    { name: 'graduationYear', label: 'Graduation year', kind: 'number', required: true, max: 2100 },
    { name: 'gradingScale', label: 'Grading scale', options: [['10_point','CGPA out of 10'],['4_point','GPA out of 4'],['percentage','Percentage out of 100']] },
    { name: 'gpaOrPercentage', label: 'Academic score', kind: 'number', required: true, max: 100 },
  ] },
  { title: 'English test', description: 'Add your test results or a planned test date. This records your information; it does not establish admission eligibility.', fields: [
    { name: 'englishTestType', label: 'English test', required: true, options: [['IELTS','IELTS Academic'],['PTE','PTE Academic'],['TOEFL','TOEFL'],['Duolingo','Duolingo'],['Not_Taken','Not taken yet']] },
    { name: 'testDate', label: 'Test date or planned test date', required: true, kind: 'date' },
    { name: 'englishScore', label: 'Overall score', kind: 'number', required: true, max: 160 },
    ...['reading','writing','listening','speaking'].map(name => ({ name, label: name[0].toUpperCase()+name.slice(1)+' score (optional)', kind: 'number', max: 160 })),
  ] },
  { title: 'Funding', description: 'Add your annual budget in INR and your expected funding source. This is a planning input, not proof that funds meet visa requirements.', fields: [
    { name: 'annualBudgetInr', label: 'Annual study budget (INR)', required: true, kind: 'number', max: 9999999999 },
    { name: 'sourceOfFunds', label: 'Source of funds', required: true, options: [['self_funded','Personal savings'],['parents','Parent or sponsor'],['loan','Education loan'],['scholarship','Scholarship'],['mixed','Multiple sources']] },
  ] },
  { title: 'Goals and history', description: 'Accurate history helps your advisor understand your situation. Review this section before confirming it.', fields: [
    { name: 'careerGoals', label: 'Career goals', required: true, kind: 'textarea', hint: 'Explain your intended course and career direction (at least 10 characters).' },
    { name: 'travelHistoryCount', label: 'Previous international trips', kind: 'number', max: 500 },
    { name: 'hasPriorRefusal', label: 'Have you previously had a visa refusal?', kind: 'boolean' },
    { name: 'priorRefusalDetails', label: 'Refusal country and reason', kind: 'textarea', required: true },
    { name: 'hasAcademicGap', label: 'Do you have an academic gap?', kind: 'boolean' },
    { name: 'academicGapMonths', label: 'Academic gap in months', kind: 'number', required: true, max: 600 },
  ] },
]
type Draft = Record<string, string | boolean>
function draftFrom(profile: StudentProfile): Draft {
  const record = profile as unknown as Record<string,unknown>
  const draft: Draft = {}
  for (const section of sections) for (const field of section.fields) {
    draft[field.name] = field.kind === 'boolean' ? record[field.name] === true : String(record[field.name] ?? '')
  }
  draft.gradingScale ||= '10_point'
  for (const name of ['reading','writing','listening','speaking'] as const) draft[name] = String(profile.englishSectionScores?.[name] ?? '')
  draft.historyReviewed = profile.historyReviewed
  return draft
}
function visible(field: Field, draft: Draft) {
  if (field.name === 'priorRefusalDetails') return draft.hasPriorRefusal === true
  if (field.name === 'academicGapMonths') return draft.hasAcademicGap === true
  if (['englishScore','reading','writing','listening','speaking'].includes(field.name)) return draft.englishTestType !== 'Not_Taken'
  return true
}
function errorsFor(draft: Draft, requiredSections: number[] = []): Record<string,string> {
  const errors: Record<string,string> = {}
  sections.forEach((section, index) => section.fields.forEach(field => {
    if (!visible(field, draft)) return
    const value = String(draft[field.name] ?? '').trim()
    if (field.required && requiredSections.includes(index) && !value) errors[field.name] = 'Please enter '+field.label.toLowerCase()+'.'
    if (field.kind === 'number' && value) {
      const number = Number(value)
      if (!Number.isFinite(number) || number < 0 || (field.max !== undefined && number > field.max)) errors[field.name] = 'Enter a valid number between 0 and '+field.max+'.'
      if (['graduationYear','travelHistoryCount','academicGapMonths'].includes(field.name) && !Number.isInteger(number)) errors[field.name] = 'Enter a whole number.'
      if (field.name === 'graduationYear' && number < 1950) errors[field.name] = 'Enter a year from 1950 onwards.'
    }
  }))
  const academicMax = { '10_point': 10, '4_point': 4, percentage: 100 }[String(draft.gradingScale)] || 100
  if (Number(draft.gpaOrPercentage) > academicMax) errors.gpaOrPercentage = 'Maximum score for this scale is '+academicMax+'.'
  const testMax = { IELTS: 9, PTE: 90, TOEFL: 120, Duolingo: 160 }[String(draft.englishTestType)]
  if (testMax) for (const name of ['englishScore','reading','writing','listening','speaking']) {
    if (Number(draft[name]) > testMax) errors[name] = 'Maximum score for this test is '+testMax+'.'
  }
  if (draft.courseStartDate && draft.courseEndDate && draft.courseEndDate < draft.courseStartDate) errors.courseEndDate = 'End date must be on or after the start date.'
  if (requiredSections.includes(3) && Number(draft.annualBudgetInr) <= 0) errors.annualBudgetInr = 'Enter a budget greater than zero.'
  if (requiredSections.includes(4)) {
    if (String(draft.careerGoals).trim().length < 10) errors.careerGoals = 'Please add at least 10 characters about your goals.'
    if (!draft.historyReviewed) errors.historyReviewed = 'Confirm that you have reviewed your history.'
    if (draft.hasAcademicGap && Number(draft.academicGapMonths) <= 0) errors.academicGapMonths = 'Enter the length of your academic gap.'
  }
  return errors
}
function payloadFrom(draft: Draft, work: WorkExperience[], step: number) {
  const payload: Record<string,unknown> = { onboardingStep: step, historyReviewed: draft.historyReviewed, workExperience: work }
  for (const section of sections) for (const field of section.fields) {
    if (['reading','writing','listening','speaking'].includes(field.name)) continue
    const value = draft[field.name]
    payload[field.name] = field.kind === 'number' ? (value === '' ? (['annualBudgetInr','travelHistoryCount','academicGapMonths'].includes(field.name) ? 0 : null) : Number(value))
      : field.kind === 'boolean' ? Boolean(value) : value || (['targetCountry','sourceOfFunds','gradingScale'].includes(field.name) ? '' : null)
  }
  payload.englishSectionScores = Object.fromEntries(['reading','writing','listening','speaking'].filter(key => draft[key] !== '').map(key => [key, Number(draft[key])]))
  if (!Object.keys(payload.englishSectionScores as object).length) payload.englishSectionScores = null
  if (draft.englishTestType === 'Not_Taken') { payload.englishScore = null; payload.englishSectionScores = null }
  return payload
}

export function ProfileEditor({ wizard = false }: { wizard?: boolean }) {
  const { profile, loading, error, reload } = useStudentProfile()
  if (loading && !profile) return <div className="workspace-panel skeleton-block" role="status">Loading your profile...</div>
  if (error) return <div className="workspace-panel" role="alert"><p>{error}</p><button className="ws-button secondary" onClick={() => void reload()}>Retry</button></div>
  if (!profile) return null
  return <ProfileForm key={profile.id} initial={profile} wizard={wizard}/>
}

function ProfileForm({ initial, wizard }: { initial: StudentProfile; wizard: boolean }) {
  const { profile, setProfile } = useStudentProfile()
  const search = useSearchParams()
  const router = useRouter()
  const requested = Number(search.get('step'))
  const [step, setStep] = useState(Number.isInteger(requested) && requested >= 1 && requested <= 5 ? requested : initial.onboardingStep || 1)
  const [draft, setDraft] = useState(() => draftFrom(initial))
  const [work, setWork] = useState<WorkExperience[]>(initial.workExperience || [])
  const [errors, setErrors] = useState<Record<string,string>>({})
  const [saving, setSaving] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const photoInput = useRef<HTMLInputElement>(null)
  const current = profile || initial
  const update = (name: string, value: string | boolean) => {
    setDirty(true)
    setDraft(previous => {
      const next = { ...previous, [name]: value }
      if (name === 'englishTestType' && value !== previous.englishTestType) for (const key of ['englishScore','reading','writing','listening','speaking']) next[key] = ''
      if (['hasPriorRefusal','priorRefusalDetails','hasAcademicGap','academicGapMonths','travelHistoryCount'].includes(name)) next.historyReviewed = false
      return next
    })
  }

  async function save(nextStep = step, required: number[] = [], finish = false, exit = false) {
    const found = errorsFor(draft, required)
    setErrors(found)
    if (Object.keys(found).length) {
      document.getElementById('profile-'+Object.keys(found)[0])?.focus()
      toast.error('Please correct the highlighted fields.')
      return
    }
    setSaving(true); setSaveError(null)
    try {
      const { data } = await api.put<StudentProfile>('/profiles/me', payloadFrom(draft, work, nextStep))
      setProfile(data); setDraft(draftFrom(data)); setDirty(false)
      if (finish) {
        const completed = await api.post<StudentProfile>('/profiles/complete')
        setProfile(completed.data)
        toast.success('Onboarding completed.')
        router.push('/dashboard')
      } else if (exit) {
        toast.success('Your progress is saved.')
        router.push('/dashboard')
      } else {
        setStep(nextStep)
        toast.success('Profile saved.')
      }
    } catch (cause) { setSaveError(apiErrorMessage(cause, 'Could not save your profile. Your edits are still here. Please retry.')) }
    finally { setSaving(false) }
  }

  async function uploadPhoto(file?: File) {
    if (!file) return
    if (file.size > 5 * 1024 * 1024 || !['image/png','image/jpeg','image/webp'].includes(file.type)) { toast.error('Choose a PNG, JPEG or WebP image up to 5 MB.'); return }
    setPhotoBusy(true)
    try {
      const body = new FormData(); body.append('file', file)
      const { data } = await api.post<{avatarUrl: string}>('/profiles/avatar', body, { headers: { 'Content-Type': 'multipart/form-data' } })
      setProfile({ ...current, avatarUrl: data.avatarUrl })
      const user = useAuthStore.getState().user
      if (user) useAuthStore.getState().setUser({ ...user, avatarUrl: data.avatarUrl })
      toast.success('Profile photo updated.')
    } catch (cause) { toast.error(apiErrorMessage(cause, 'Could not upload this photo. Please retry.')) }
    finally { setPhotoBusy(false); if (photoInput.current) photoInput.current.value = '' }
  }

  return <div className="workspace-page">
    <header className="workspace-title">
      <div><p className="ws-eyebrow">STUDENT PROFILE</p><h1>{wizard ? 'Set up your study plans' : 'Your student profile'}</h1><p>{wizard ? 'Save each step and continue whenever you are ready.' : 'Keep your academic, funding and study details up to date.'}</p></div>
      <Link className="ws-button secondary" href={wizard ? '/profile' : '/onboarding'}>{wizard ? 'View profile' : 'Open onboarding'}</Link>
    </header>
    <div className="workspace-panel profile-summary">
      <div className="profile-photo">
        {current.avatarUrl ? <Image unoptimized src={assetUrl(current.avatarUrl)} width={64} height={64} alt="Your profile photo"/> : <span aria-hidden="true">{useAuthStore.getState().user?.firstName?.[0] || 'S'}</span>}
        <div><strong>Profile photo <span className="ws-muted">(optional)</span></strong><p>PNG, JPEG or WebP, up to 5 MB. Photos do not affect completion.</p>
          <input ref={photoInput} aria-label="Choose profile photo" className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={event => void uploadPhoto(event.target.files?.[0])}/>
          <button className="ws-text-button" type="button" disabled={photoBusy} onClick={() => photoInput.current?.click()}>{photoBusy ? 'Uploading...' : 'Upload photo'}</button>
        </div>
      </div>
      <div className="completion-meter"><div><strong>{current.profileCompletionPercentage}% complete</strong><span>{dirty ? 'Unsaved edits' : 'Saved profile'}</span></div><progress max={100} value={current.profileCompletionPercentage} aria-label="Profile completion"/><p>Completion measures supplied information, not visa eligibility.</p></div>
    </div>
    {wizard && <nav className="wizard-steps" aria-label="Onboarding steps">{sections.map((section,index) => <button key={section.title} type="button" aria-current={step === index+1 ? 'step' : undefined} disabled={saving} onClick={() => void save(index+1)}><span>{index+1}</span>{section.title}</button>)}</nav>}
    <form onSubmit={event => { event.preventDefault(); void save(step, wizard ? [step-1] : []) }} noValidate>
      <fieldset disabled={saving} className="ws-fieldset">
        {sections.map((section,index) => (!wizard || index === step-1) && <section className="workspace-panel" key={section.title}>
          <div className="section-title"><span className="section-number">{index+1}</span><div><h2>{section.title}</h2><p>{section.description}</p></div></div>
          <div className="ws-form-grid">{section.fields.filter(field => visible(field,draft)).map(field => <div key={field.name} className={field.kind === 'textarea' ? 'ws-field wide' : 'ws-field'}>
            <label htmlFor={'profile-'+field.name}>{field.label}{field.required && <span aria-hidden="true"> *</span>}</label>
            {field.options ? <select id={'profile-'+field.name} value={String(draft[field.name])} aria-invalid={Boolean(errors[field.name])} aria-describedby={errors[field.name] ? 'error-'+field.name : undefined} onChange={e => update(field.name,e.target.value)}><option value="">Select an option</option>{field.options.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select>
              : field.kind === 'boolean' ? <select id={'profile-'+field.name} value={draft[field.name] ? 'yes' : 'no'} onChange={e => update(field.name,e.target.value === 'yes')}><option value="no">No</option><option value="yes">Yes</option></select>
              : field.kind === 'textarea' ? <textarea id={'profile-'+field.name} rows={3} maxLength={5000} value={String(draft[field.name])} aria-invalid={Boolean(errors[field.name])} onChange={e => update(field.name,e.target.value)}/>
              : <input id={'profile-'+field.name} type={field.kind || 'text'} min={field.kind === 'number' ? 0 : undefined} max={field.max} step={field.kind === 'number' ? 'any' : undefined} maxLength={field.kind ? undefined : 255} value={String(draft[field.name])} aria-invalid={Boolean(errors[field.name])} aria-describedby={errors[field.name] ? 'error-'+field.name : undefined} onChange={e => update(field.name,e.target.value)} onBlur={() => { const found = errorsFor(draft); setErrors(previous => ({...previous,[field.name]: found[field.name] || ''})) }}/>}
            {field.hint && <p className="field-hint">{field.hint}</p>}{errors[field.name] && <p id={'error-'+field.name} className="field-error">{errors[field.name]}</p>}
          </div>)}</div>
          {index === 4 && <div className="work-experience">
            <div className="section-row"><h3>Work experience <span className="ws-muted">(optional)</span></h3><button type="button" className="ws-button secondary" disabled={work.length >= 20} onClick={() => {setWork([...work,{company:'',role:'',durationMonths:0,description:''}]);setDirty(true)}}>Add experience</button></div>
            {work.map((job,jobIndex) => <div className="work-entry" key={jobIndex}><div className="ws-form-grid">
              {(['company','role','durationMonths','description'] as const).map(key => <div className="ws-field" key={key}><label htmlFor={'job-'+jobIndex+'-'+key}>{({company:'Company',role:'Role',durationMonths:'Duration (months)',description:'Responsibilities'})[key]}</label><input id={'job-'+jobIndex+'-'+key} type={key === 'durationMonths' ? 'number' : 'text'} min={0} max={600} maxLength={key === 'description' ? 2000 : 150} value={job[key]} onChange={event => { setWork(work.map((item,i) => i === jobIndex ? {...item,[key]: key === 'durationMonths' ? Number(event.target.value) : event.target.value} : item));setDirty(true) }}/></div>)}
            </div><button className="ws-text-button" type="button" onClick={() => { if (window.confirm('Remove this work experience from your profile?')) {setWork(work.filter((_,i) => i !== jobIndex));setDirty(true)} }}>Remove experience</button></div>)}
            <label className="ws-checkbox" htmlFor="profile-historyReviewed"><input id="profile-historyReviewed" type="checkbox" checked={Boolean(draft.historyReviewed)} onChange={e => update('historyReviewed',e.target.checked)}/><span>I have reviewed my travel, visa refusal and academic gap history and the information is accurate.</span></label>
            {errors.historyReviewed && <p className="field-error">{errors.historyReviewed}</p>}
          </div>}
        </section>)}
        {saveError && <div className="workspace-alert" role="alert">{saveError}<span> Your edits have been kept. Use Save to retry.</span></div>}
        <div className="profile-actions">
          <span className="ws-muted" role="status">{saving ? 'Saving your profile...' : dirty ? 'You have unsaved changes.' : 'All displayed changes are saved.'}</span>
          <div className="button-row">
            {wizard && step > 1 && <button className="ws-button secondary" type="button" onClick={() => void save(step-1)}>Back</button>}
            <button className="ws-button secondary" type="button" onClick={() => void save(step,[],false,true)}>Save and exit</button>
            {wizard ? <button className="ws-button" type="button" onClick={() => step < 5 ? void save(step+1,[step-1]) : void save(5,[0,1,2,3,4],true)}>{step < 5 ? 'Save and continue' : 'Finish onboarding'}</button>
              : <button className="ws-button" type="submit">Save profile</button>}
          </div>
        </div>
      </fieldset>
    </form>
  </div>
}
