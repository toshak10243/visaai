import { StudentProfile } from './entities/profile.entity'

export const COUNTRY_NAMES: Record<string, string> = {
  CA: 'Canada', Canada: 'Canada', DE: 'Germany', Germany: 'Germany', IE: 'Ireland', Ireland: 'Ireland',
  AE: 'UAE', UAE: 'UAE', GB: 'United Kingdom', 'United Kingdom': 'United Kingdom', UK: 'United Kingdom', USA: 'USA', AU: 'Australia', Australia: 'Australia', NZ: 'New Zealand', 'New Zealand': 'New Zealand',
}

const hasText = (value: unknown) => typeof value === 'string' && value.trim().length > 0
const hasNumber = (value: unknown) => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))

// Profile completeness describes supplied information, not visa eligibility.
// Documents and photos never increase this score.
export function profileCompletion(profile: Partial<StudentProfile>) {
  const groups = [
    { key: 'destination', label: 'Study plans', checks: [
      [Boolean(COUNTRY_NAMES[profile.targetCountry || '']), 'Target country', 10],
      [hasText(profile.targetCourse), 'Target course', 10],
    ] },
    { key: 'academics', label: 'Academics', checks: [
      [hasText(profile.degreeName), 'Qualification', 5], [hasText(profile.institutionName), 'Institution', 5],
      [hasNumber(profile.graduationYear), 'Graduation year', 5], [hasNumber(profile.gpaOrPercentage), 'Academic score', 5],
    ] },
    { key: 'english', label: 'English test', checks: [
      [hasText(profile.englishTestType), 'English test type or plan', 5], [Boolean(profile.testDate), 'Test date or planned date', 5],
      [profile.englishTestType === 'Not_Taken' ? Boolean(profile.testDate) : hasNumber(profile.englishScore), 'Test score or planned test', 10],
    ] },
    { key: 'finances', label: 'Funding', checks: [
      [Number(profile.annualBudgetInr) > 0, 'Annual budget', 10], [hasText(profile.sourceOfFunds), 'Source of funds', 10],
    ] },
    { key: 'history', label: 'Goals and history', checks: [
      [hasText(profile.careerGoals) && profile.careerGoals!.trim().length >= 10, 'Career goals (at least 10 characters)', 10],
      [profile.historyReviewed === true && (!profile.hasPriorRefusal || hasText(profile.priorRefusalDetails)) &&
        (!profile.hasAcademicGap || Number(profile.academicGapMonths) > 0), 'Confirm travel, refusal and gap history', 10],
    ] },
  ]
  const sections = groups.map(group => ({
    key: group.key, label: group.label,
    score: group.checks.reduce((total, [passed, , weight]) => total + (passed ? Number(weight) : 0), 0),
    missing: group.checks.filter(([passed]) => !passed).map(([, label]) => String(label)),
  }))
  const percentage = sections.reduce((total, section) => total + section.score, 0)
  return { percentage, sections, canUsePreparationTools: percentage >= 80 }
}
