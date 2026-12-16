import { BadRequestException } from '@nestjs/common';
export const DESTINATIONS = {
  CA: 'Canada',
  IE: 'Ireland',
  AE: 'UAE (Dubai)',
  AU: 'Australia',
  GB: 'United Kingdom',
};
export const RECOMMENDATION_ENGINE_VERSION = 'discovery-1.2.0';
export type Destination = keyof typeof DESTINATIONS;
export type Check = {
  key: string;
  status: 'met' | 'unmet' | 'missing' | 'unavailable' | 'manual';
  reason: string;
  source?: string;
};
export type Requirement = {
  key: string;
  label: string;
  field: 'qualification' | 'grade' | 'subject' | 'workMonths' | 'manual';
  minimum?: number;
  scale?: string;
  accepted?: string[];
  source: string;
};
export type EnglishRequirement = {
  test: string;
  overall: number;
  sections?: Record<string, number>;
  validityMonths?: number;
  source: string;
};
export interface ProgrammeFacts {
  title: string;
  level: 'undergraduate' | 'postgraduate' | 'doctoral';
  subject: string;
  specialization?: string;
  qualification?: string;
  mode?: string;
  durationMonths?: number;
  overview?: string;
  programmeUrl: string;
  applyUrl?: string;
  verifiedOn: string;
  staleAfterDays: number;
  requirements: Requirement[];
  english: EnglishRequirement[];
  requirementsComplete: boolean;
  admissionNotes?: {
    kind:
      | 'alternative_pathway'
      | 'country_equivalence'
      | 'english_waiver'
      | 'conditional_admission';
    label: string;
    source: string;
  }[];
  tuitionOptions?: {
    intake: string;
    fee: NonNullable<ProgrammeFacts['tuition']>;
  }[];
  durationOptions?: { intake: string; months: number; source: string }[];
  tuition?: {
    amount: number;
    currency: string;
    basis: 'annual' | 'programme' | 'credit';
    academicYear: string;
    international: boolean;
    source: string;
  };
  living?: {
    amount: number;
    currency: string;
    basis: 'annual' | 'programme';
    source: string;
    estimated: boolean;
  };
  applicationFee?: { amount: number; currency: string; source: string };
  mandatoryFees?: {
    label: string;
    amount: number;
    currency: string;
    basis: 'annual' | 'programme';
    source: string;
  }[];
  intakes: { month: string; deadline?: string; source: string }[];
  documents?: string[];
  scholarships?: {
    name: string;
    benefit: string;
    criteria: string;
    deadline?: string;
    separateApplication: boolean;
    source: string;
  }[];
  sources: { url: string; note: string; retrievedOn: string }[];
}
export interface Preferences {
  destinations: Destination[];
  level?: string;
  subject?: string;
  specialization?: string;
  qualification?: string;
  intake?: string;
  tuitionBudget?: number;
  totalBudget?: number;
  currency: string;
  budgetBasis: 'annual' | 'programme';
  maxDurationMonths?: number;
  city?: string;
  scholarshipInterest?: boolean;
  careerGoals?: string;
}
export const DEFAULT_WEIGHTS = {
  academic: 30,
  relevance: 25,
  budget: 20,
  english: 10,
  destination: 10,
  timing: 5,
};
export const TAXONOMY: Record<string, string[]> = {
  computing: [
    'computer science',
    'computing',
    'information technology',
    'software engineering',
    'artificial intelligence',
    'data science',
    'cybersecurity',
    'cyber security',
  ],
  business: [
    'business',
    'mba',
    'management',
    'finance',
    'accounting',
    'marketing',
  ],
  engineering: ['engineering', 'mechanical', 'electrical', 'civil'],
  health: ['health', 'nursing', 'medicine', 'public health'],
  bioscience: [
    'biology',
    'biotechnology',
    'biomedical science',
    'life science',
  ],
  hospitality: ['hospitality', 'tourism', 'hotel management'],
};
export const normal = (s: unknown) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export function feeAcademicYears(intake: string): string[] {
  const y = Number(intake.slice(0, 4));
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(intake)) return [];
  // A terminal academic-year label alone does not establish an intake price.
  // Do not extend 2027/28 prices to a 2028 intake without explicit source modelling.
  const spans = [y].flatMap((start) => [
    `${start}/${start + 1}`,
    `${start}/${String(start + 1).slice(-2)}`,
    `${start}–${start + 1}`,
    `${start}-${start + 1}`,
  ]);
  return [String(y), ...spans];
}
export function subjectTerms(s: string) {
  const n = normal(s);
  return [
    ...new Set([
      n,
      ...Object.entries(TAXONOMY)
        .filter(([k, v]) => k === n || v.some((t) => n.includes(t)))
        .flatMap(([, v]) => v),
    ]),
  ].filter(Boolean);
}
export function safeLink(value: string) {
  try {
    const u = new URL(value);
    if (
      u.protocol !== 'https:' ||
      u.username ||
      u.password ||
      !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) ||
      /(^|\.)(localhost|local|internal|test|example|invalid)$/i.test(u.hostname)
    )
      throw new Error();
    return value;
  } catch {
    throw new BadRequestException('Use an official public HTTPS source URL');
  }
}
const string = (v: unknown, max = 500) =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const day = (v: unknown) =>
  typeof v === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const finite = (v: unknown, max = 1e9) =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
