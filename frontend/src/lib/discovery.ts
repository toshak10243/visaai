export type Preferences = {
  destinations: string[]
  level?: string
  subject?: string
  specialization?: string
  qualification?: string
  intake?: string
  tuitionBudget?: number
  totalBudget?: number
  currency: string
  budgetBasis: string
  maxDurationMonths?: number
  city?: string
  scholarshipInterest?: boolean
  careerGoals?: string
}
export type Programme = {
  id: string
  title: string
  university: string
  country: string
  city: string
  campus: string
  level: string
  subject: string
  state: string
  revision: number
  facts: {
    title: string
    qualification?: string
    specialization?: string
    mode?: string
    overview?: string
    durationMonths?: number
    programmeUrl: string
    applyUrl?: string
    verifiedOn: string
    staleAfterDays: number
    requirementsComplete: boolean
    tuitionOptions?: { intake: string; fee: NonNullable<Programme['facts']['tuition']> }[]
    durationOptions?: { intake: string; months: number; source: string }[]
    admissionNotes?: { kind: string; label: string; source: string }[]
    requirements: {
      key: string
      label: string
      field: string
      source: string
      minimum?: number
      scale?: string
    }[]
    english: { test: string; overall: number; sections?: Record<string, number>; source: string }[]
    tuition?: {
      amount: number
      currency: string
      basis: string
      academicYear: string
      international: boolean
    }
    living?: { amount: number; currency: string; basis: string; estimated: boolean }
    applicationFee?: { amount: number; currency: string }
    intakes: { month: string; deadline?: string }[]
    documents?: string[]
    scholarships?: {
      name: string
      benefit: string
      criteria: string
      deadline?: string
      source: string
      separateApplication: boolean
    }[]
    sources: { url: string; note: string; retrievedOn: string }[]
  }
  assessment?: {
    score: number | null
    category: string
    mandatory: string
    dataCompleteness: number
    knownWeight: number
    fresh: boolean
    checks: { key: string; status: string; reason: string; source?: string }[]
    reasons: string[]
    nextActions: string[]
    budget: { status: string; reason: string }
    totalCost?: {
      amount: number | null
      currency: string | null
      basis: string | null
      estimated: boolean | null
      reason: string
    }
  }
  saved?: { notes: string; priority: number }
  archived?: boolean
  versionChanged?: boolean
}
export type Run = {
  id: string
  results: Programme[]
  summary: {
    candidateCount: number
    truncated: boolean
    categories: Record<string, number>
    destinations: Record<string, number>
    budgetDistribution?: Record<string, number>
    missingProfile: string[]
    coverageWarning: string
    methodology?: Record<string, number>
  }
  created_at: string
  historical?: boolean
  warning?: string
}
export const destinations: Record<string, string> = {
  CA: 'Canada',
  IE: 'Ireland',
  AE: 'UAE · Dubai',
  AU: 'Australia',
  GB: 'United Kingdom',
}
export const categories: Record<string, string> = {
  strong: 'Strong match',
  potential: 'Potential match',
  ambitious: 'Ambitious option',
  not_currently_matched: 'Not currently matched',
}
export function fee(p: Programme) {
  if (p.facts.tuitionOptions?.length)
    return 'Intake-specific tuition — select an intake and review details'
  const f = p.facts.tuition
  return f
    ? `${f.currency} ${f.amount.toLocaleString()} / ${f.basis} · ${f.academicYear}${f.international ? ' · international' : ' · audience needs verification'}`
    : 'Tuition unavailable'
}
export function feeCoversIntake(year: string, intake?: string) {
  if (!intake) return true
  const y = Number(intake.slice(0, 4))
  return [
    String(y),
    ...[y].flatMap((s) => [
      `${s}/${s + 1}`,
      `${s}/${String(s + 1).slice(-2)}`,
      `${s}–${s + 1}`,
      `${s}-${s + 1}`,
    ]),
  ].includes(year)
}
