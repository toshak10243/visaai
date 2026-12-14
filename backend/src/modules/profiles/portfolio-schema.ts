import { BadRequestException } from '@nestjs/common';

export interface ProfileField {
  key: string;
  label: string;
  type:
    | 'text'
    | 'textarea'
    | 'number'
    | 'date'
    | 'select'
    | 'boolean'
    | 'multiselect';
  options?: string[];
  required?: boolean;
  max?: number;
  min?: number;
}
export interface ProfileSection {
  key: string;
  title: string;
  description: string;
  multiple: boolean;
  fields: ProfileField[];
}
const text = (key: string, label: string, required = false): ProfileField => ({
  key,
  label,
  type: 'text',
  required,
});
const select = (
  key: string,
  label: string,
  options: string[],
  required = false,
): ProfileField => ({ key, label, type: 'select', options, required });
const date = (key: string, label: string): ProfileField => ({
  key,
  label,
  type: 'date',
});
const num = (key: string, label: string, max = 9999999999): ProfileField => ({
  key,
  label,
  type: 'number',
  min: 0,
  max,
});
const bool = (key: string, label: string): ProfileField => ({
  key,
  label,
  type: 'boolean',
});
const note = (key: string, label: string): ProfileField => ({
  key,
  label,
  type: 'textarea',
});
export const MARKETS = [
  'Canada',
  'Ireland',
  'UAE',
  'Australia',
  'United Kingdom',
];
export const PROFILE_SECTIONS: ProfileSection[] = [
  {
    key: 'destinations',
    title: 'Welcome & destinations',
    description:
      'Choose a primary destination or keep exploring. Dubai is a city within the UAE.',
    multiple: false,
    fields: [
      select(
        'primaryCountry',
        'Primary destination',
        [...MARKETS, 'Undecided'],
        true,
      ),
      text('destinationCity', 'Preferred city or emirate'),
      {
        key: 'alternativeCountries',
        label: 'Alternative destinations',
        type: 'multiselect',
        options: MARKETS,
      },
    ],
  },
  {
    key: 'personal',
    title: 'Personal information',
    description:
      'Your account name, verified email and phone are managed securely in Account Settings. Do not enter passport or bank numbers here.',
    multiple: false,
    fields: [
      text('middleName', 'Middle name'),
      text('preferredName', 'Preferred name'),
      date('dateOfBirth', 'Date of birth (optional)'),
      text('nationality', 'Nationality', true),
      text('residenceCountry', 'Country of residence', true),
      text('stateProvince', 'State or province'),
      text('city', 'City', true),
      text('postalCode', 'Postal code'),
      text('address', 'Address (optional)'),
      select(
        'contactMethod',
        'Preferred contact method',
        ['Email', 'Phone'],
        true,
      ),
    ],
  },
  {
    key: 'education',
    title: 'Academic background',
    description:
      'Add relevant qualifications. Preserve the original grading scale; no grade conversion is performed.',
    multiple: true,
    fields: [
      select(
        'qualification',
        'Qualification',
        [
          'Secondary',
          'Higher secondary',
          'Diploma',
          'Bachelor',
          'Master',
          'Doctorate',
          'Other',
        ],
        true,
      ),
      text('institution', 'Institution', true),
      text('awardingBody', 'Board or university'),
      text('country', 'Country', true),
      text('programme', 'Course or programme', true),
      text('specialization', 'Specialization'),
      date('startDate', 'Start date'),
      date('endDate', 'Completion or expected completion date'),
      select('status', 'Status', ['Completed', 'Studying', 'Incomplete'], true),
      select(
        'gradingSystem',
        'Grading system',
        ['Percentage', 'CGPA', 'GPA', 'Letter', 'Other', 'Results pending'],
        true,
      ),
      num('score', 'Obtained score'),
      num('maximumScore', 'Maximum score or scale'),
      text('grade', 'Letter grade or original result'),
      num('backlogs', 'Backlogs', 100),
    ],
  },
  {
    key: 'language',
    title: 'English proficiency',
    description:
      'Record results, plans or alternative evidence. Acceptance is determined by official programme requirements in a later phase.',
    multiple: true,
    fields: [
      select(
        'testType',
        'Test',
        [
          'IELTS',
          'PTE',
          'TOEFL',
          'Duolingo',
          'Other',
          'Not taken',
          'Exemption',
        ],
        true,
      ),
      select(
        'status',
        'Result status',
        ['Completed', 'Planned', 'Not taken', 'Exemption'],
        true,
      ),
      date('testDate', 'Test date'),
      date('expectedDate', 'Expected test date'),
      num('overall', 'Overall score', 160),
      num('reading', 'Reading', 160),
      num('writing', 'Writing', 160),
      num('listening', 'Listening', 160),
      num('speaking', 'Speaking', 160),
      note('evidence', 'Alternative evidence or exemption explanation'),
    ],
  },
  {
    key: 'experience',
    title: 'Experience & study gaps',
    description:
      'Choose Fresher if applicable, or add employment, internships and gap explanations. A gap is not automatically a visa risk.',
    multiple: true,
    fields: [
      select(
        'type',
        'Record type',
        [
          'Fresher',
          'Full-time',
          'Part-time',
          'Internship',
          'Self-employed',
          'Other',
          'Study gap',
          'Employment gap',
        ],
        true,
      ),
      text('organization', 'Organization'),
      text('jobTitle', 'Job title'),
      text('location', 'Location'),
      date('startDate', 'Start date'),
      date('endDate', 'End date'),
      bool('current', 'Currently working'),
      note('responsibilities', 'Responsibilities or gap explanation'),
      text('skills', 'Relevant skills'),
    ],
  },
  {
    key: 'preferences',
    title: 'Study preferences',
    description:
      'Share your goals without needing a finalized university. These are planning inputs, not AI recommendations.',
    multiple: false,
    fields: [
      select(
        'qualificationLevel',
        'Desired qualification',
        ['Diploma', 'Bachelor', 'Master', 'Doctorate', 'Other', 'Undecided'],
        true,
      ),
      text('fieldOfStudy', 'Field of study', true),
      text('course', 'Preferred course'),
      text('specialization', 'Specialization'),
      text('intake', 'Preferred intake or undecided', true),
      num('studyYear', 'Intended study year', 2100),
      text('cities', 'Preferred cities'),
      text('universities', 'University preferences'),
      bool('flexible', 'Flexible about destinations and courses'),
      note('careerObjectives', 'Career objectives'),
    ],
  },
  {
    key: 'finances',
    title: 'Financial profile',
    description:
      'Preliminary budgets only. No bank account or transaction details are required. Amounts stay in the selected currency and are not converted.',
    multiple: false,
    fields: [
      select(
        'currency',
        'Currency',
        ['INR', 'CAD', 'EUR', 'AED', 'AUD', 'GBP', 'USD'],
        true,
      ),
      num('tuitionBudget', 'Tuition budget'),
      num('livingBudget', 'Living-expense budget'),
      num('overallBudget', 'Overall education budget'),
      select(
        'fundingSource',
        'Funding source',
        [
          'Self-funded',
          'Family-sponsored',
          'Education loan',
          'Scholarship',
          'Combination',
          'Undecided',
        ],
        true,
      ),
      text('sponsorRelationship', 'Sponsor relationship (optional)'),
      select('readiness', 'Funding readiness', [
        'Exploring',
        'Planned',
        'Available',
        'Undecided',
      ]),
    ],
  },
  {
    key: 'immigration',
    title: 'Immigration history & review',
    description:
      'Select No prior history if applicable. Refusals do not automatically determine eligibility. Do not include passport or application reference numbers.',
    multiple: true,
    fields: [
      select(
        'type',
        'History type',
        ['No prior history', 'Travel', 'Visa granted', 'Visa refused', 'Other'],
        true,
      ),
      text('country', 'Country'),
      date('eventDate', 'Date'),
      note('details', 'Relevant details or refusal explanation'),
      bool('reviewed', 'I have reviewed this history for accuracy'),
    ],
  },
];
export type ProfileRecord = Record<
  string,
  string | number | boolean | string[] | null