export function validatePreferences(input: unknown): Preferences {
  const p = input as Preferences;
  const keys = [
    'destinations',
    'level',
    'subject',
    'specialization',
    'qualification',
    'intake',
    'tuitionBudget',
    'totalBudget',
    'currency',
    'budgetBasis',
    'maxDurationMonths',
    'city',
    'scholarshipInterest',
    'careerGoals',
  ];
  if (
    !p ||
    typeof p !== 'object' ||
    Object.keys(p).some((k) => !keys.includes(k)) ||
    !Array.isArray(p.destinations) ||
    p.destinations.length > 5 ||
    new Set(p.destinations).size !== p.destinations.length ||
    p.destinations.some((c) => !Object.hasOwn(DESTINATIONS, c)) ||
    !/^[A-Z]{3}$/.test(p.currency || '') ||
    !['annual', 'programme'].includes(p.budgetBasis)
  )
    throw new BadRequestException('Invalid recommendation preferences');
  if (
    p.level &&
    !['undergraduate', 'postgraduate', 'doctoral'].includes(p.level)
  )
    throw new BadRequestException('Invalid study level');
  for (const k of [
    'subject',
    'specialization',
    'qualification',
    'city',
    'careerGoals',
  ] as const)
    if (p[k] !== undefined && !string(p[k], k === 'careerGoals' ? 2000 : 150))
      throw new BadRequestException('Invalid preference text');
  for (const k of [
    'tuitionBudget',
    'totalBudget',
    'maxDurationMonths',
  ] as const)
    if (
      p[k] !== undefined &&
      !finite(p[k], k === 'maxDurationMonths' ? 120 : 1e9)
    )
      throw new BadRequestException('Invalid preference amount');
  if (p.intake && !/^\d{4}-(0[1-9]|1[0-2])$/.test(p.intake))
    throw new BadRequestException('Intake must be YYYY-MM');
  if (
    p.scholarshipInterest !== undefined &&
    typeof p.scholarshipInterest !== 'boolean'
  )
    throw new BadRequestException('Invalid scholarship preference');
  return p;
}
function validateFactsInner(input: unknown): ProgrammeFacts {
  const p = input as ProgrammeFacts;
  const allowed = [
    'title',
    'level',
    'subject',
    'specialization',
    'qualification',
    'mode',
    'durationMonths',
    'overview',
    'programmeUrl',
    'applyUrl',
    'verifiedOn',
    'staleAfterDays',
    'requirements',
    'english',
    'requirementsComplete',
    'admissionNotes',
    'tuitionOptions',
    'durationOptions',
    'tuition',
    'living',
    'applicationFee',
    'mandatoryFees',
    'intakes',
    'documents',
    'scholarships',
    'sources',
  ];
  if (
    !p ||
    typeof p !== 'object' ||
    Object.keys(p).some((k) => !allowed.includes(k)) ||
    !string(p.title, 200) ||
    !string(p.subject, 150) ||
    !['undergraduate', 'postgraduate', 'doctoral'].includes(p.level) ||
    !day(p.verifiedOn) ||
    p.verifiedOn > new Date().toISOString().slice(0, 10) ||
    !Number.isInteger(p.staleAfterDays) ||
    p.staleAfterDays < 1 ||
    p.staleAfterDays > 366 ||
    typeof p.requirementsComplete !== 'boolean'
  )
    throw new BadRequestException('Invalid programme metadata');
  for (const k of [
    'specialization',
    'qualification',
    'mode',
    'overview',
  ] as const)
    if (p[k] !== undefined && !string(p[k], k === 'overview' ? 4000 : 200))
      throw new BadRequestException('Invalid programme text');
  if (
    p.durationMonths !== undefined &&
    (!finite(p.durationMonths, 120) || p.durationMonths === 0)
  )
    throw new BadRequestException('Invalid duration');
  safeLink(p.programmeUrl);
  if (p.applyUrl) safeLink(p.applyUrl);
  if (!Array.isArray(p.sources) || !p.sources.length || p.sources.length > 20)
    throw new BadRequestException('Programme sources required');
  p.sources.forEach((s) => {
    safeLink(s.url);
    if (
      !string(s.note, 2000) ||
      !day(s.retrievedOn) ||
      s.retrievedOn > p.verifiedOn
    )
      throw new BadRequestException('Invalid source evidence');
  });
  const source = (s: string) => {
    safeLink(s);
    if (!p.sources.some((x) => x.url === s))
      throw new BadRequestException('Each fact must reference a listed source');
  };
  source(p.programmeUrl);
  if (p.admissionNotes !== undefined) {
    if (!Array.isArray(p.admissionNotes) || p.admissionNotes.length > 20)
      throw new BadRequestException('Invalid admission notes');
    for (const n of p.admissionNotes) {
      if (
        !n ||
        typeof n !== 'object' ||
        ![
          'alternative_pathway',
          'country_equivalence',
          'english_waiver',
          'conditional_admission',
        ].includes(n.kind) ||
        !string(n.label, 1500)
      )
        throw new BadRequestException('Invalid admission note');
      source(n.source);
    }
  }
  if (p.tuitionOptions !== undefined) {
    if (
      !Array.isArray(p.tuitionOptions) ||
      p.tuitionOptions.length > 24 ||
      p.tuitionOptions.some((o) => !o || typeof o !== 'object') ||
      new Set(p.tuitionOptions.map((o) => o.intake)).size !==
        p.tuitionOptions.length
    )
      throw new BadRequestException('Invalid intake fees');
    for (const o of p.tuitionOptions) {
      if (
        !/^\d{4}-(0[1-9]|1[0-2])$/.test(o.intake) ||
        !Array.isArray(p.intakes) ||
        !p.intakes.some((i) => i?.month === o.intake) ||
        !o.fee ||
        !['annual', 'programme', 'credit'].includes(o.fee.basis) ||
        !string(o.fee.academicYear, 40) ||
        typeof o.fee.international !== 'boolean'
      )
        throw new BadRequestException(
          'Intake fees require explicit audience/year/period',
        );
    }
  }
  if (p.durationOptions !== undefined) {
    if (
      !Array.isArray(p.durationOptions) ||
      p.durationOptions.length > 24 ||
      p.durationOptions.some((o) => !o || typeof o !== 'object') ||
      new Set(p.durationOptions.map((o) => o.intake)).size !==
        p.durationOptions.length
    )
      throw new BadRequestException('Invalid intake durations');
    for (const o of p.durationOptions) {
      if (
        !/^\d{4}-(0[1-9]|1[0-2])$/.test(o.intake) ||
        !Array.isArray(p.intakes) ||
        !p.intakes.some((i) => i?.month === o.intake) ||
        !finite(o.months, 120) ||
        !o.months
      )
        throw new BadRequestException('Invalid intake duration');
      source(o.source);
    }
  }
  if (
    !Array.isArray(p.requirements) ||
    p.requirements.length > 30 ||
    new Set(p.requirements.map((r) => r.key)).size !== p.requirements.length
  )
    throw new BadRequestException('Invalid requirements');
  p.requirements.forEach((r) => {
    if (
      !string(r.key, 80) ||
      !string(r.label, 1000) ||
      !['qualification', 'grade', 'subject', 'workMonths', 'manual'].includes(
        r.field,
      )
    )
      throw new BadRequestException('Invalid requirement');
    source(r.source);
    if (r.minimum !== undefined && !finite(r.minimum, 100000))
      throw new BadRequestException('Invalid requirement minimum');
    if (
      r.accepted !== undefined &&
      (!Array.isArray(r.accepted) ||
        r.accepted.length > 30 ||
        r.accepted.some((a) => !string(a, 150)))
    )
      throw new BadRequestException('Invalid accepted labels');
    if (
      r.field === 'grade' &&
      (!string(r.scale, 50) || r.minimum === undefined)
    )
      throw new BadRequestException(
        'Grade requires explicit scale and minimum',
      );
    if (['qualification', 'subject'].includes(r.field) && !r.accepted?.length)
      throw new BadRequestException('Requirement needs accepted labels');
  });
  if (!Array.isArray(p.english) || p.english.length > 10)
    throw new BadRequestException('Invalid English requirements');
  p.english.forEach((e) => {
    source(e.source);
    if (
      !string(e.test, 60) ||
      !finite(e.overall, 200) ||
      (e.validityMonths !== undefined &&
        (!finite(e.validityMonths, 120) || e.validityMonths === 0))
    )
      throw new BadRequestException('Invalid English minimum');
    if (
      e.sections &&
      (Object.keys(e.sections).some(
        (k) => !['reading', 'writing', 'speaking', 'listening'].includes(k),
      ) ||
        Object.values(e.sections).some((v) => !finite(v, 200)))
    )
      throw new BadRequestException('Invalid English sections');
  });
  for (const f of [
    p.tuition,
    ...(p.tuitionOptions || []).map((o) => o.fee),
    p.living,
    p.applicationFee,
    ...(p.mandatoryFees || []),
  ])
    if (f) {
      if (!finite(f.amount) || !/^[A-Z]{3}$/.test(f.currency))
        throw new BadRequestException('Invalid fee');
      source(f.source);
    }
  if (
    p.tuition &&
    (!['annual', 'programme', 'credit'].includes(p.tuition.basis) ||
      !string(p.tuition.academicYear, 40) ||
      typeof p.tuition.international !== 'boolean')
  )
    throw new BadRequestException(
      'Tuition requires currency, period and audience',
    );
  if (
    p.living &&
    (!['annual', 'programme'].includes(p.living.basis) ||
      typeof p.living.estimated !== 'boolean')
  )
    throw new BadRequestException('Invalid living cost basis');
  if (!Array.isArray(p.intakes) || p.intakes.length > 24)
    throw new BadRequestException('Invalid intakes');
  p.intakes.forEach((i) => {
    source(i.source);
    if (
      !/^\d{4}-(0[1-9]|1[0-2])$/.test(i.month) ||
      (i.deadline && !day(i.deadline))
    )
      throw new BadRequestException('Invalid intake/deadline');
  });
  if (
    p.documents &&
    (!Array.isArray(p.documents) ||
      p.documents.length > 30 ||
      p.documents.some((d) => !string(d, 300)))
  )
    throw new BadRequestException('Invalid document list');
  if (
    p.scholarships &&
    (!Array.isArray(p.scholarships) || p.scholarships.length > 20)
  )
    throw new BadRequestException('Invalid scholarships');
  p.scholarships?.forEach((s) => {
    source(s.source);
    if (
      !string(s.name, 200) ||
      !string(s.benefit, 1000) ||
      !string(s.criteria, 2000) ||
      typeof s.separateApplication !== 'boolean' ||
      (s.deadline && !day(s.deadline))
    )
      throw new BadRequestException('Invalid scholarship');
  });
  if (Buffer.byteLength(JSON.stringify(p)) > 60000)
    throw new BadRequestException('Programme record too large');
  return p;
}
export function validateFacts(input: unknown): ProgrammeFacts {
  try {
    return validateFactsInner(input);
  } catch (e) {
    if (e instanceof BadRequestException) throw e;
    throw new BadRequestException('Invalid programme structure');
  }
}
