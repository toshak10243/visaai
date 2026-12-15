export const eligibilityCountries = {
  CA: 'Canada',
  AU: 'Australia',
  DE: 'Germany (historical)',
} as const
export type EligibilityCountry = keyof typeof eligibilityCountries
export interface EnglishCriterion {
  type: 'IELTS' | 'TOEFL' | 'PTE' | 'Duolingo'
  minimumScore: number
  maximumAgeMonths: number
  sections?: { reading?: number; writing?: number; listening?: number; speaking?: number }
}
export interface RuleCriteria {
  acceptedQualifications: string[]
  gradingScale: 'percentage' | '10_point' | '4_point'
  minimumAcademicScore: number
  englishTests: EnglishCriterion[]
  annualTuitionInr: number
  annualLivingInr: number
  otherAnnualCostsInr: number
  budgetExplanation: string
  additionalRequirements: string[]
}
export interface EligibilityRule {
  id: string
  country: EligibilityCountry
  institution: string
  programme: string
  intakeDate: string
  version: number
  state: 'draft' | 'published' | 'retired'
  criteria: RuleCriteria
  sources: { url: string; description: string }[]
  verifiedOn: string
  validUntil: string
  publishedAt: string | null
  createdAt: string
}
export interface RulePage {
  items: EligibilityRule[]
  total: number
  page: number
  pageSize: number
}
export interface Assessment {
  id: string
  country: EligibilityCountry
  createdAt: string
  ruleSnapshot: EligibilityRule | null
  profileSnapshot: Record<string, unknown>
  result: {
    outcome: 'rules_pending' | 'requirements_met' | 'gaps_found' | 'more_information_needed'
    reason?: string
    checks: {
      key: string
      status: 'met' | 'gap' | 'missing' | 'manual'
      reason: string
      nextAction: string
    }[]
    annualCostInr: number | null
    disclaimer: string
    assessedAt: string
  }
}
export const outcomeLabels = {
  rules_pending: 'Verified rules/data pending',
  requirements_met: 'Configured requirements met',
  gaps_found: 'Gaps found',
  more_information_needed: 'More information needed',
}