>;
export function normalizeRecords(
  section: ProfileSection,
  input: unknown,
): ProfileRecord[] {
  if (!Array.isArray(input) || input.length > (section.multiple ? 50 : 1))
    throw new BadRequestException('Invalid record count');
  const normalized = input.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item))
      throw new BadRequestException('Invalid profile record');
    const allowed = new Set(['id', ...section.fields.map((f) => f.key)]);
    if (Object.keys(item).some((k) => !allowed.has(k)))
      throw new BadRequestException('Unknown profile field');
    const result: ProfileRecord = {};
    for (const field of section.fields) {
      const value = item[field.key];
      if (value === undefined || value === null || value === '') {
        result[field.key] = null;
        continue;
      }
      if (field.type === 'multiselect') {
        if (
          !Array.isArray(value) ||
          value.length > 5 ||
          new Set(value).size !== value.length ||
          value.some(
            (v) => typeof v !== 'string' || !field.options?.includes(v),
          )
        )
          throw new BadRequestException('Invalid alternative destinations');
        result[field.key] = value;
        continue;
      }
      if (field.type === 'boolean') {
        if (typeof value !== 'boolean')
          throw new BadRequestException(field.label + ' must be yes or no');
        result[field.key] = value;
        continue;
      }
      if (field.type === 'number') {
        if (
          typeof value !== 'number' ||
          !Number.isFinite(value) ||
          value < (field.min ?? 0) ||
          value > (field.max ?? 9999999999) ||
          !Number.isSafeInteger(Math.round(value * 100))
        )
          throw new BadRequestException('Invalid ' + field.label);
        if (
          ['score', 'maximumScore'].includes(field.key) &&
          Math.abs(value * 1000000 - Math.round(value * 1000000)) > 0.0001
        )
          throw new BadRequestException(
            'Academic scores support at most six decimal places',
          );
        if (
          ['backlogs', 'studyYear'].includes(field.key) &&
          !Number.isInteger(value)
        )
          throw new BadRequestException(
            field.label + ' must be a whole number',
          );
        if (field.key === 'studyYear' && value < 2020)
          throw new BadRequestException('Invalid study year');
        if (
          section.key === 'finances' &&
          Math.abs(value * 100 - Math.round(value * 100)) > 0.0001
        )
          throw new BadRequestException(
            'Money supports at most two decimal places',
          );
        result[field.key] = value;
        continue;
      }
      if (
        typeof value !== 'string' ||
        value.length > (field.type === 'textarea' ? 3000 : 255)
      )
        throw new BadRequestException('Invalid ' + field.label);
      const v = value.trim();
      if (field.options && !field.options.includes(v))
        throw new BadRequestException('Invalid ' + field.label);
      if (
        field.type === 'date' &&
        (!/^\d{4}-\d{2}-\d{2}$/.test(v) ||
          Number.isNaN(Date.parse(v)) ||
          new Date(v).toISOString().slice(0, 10) !== v)
      )
        throw new BadRequestException('Invalid date');
      if (
        field.key === 'dateOfBirth' &&
        v >= new Date().toISOString().slice(0, 10)
      )
        throw new BadRequestException('Date of birth must be in the past');
      result[field.key] = v;
    }
    if (result.startDate && result.endDate && result.endDate < result.startDate)
      throw new BadRequestException('End date must follow start date');
    if (
      result.score != null &&
      result.maximumScore != null &&
      Number(result.score) > Number(result.maximumScore)
    )
      throw new BadRequestException('Score exceeds original scale');
    if (
      section.key === 'education' &&
      result.gradingSystem === 'Percentage' &&
      result.maximumScore != null &&
      Number(result.maximumScore) !== 100
    )
      throw new BadRequestException('Percentage must use a maximum of 100');
    if (section.key === 'language') {
      if (result.testType === 'Not taken' && result.status === 'Completed')
        throw new BadRequestException(
          'Choose an actual test for completed results',
        );
      const max = { IELTS: 9, PTE: 90, TOEFL: 120, Duolingo: 160 }[
        String(result.testType)
      ];
      for (const key of [
        'overall',
        'reading',
        'writing',
        'listening',
        'speaking',
      ]) {
        const bound =
          result.testType === 'TOEFL' && key !== 'overall' ? 30 : max;
        if (bound && result[key] != null && Number(result[key]) > bound)
          throw new BadRequestException('Score exceeds test-specific range');
        if (
          result.testType === 'IELTS' &&
          result[key] != null &&
          (Number(result[key]) * 2) % 1 !== 0
        )
          throw new BadRequestException(
            'IELTS scores use half-band increments',
          );
        if (result.status !== 'Completed') result[key] = null;
      }
    }
    if (
      typeof item.id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        item.id,
      )
    )
      throw new BadRequestException('A UUID v4 record id is required');
    result.id = item.id;
    return result;
  });
  if (
    section.key === 'experience' &&
    normalized.length > 1 &&
    normalized.some((r) => r.type === 'Fresher') &&
    normalized.some(
      (r) =>
        !['Fresher', 'Study gap', 'Employment gap'].includes(String(r.type)),
    )
  )
    throw new BadRequestException(
      'Choose either fresher status or employment records',
    );
  if (
    section.key === 'immigration' &&
    normalized.length > 1 &&
    normalized.some((r) => r.type === 'No prior history')
  )
    throw new BadRequestException(
      'No prior history cannot be combined with other immigration records',
    );
  return normalized;
}
export function portfolioCompletion(records: Record<string, ProfileRecord[]>) {
  const sections = PROFILE_SECTIONS.map((section) => {
    const items = records[section.key] || [];
    const missing: string[] = [];
    if (!items.length) missing.push('Add ' + section.title.toLowerCase());
    for (const item of items) {
      for (const field of section.fields.filter((f) => f.required))
        if (item[field.key] == null || item[field.key] === '')
          missing.push(field.label);
      if (
        section.key === 'education' &&
        item.status === 'Completed' &&
        item.gradingSystem !== 'Results pending'
      ) {
        if (
          ['CGPA', 'GPA', 'Percentage'].includes(String(item.gradingSystem)) &&
          (item.score == null || !(Number(item.maximumScore) > 0))
        )
          missing.push('Original score and maximum scale');
        if (
          ['Letter', 'Other'].includes(String(item.gradingSystem)) &&
          !item.grade
        )
          missing.push('Original result');
      }
      if (
        section.key === 'language' &&
        item.status === 'Completed' &&
        (!item.testDate || item.overall == null)
      )
        missing.push('Test date and overall score');
      if (
        section.key === 'language' &&
        item.status === 'Exemption' &&
        !item.evidence
      )
        missing.push('Exemption explanation');
      if (
        section.key === 'experience' &&
        item.type !== 'Fresher' &&
        (!item.startDate || !item.responsibilities)
      )
        missing.push('Experience dates and explanation');
      if (section.key === 'immigration' && item.reviewed !== true)
        missing.push('Confirm history accuracy');
      if (
        section.key === 'immigration' &&
        item.type !== 'No prior history' &&
        !item.country
      )
        missing.push('History country');
    }
    return {
      key: section.key,
      label: section.title,
      complete: missing.length === 0,
      missing: [...new Set(missing)],
    };
  });
  return {
    percentage: Math.round(
      (sections.filter((s) => s.complete).length / sections.length) * 100,
    ),
    sections,
  };
}
