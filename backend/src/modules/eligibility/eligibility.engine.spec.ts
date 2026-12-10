import { assessProfile, profileForAssessment } from './eligibility.engine';
import type { EligibilityCriteria } from './eligibility.entity';
const criteria: EligibilityCriteria = {
  acceptedQualifications: ['Fictional degree'],
  gradingScale: 'percentage',
  minimumAcademicScore: 60,
  englishTests: [
    {
      type: 'IELTS',
      minimumScore: 6,
      maximumAgeMonths: 24,
      sections: { writing: 6 },
    },
  ],
  annualTuitionInr: 100,
  annualLivingInr: 50,
  otherAnnualCostsInr: 10,
  budgetExplanation: 'Synthetic test costs only',
  additionalRequirements: [],
};
const profile = {
  degreeName: 'Fictional degree',
  gpaOrPercentage: 60,
  gradingScale: 'percentage',
  englishTestType: 'IELTS',
  englishScore: 6,
  testDate: '2026-01-01',
  englishSectionScores: { writing: 6 },
  annualBudgetInr: 160,
};
const now = new Date('2026-12-10T12:00:00Z');
const run = (changes: Record<string, unknown> = {}, rules = criteria) =>
  assessProfile({ ...profile, ...changes }, rules, now);
describe('preliminary comparison (fictional rules only)', () => {
  it('accepts exact boundaries', () =>
    expect(run().outcome).toBe('requirements_met'));
  it.each([
    { gpaOrPercentage: 59 },
    { englishScore: 5.5 },
    { annualBudgetInr: 159 },
    { englishSectionScores: { writing: 5 } },
    { degreeName: 'Other degree' },
    { englishTestType: 'PTE' },
    { testDate: '2020-01-01' },
  ])('reports a configured gap for %j', (changes) =>
    expect(run(changes).outcome).toBe('gaps_found'),
  );
  it.each([
    { gpaOrPercentage: null },
    { degreeName: '' },
    { gradingScale: '4_point' },
    { englishScore: null },
    { testDate: '2026-02-30' },
    { testDate: '2027-01-01' },
    { englishSectionScores: {} },
    { annualBudgetInr: 0 },
  ])('requires information for %j', (changes) =>
    expect(run(changes).outcome).toBe('more_information_needed'),
  );
  it('never treats manual requirements as met', () =>
    expect(
      run(
        {},
        {
          ...criteria,
          additionalRequirements: ['Institution equivalence review'],
        },
      ).outcome,
    ).toBe('more_information_needed'));
  it('keeps gaps visible alongside missing data', () =>
    expect(run({ gpaOrPercentage: 20, annualBudgetInr: null }).outcome).toBe(
      'gaps_found',
    ));
  it('handles calendar month end without rollover', () => {
    const c = {
      ...criteria,
      englishTests: [
        { type: 'IELTS' as const, minimumScore: 6, maximumAgeMonths: 1 },
      ],
    };
    expect(
      assessProfile(
        { ...profile, testDate: '2026-01-31' },
        c,
        new Date('2026-02-28'),
      ).outcome,
    ).toBe('requirements_met');
    expect(
      assessProfile(
        { ...profile, testDate: '2026-01-31' },
        c,
        new Date('2026-03-01'),
      ).outcome,
    ).toBe('gaps_found');
  });
  it('does not copy unrelated personal data into assessment snapshots', () =>
    expect(
      profileForAssessment({
        ...profile,
        passportNumber: 'private',
        email: 'private',
      }),
    ).not.toHaveProperty('passportNumber'));
});
