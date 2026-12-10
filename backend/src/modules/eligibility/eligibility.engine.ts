import type { EligibilityCriteria } from './eligibility.entity';

export interface EligibilityCheck {
  key: string;
  status: 'met' | 'gap' | 'missing' | 'manual';
  reason: string;
  nextAction: string;
}
export const ELIGIBILITY_DISCLAIMER =
  'Preliminary comparison against the selected programme rule version only. Self-reported profile information is not verified evidence. This does not guarantee admission, document authenticity or a visa.';
const text = (value: unknown) =>
  typeof value === 'string'
    ? value.trim().toLowerCase().replace(/\s+/g, ' ')
    : '';
const number = (value: unknown) =>
  value === null || value === undefined || value === ''
    ? null
    : Number.isFinite(Number(value))
      ? Number(value)
      : null;

export function assessProfile(
  profile: Record<string, unknown>,
  criteria: EligibilityCriteria,
  today = new Date(),
) {
  const checks: EligibilityCheck[] = [];
  const add = (
    key: string,
    status: EligibilityCheck['status'],
    reason: string,
    nextAction = 'No action for this configured check.',
  ) => checks.push({ key, status, reason, nextAction });
  if (!text(profile.degreeName))
    add(
      'qualification',
      'missing',
      'Highest qualification has not been provided.',
      'Add your highest completed qualification to your profile.',
    );
  else if (
    !criteria.acceptedQualifications.some(
      (q) => text(q) === text(profile.degreeName),
    )
  )
    add(
      'qualification',
      'gap',
      'Your saved qualification is not listed in this programme rule.',
      'Ask a consultant to check equivalent qualifications; no equivalence is inferred automatically.',
    );
  else
    add(
      'qualification',
      'met',
      'Your qualification label matches this rule’s accepted list.',
    );
  const score = number(profile.gpaOrPercentage);
  if (score === null)
    add(
      'academics',
      'missing',
      'Academic score is missing.',
      'Add your academic score and its grading scale.',
    );
  else if (profile.gradingScale !== criteria.gradingScale)
    add(
      'academics',
      'missing',
      'Profile and rule use different grading scales.',
      'Get a verified conversion or choose a rule using the same scale. The engine will not convert marks automatically.',
    );
  else if (score < criteria.minimumAcademicScore)
    add(
      'academics',
      'gap',
      `Saved academic score ${score} is below the configured minimum ${criteria.minimumAcademicScore} (${criteria.gradingScale}).`,
      'Discuss alternative programmes or confirm the score with a consultant.',
    );
  else
    add(
      'academics',
      'met',
      `Saved score meets the configured academic minimum on the same grading scale (${criteria.gradingScale}).`,
    );
  const test = criteria.englishTests.find(
    (t) => t.type === profile.englishTestType,
  );
  if (!profile.englishTestType || profile.englishTestType === 'Not_Taken')
    add(
      'english_test',
      'missing',
      'No completed English test is saved.',
      'Add the test type, date and score; waivers require consultant review.',
    );
  else if (!test)
    add(
      'english_test',
      'gap',
      'The saved English test is not in this rule’s accepted test list.',
      'Check accepted tests or waiver options with the institution; a waiver is not assumed.',
    );
  else {
    const englishScore = number(profile.englishScore);
    if (englishScore === null)
      add(
        'english_score',
        'missing',
        'English overall score is missing.',
        'Add your overall test score.',
      );
    else if (englishScore < test.minimumScore)
      add(
        'english_score',
        'gap',
        `Overall ${test.type} score is below this rule’s minimum ${test.minimumScore}.`,
        'Review language preparation or institution-approved alternatives.',
      );
    else
      add(
        'english_score',
        'met',
        `Overall ${test.type} score meets the configured minimum.`,
      );
    const savedDate =
      profile.testDate instanceof Date
        ? profile.testDate.toISOString().slice(0, 10)
        : typeof profile.testDate === 'string'
          ? profile.testDate.slice(0, 10)
          : '';
    const date = new Date(savedDate + 'T00:00:00Z'),
      current = new Date(today.toISOString().slice(0, 10) + 'T00:00:00Z');
    if (
      !savedDate ||
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== savedDate ||
      date > current
    )
      add(
        'english_validity',
        'missing',
        'A valid completed test date is needed.',
        'Confirm the actual date on your test report.',
      );
    else {
      const month = date.getUTCMonth() + test.maximumAgeMonths;
      const lastDay = new Date(
        Date.UTC(date.getUTCFullYear(), month + 1, 0),
      ).getUTCDate();
      const expiry = new Date(
        Date.UTC(
          date.getUTCFullYear(),
          month,
          Math.min(date.getUTCDate(), lastDay),
        ),
      );
      if (current > expiry)
        add(
          'english_validity',
          'gap',
          `The test exceeds this rule’s maximum age of ${test.maximumAgeMonths} months.`,
          'Check whether a new test or institution-confirmed exception is needed.',
        );
      else
        add(
          'english_validity',
          'met',
          `Test age is within the rule’s ${test.maximumAgeMonths}-month window as of this assessment. Intake-date requirements still need review.`,
        );
    }
    for (const [section, minimum] of Object.entries(test.sections || {})) {
      const actual = number(
        (profile.englishSectionScores as Record<string, unknown> | null)?.[
          section
        ],
      );
      if (actual === null)
        add(
          'english_' + section,
          'missing',
          `${section} section score is missing.`,
          `Add your ${section} score from the test report.`,
        );
      else if (actual < minimum)
        add(
          'english_' + section,
          'gap',
          `${section} score is below the configured minimum ${minimum}.`,
          'Review this section requirement with a consultant.',
        );
      else
        add(
          'english_' + section,
          'met',
          `${section} score meets the configured minimum.`,
        );
    }
  }
  const annualCostInr =
    criteria.annualTuitionInr +
    criteria.annualLivingInr +
    criteria.otherAnnualCostsInr;
  const budget = number(profile.annualBudgetInr);
  if (budget === null || budget <= 0)
    add(
      'annual_budget',
      'missing',
      'Annual planning budget has not been provided.',
      'Enter your annual budget in INR. A budget is not evidence of available funds.',
    );
  else if (Math.round(budget * 100) < Math.round(annualCostInr * 100))
    add(
      'annual_budget',
      'gap',
      `Saved annual budget is below the supplied annual cost estimate of INR ${annualCostInr}.`,
      'Review tuition, living costs, conversion assumptions and funding with a consultant.',
    );
  else
    add(
      'annual_budget',
      'met',
      `Saved annual budget covers the supplied INR ${annualCostInr} planning estimate. This is not a proof-of-funds assessment.`,
    );
  for (const [index, requirement] of criteria.additionalRequirements.entries())
    add(
      'manual_' + index,
      'manual',
      requirement,
      'Consultant/institution confirmation is required; this criterion is not automatically assessed.',
    );
  const outcome = checks.some((c) => c.status === 'gap')
    ? 'gaps_found'
    : checks.some((c) => c.status === 'missing' || c.status === 'manual')
      ? 'more_information_needed'
      : 'requirements_met';
  return {
    outcome,
    checks,
    annualCostInr,
    disclaimer: ELIGIBILITY_DISCLAIMER,
    assessedAt: today.toISOString(),
  };
}

export function profileForAssessment(profile: Record<string, unknown>) {
  return Object.fromEntries(
    [
      'degreeName',
      'gpaOrPercentage',
      'gradingScale',
      'englishTestType',
      'englishScore',
      'englishSectionScores',
      'testDate',
      'annualBudgetInr',
      'targetCountry',
      'targetUniversity',
      'targetCourse',
      'courseStartDate',
    ].map((key) => [key, profile[key] ?? null]),
  );
}
