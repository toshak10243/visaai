export interface WorkExperience { company: string; role: string; durationMonths: number; description: string }
export interface CompletionSection { key: string; label: string; score: number; missing: string[] }
export interface StudentProfile {
  id: string; userId: string; targetCountry: string; targetUniversity: string | null; targetCourse: string | null
  courseStartDate: string | null; courseEndDate: string | null
  degreeName: string | null; major: string | null; institutionName: string | null
  graduationYear: number | null; gpaOrPercentage: number | null; gradingScale: string
  englishTestType: string | null; englishScore: number | null; testDate: string | null
  englishSectionScores: { reading?: number; writing?: number; listening?: number; speaking?: number } | null
  annualBudgetInr: number; sourceOfFunds: string; careerGoals: string | null; workExperience: WorkExperience[] | null
  hasPriorRefusal: boolean; priorRefusalDetails: string | null; travelHistoryCount: number
  hasAcademicGap: boolean; academicGapMonths: number; historyReviewed: boolean
  avatarUrl: string | null; onboardingStep: number; onboardingCompletedAt: string | null; updatedAt: string
  profileCompletionPercentage: number
  completion: { percentage: number; canUsePreparationTools: boolean; sections: CompletionSection[] }
}
export const PLAN_NAMES: Record<string,string> = { free: 'Free account', starter: 'Plan A', pro: 'Plan B', premium: 'Plan B' }
export function assetUrl(path: string) {
  const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1'
  return new URL(path, base.startsWith('http') ? new URL(base).origin : window.location.origin).href
}
