import { profileCompletion } from './profile-completion'

describe('Profile completeness', () => {
  it('does not award completion for defaults, photos or uploads', () => {
    expect(profileCompletion({}).percentage).toBe(0)
    expect(profileCompletion({ avatarUrl: '/photo.jpg', hasPriorRefusal: false, hasAcademicGap: false, travelHistoryCount: 0 }).percentage).toBe(0)
  })
  it('does not count an unconfirmed or incomplete refusal/gap history', () => {
    expect(profileCompletion({ historyReviewed: false }).percentage).toBe(0)
    expect(profileCompletion({ historyReviewed: true, hasPriorRefusal: true }).percentage).toBe(0)
    expect(profileCompletion({ historyReviewed: true, hasAcademicGap: true, academicGapMonths: 0 }).percentage).toBe(0)
    expect(profileCompletion({ historyReviewed: true, hasPriorRefusal: true, priorRefusalDetails: 'Prior refusal details supplied' }).percentage).toBe(10)
  })
  it('accepts a planned English test without manufacturing a test score', () => {
    const result = profileCompletion({ englishTestType: 'Not_Taken', testDate: new Date('2027-01-01') })
    expect(result.sections.find(s => s.key === 'english')?.score).toBe(20)
    expect(profileCompletion({ englishTestType: 'IELTS', englishScore: 0, testDate: new Date('2026-01-01') }).sections.find(s => s.key === 'english')?.score).toBe(20)
  })
  it('is deterministic and lowers the score when supplied information is removed', () => {
    const profile = { targetCountry: 'Canada', targetCourse: 'MBA' }
    expect(profileCompletion(profile).percentage).toBe(20)
    expect(profileCompletion(profile).percentage).toBe(20)
    expect(profileCompletion({ ...profile, targetCourse: null }).percentage).toBe(10)
  })
})
