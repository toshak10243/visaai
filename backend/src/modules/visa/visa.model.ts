import { BadRequestException } from '@nestjs/common';
import { isUUID } from 'class-validator';
export const VISA_COUNTRIES = {
  CA: 'Canada',
  IE: 'Ireland',
  AE: 'UAE / Dubai',
  AU: 'Australia',
  GB: 'United Kingdom',
};
export const VISA_VERSION = 'visa-preparation-1.0.0';
export const CURRENCIES = ['INR', 'CAD', 'EUR', 'AED', 'AUD', 'GBP'];
export type Status =
  | 'met'
  | 'unmet'
  | 'missing_information'
  | 'missing_evidence'
  | 'manual'
  | 'not_applicable'
  | 'rule_unavailable';
export type Condition =
  | { op: 'and' | 'or'; conditions: Condition[] }
  | {
      op: 'eq' | 'gte' | 'present';
      field: string;
      value?: string | number | boolean;
    };
export type VisaRule = {
  key: string;
  label: string;
  source: string;
  description: string;
  requiredEvidence: string[];
  condition?: Condition;
  exceptions?: Condition;
  test?: Condition;
  manual?: boolean;
};
export type RuleBundle = {
  country: string;
  category: string;
  verifiedOn: string;
  effectiveFrom: string;
  effectiveUntil?: string;
  reviewAfter: string;
  effectiveDateBasis: string;
  applicants: string;
  programmes: string;
  coverageComplete: boolean;
  limitations: string[];
  sources: { url: string; note: string }[];
  rules: VisaRule[];
  finance: {
    currency: string;
    strategy: 'canada' | 'ireland' | 'australia' | 'uk' | 'manual';
    living?: string[];
    extraPerson?: string;
    annual?: string;
    monthly?: string;
    shortCap?: string;
    london?: string;
    outsideLondon?: string;
    source: string;
  };
};
export type Funding = {
  id: string;
  assetRef: string;
  kind: string;
  owner: string;
  amount: string;
  currency: string;
  status: 'planned' | 'applied' | 'sanctioned' | 'available';
  availableOn?: string;
  restrictions?: string;
  sponsorId?: string;
  evidenceIds: string[];
  lender?: string;
  sanctionDate?: string;
  proposedAmount?: string;
  sanctionedAmount?: string;
  disbursedAmount?: string;
  purchaseStatus?: 'planned' | 'purchased';
};
export type Sponsor = {
  id: string;
  relationship: string;
  country: string;
  income?: string;
  commitments?: string;
  currency: string;
  occupation?: string;
  declaration: boolean;
  evidenceIds: string[];
};
export type VisaDraft = {
  country?: string;
  programmeId?: string;
  institution?: string;
  programme?: string;
  intake?: string;
  step: number;
  facts: Record<string, string | number | boolean>;
  costs: {
    tuition?: string;
    tuitionPaid?: string;
    living?: string;
    travel?: string;
    insurance?: string;
    visaFees?: string;
    healthSurcharge?: string;
    other?: string;
    contingency?: string;
    currency: string;
    tuitionBasis?: 'annual' | 'programme' | 'offer';
    tuitionYear?: string;
  };
  funds: Funding[];
  sponsors: Sponsor[];
  evidence: {
    kind: string;
    documentId: string;
    versionId: string;
    resultId?: string;
  }[];
};
export const FACT_FIELDS = [
  'nationality',
  'residence',
  'age',
  'applicationDate',
  'courseMonths',
  'stayDays',
  'dependants',
  'schoolChildren',
  'partner',
  'london',
  'quebec',
  'visaRequired',
  'admission',
  'institutionEligible',
  'sponsorship',
  'insurance',
  'english',
  'pal',
  'palExemption',
  'caq',
  'gs',
  'cas',
  'coe',
  'atasRequired',
  'tbRequired',
  'medicalRequired',
  'parentalConsent',
  'uk12Months',
  'statementEnd',
  'holdingStart',
  'holdingEnd',
  'continuousMinimum',
  'refusalHistory',
  'passportValid',
  'fundingRoute',
  'courseEligible',
  'immigrationReview',
];
const fail = (s: string): never => {
  throw new BadRequestException(s);
};
const object = (v: any) => !!v && typeof v === 'object' && !Array.isArray(v);
function keys(v: any, allowed: string[]) {
  if (!object(v) || Object.keys(v).some((k) => !allowed.includes(k)))
    fail('Unsupported input fields');
}
export function money(v: unknown): bigint {
  if (typeof v !== 'string' || !/^\d{1,10}(\.\d{1,2})?$/.test(v))
    fail('Use non-negative decimal money, maximum two places');
  const [w, d = ''] = String(v).split('.');
  return BigInt(w) * 100n + BigInt(d.padEnd(2, '0'));
}
export const decimal = (n: bigint) =>
  `${n / 100n}.${(n % 100n).toString().padStart(2, '0')}`;
function date(v: any) {
  return (
    typeof v === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v + 'T00:00:00Z')) &&
    new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v
  );
}
function text(v: any, max = 300) {
  return typeof v === 'string' && v.trim().length > 0 && v.length <= max;
}
function draftText(v: unknown, max: number) {
  return typeof v === 'string' && v.length <= max;
}
function ids(v: any) {
  if (
    !Array.isArray(v) ||
    v.length > 30 ||
    v.some((x) => !isUUID(x)) ||
    new Set(v).size !== v.length
  )
    fail('Invalid evidence identifiers');
}
export function validateDraft(d: VisaDraft) {
  keys(d, [
    'country',
    'programmeId',
    'institution',
    'programme',
    'intake',
    'step',
    'facts',
    'costs',
    'funds',
    'sponsors',
    'evidence',
  ]);
  if (d.country && !Object.hasOwn(VISA_COUNTRIES, d.country))
    fail('Unsupported destination');
  if (d.programmeId && !isUUID(d.programmeId)) fail('Invalid programme');
  for (const k of ['institution', 'programme', 'intake'] as const)
    if (d[k] !== undefined && !text(d[k], 300)) fail('Invalid study plan');
  if (!Number.isInteger(d.step) || d.step < 0 || d.step > 7)
    fail('Invalid step');
  keys(d.facts, FACT_FIELDS);
  for (const [k, v] of Object.entries(d.facts)) {
    if (
      [
        'london',
        'quebec',
        'visaRequired',
        'admission',
        'institutionEligible',
        'sponsorship',
        'insurance',
        'english',
        'pal',
        'palExemption',
        'caq',
        'gs',
        'cas',
        'coe',
        'atasRequired',
        'tbRequired',
        'medicalRequired',
        'parentalConsent',
        'uk12Months',
        'refusalHistory',
        'passportValid',
        'courseEligible',
      ].includes(k) &&
      typeof v !== 'boolean'
    )
      fail('Use a boolean or omit an unknown circumstance');
    if (
      !['string', 'number', 'boolean'].includes(typeof v) ||
      (typeof v === 'string' && v.length > 500) ||
      (typeof v === 'number' && (!Number.isFinite(v) || v < 0 || v > 100000))
    )
      fail('Invalid assessment fact');
    if (
      [
        'age',
        'courseMonths',
        'stayDays',
        'dependants',
        'schoolChildren',
        'partner',
      ].includes(k) &&
      (!Number.isInteger(v) ||
        Number(v) >
          ({
            age: 120,
            courseMonths: 120,
            stayDays: 3660,
            dependants: 15,
            schoolChildren: 15,
            partner: 1,
          }[k] || 0))
    )
      fail('Invalid applicant count/duration');
    if (
      [
        'applicationDate',
        'statementEnd',
        'holdingStart',
        'holdingEnd',
      ].includes(k) &&
      !date(v)
    )
      fail('Invalid evidence date');
  }
  keys(d.costs, [
    'tuition',
    'tuitionPaid',
    'living',
    'travel',
    'insurance',
    'visaFees',
    'healthSurcharge',
    'other',
    'contingency',
    'currency',
    'tuitionBasis',
    'tuitionYear',
  ]);
  if (!CURRENCIES.includes(d.costs.currency)) fail('Unsupported currency');
  for (const [k, v] of Object.entries(d.costs))
    if (
      !['currency', 'tuitionBasis', 'tuitionYear'].includes(k) &&
      v !== undefined
    )
      money(v);
  if (
    d.costs.tuitionBasis &&
    !['annual', 'programme', 'offer'].includes(d.costs.tuitionBasis)
  )
    fail('Invalid tuition basis');
  if (d.costs.tuitionYear !== undefined && !text(d.costs.tuitionYear, 40))
    fail('Invalid tuition year');
  if (
    !Array.isArray(d.funds) ||
    d.funds.length > 30 ||
    !Array.isArray(d.sponsors) ||
    d.sponsors.length > 10 ||
    !Array.isArray(d.evidence) ||
    d.evidence.length > 40
  )
    fail('Too many records');
  for (const f of d.funds) {
    keys(f, [
      'id',
      'assetRef',
      'kind',
      'owner',
      'amount',
      'currency',
      'status',
      'availableOn',
      'restrictions',
      'sponsorId',
      'evidenceIds',
      'lender',
      'sanctionDate',
      'proposedAmount',
      'sanctionedAmount',
      'disbursedAmount',
      'purchaseStatus',
    ]);
    if (
      !isUUID(f.id) ||
      !draftText(f.assetRef, 100) ||
      !draftText(f.owner, 120) ||
      !CURRENCIES.includes(f.currency) ||
      ![
        'savings',
        'parent',
        'sponsor',
        'loan',
        'scholarship',
        'grant',
        'deposit',
        'gic',
        'property',
        'income',
      ].includes(f.kind) ||
      !['planned', 'applied', 'sanctioned', 'available'].includes(f.status)
    )
      fail('Invalid funding record');
    money(f.amount);
    for (const key of [
      'proposedAmount',
      'sanctionedAmount',
      'disbursedAmount',
    ] as const)
      if (f[key] !== undefined) money(f[key]);
    if (
      f.purchaseStatus &&
      !['planned', 'purchased'].includes(f.purchaseStatus)
    )
      fail('Invalid instrument purchase status');
    if (
      f.sanctionedAmount &&
      f.disbursedAmount &&
      money(f.disbursedAmount) > money(f.sanctionedAmount)
    )
      fail('Disbursement exceeds the recorded sanction amount');
    ids(f.evidenceIds);
    if (f.sponsorId && !d.sponsors.some((s) => s.id === f.sponsorId))
      fail('Sponsor missing');
    for (const k of ['availableOn', 'sanctionDate'] as const)
      if (f[k] && !date(f[k])) fail('Invalid funding date');
    for (const k of ['restrictions', 'lender'] as const)
      if (f[k] !== undefined && !text(f[k], 500))
        fail('Invalid funding details');
  }
  if (
    new Set(d.funds.map((f) => f.id)).size !== d.funds.length ||
    new Set(
      d.funds
        .filter((f) => f.assetRef.trim())
        .map((f) => f.assetRef.trim().toLowerCase()),
    ).size !== d.funds.filter((f) => f.assetRef.trim()).length
  )
    fail('Duplicate funding asset/reference');
  const fundEvidence = d.funds.flatMap((f) => f.evidenceIds);
  if (new Set(fundEvidence).size !== fundEvidence.length)
    fail(
      'The same funding evidence cannot be counted for multiple assets without a separately verified allocation',
    );
  for (const s of d.sponsors) {
    keys(s, [
      'id',
      'relationship',
      'country',
      'income',
      'commitments',
      'currency',
      'occupation',
      'declaration',
      'evidenceIds',
    ]);
    if (
      !isUUID(s.id) ||
      !draftText(s.relationship, 100) ||
      !draftText(s.country, 100) ||
      !CURRENCIES.includes(s.currency) ||
      typeof s.declaration !== 'boolean'
    )
      fail('Invalid sponsor');
    ids(s.evidenceIds);
    if (s.income !== undefined) money(s.income);
    if (s.commitments !== undefined) money(s.commitments);
    if (s.occupation !== undefined && !text(s.occupation, 300))
      fail('Invalid occupation');
  }
  if (new Set(d.sponsors.map((s) => s.id)).size !== d.sponsors.length)
    fail('Duplicate sponsor');
  for (const e of d.evidence) {
    keys(e, ['kind', 'documentId', 'versionId', 'resultId']);
    if (
      !text(e.kind, 80) ||
      !isUUID(e.documentId) ||
      !isUUID(e.versionId) ||
      (e.resultId && !isUUID(e.resultId))
    )
      fail('Invalid document reference');
  }
  if (Buffer.byteLength(JSON.stringify(d)) > 65000)
    fail('Assessment too large');
  return d;
}
function official(url: string, country: string) {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    fail('Invalid official source');
  }
  const domains: Record<string, string[]> = {
    CA: ['canada.ca', 'quebec.ca'],
    IE: ['irishimmigration.ie', 'gov.ie', 'assets.ireland.ie'],
    AE: ['u.ae', 'icp.gov.ae', 'gdrfad.gov.ae'],
    AU: ['homeaffairs.gov.au', 'legislation.gov.au'],
    GB: ['gov.uk'],
  };
  if (
    u!.protocol !== 'https:' ||
    u!.username ||
    u!.password ||
    u!.port ||
    !domains[country]?.some(
      (h) => u!.hostname === h || u!.hostname.endsWith('.' + h),
    )
  )
    fail('Official destination authority source required');
}
function condition(c: any, depth = 0) {
  if (depth > 5 || !object(c)) fail('Invalid condition');
  if (['and', 'or'].includes(c.op)) {
    keys(c, ['op', 'conditions']);
    if (
      !Array.isArray(c.conditions) ||
      !c.conditions.length ||
      c.conditions.length > 12
    )
      fail('Invalid group');
    c.conditions.forEach((v: unknown) => condition(v, depth + 1));
  } else {
    keys(c, ['op', 'field', 'value']);
    if (
      !['eq', 'gte', 'present'].includes(c.op) ||
      !FACT_FIELDS.includes(c.field) ||
      (c.op !== 'present' &&
        !['string', 'number', 'boolean'].includes(typeof c.value))
    )
      fail('Invalid condition operator');
  }
}
export function validateBundle(b: RuleBundle) {
  keys(b, [
    'country',
    'category',
    'verifiedOn',
    'effectiveFrom',
    'effectiveUntil',
    'reviewAfter',
    'effectiveDateBasis',
    'applicants',
    'programmes',
    'coverageComplete',
    'limitations',
    'sources',
    'rules',
    'finance',
  ]);
  if (
    !Object.hasOwn(VISA_COUNTRIES, b.country) ||
    !text(b.category, 150) ||
    !text(b.effectiveDateBasis, 500) ||
    !text(b.applicants, 500) ||
    !text(b.programmes, 500) ||
    typeof b.coverageComplete !== 'boolean' ||
    !date(b.verifiedOn) ||
    !date(b.effectiveFrom) ||
    !date(b.reviewAfter) ||
    b.reviewAfter < b.verifiedOn ||
    b.verifiedOn > new Date().toISOString().slice(0, 10) ||
    (b.effectiveUntil &&
      (!date(b.effectiveUntil) || b.effectiveUntil < b.effectiveFrom))
  )
    fail('Invalid rule metadata');
  if (
    !Array.isArray(b.sources) ||
    !b.sources.length ||
    b.sources.length > 25 ||
    !Array.isArray(b.rules) ||
    !b.rules.length ||
    b.rules.length > 60 ||
    !Array.isArray(b.limitations) ||
    b.limitations.length > 30 ||
    b.limitations.some((s) => !text(s, 1000))
  )
    fail('Invalid rule bounds');
  b.sources.forEach((s) => {
    keys(s, ['url', 'note']);
    official(s.url, b.country);
    if (!text(s.note, 1500)) fail('Source evidence note required');
  });
  const source = (s: string) => {
    if (!b.sources.some((x) => x.url === s)) fail('Rule source not listed');
  };
  for (const r of b.rules) {
    keys(r, [
      'key',
      'label',
      'source',
      'description',
      'requiredEvidence',
      'condition',
      'exceptions',
      'test',
      'manual',
    ]);
    if (
      !/^[a-z0-9_-]{1,60}$/.test(r.key) ||
      !text(r.label, 250) ||
      !text(r.description, 1500) ||
      !Array.isArray(r.requiredEvidence) ||
      r.requiredEvidence.length > 12 ||
      r.requiredEvidence.some((s) => !text(s, 80)) ||
      (r.manual !== undefined && typeof r.manual !== 'boolean')
    )
      fail('Invalid visa rule');
    source(r.source);
    if (r.condition) condition(r.condition);
    if (r.exceptions) condition(r.exceptions);
    if (r.test) condition(r.test);
  }
  if (new Set(b.rules.map((r) => r.key)).size !== b.rules.length)
    fail('Duplicate rule key');
  keys(b.finance, [
    'currency',
    'strategy',
    'living',
    'extraPerson',
    'annual',
    'monthly',
    'shortCap',
    'london',
    'outsideLondon',
    'source',
  ]);
  const strategies: Record<string, string> = {
    CA: 'canada',
    IE: 'ireland',
    AE: 'manual',
    AU: 'australia',
    GB: 'uk',
  };
  const currency: Record<string, string> = {
    CA: 'CAD',
    IE: 'EUR',
    AE: 'AED',
    AU: 'AUD',
    GB: 'GBP',
  };
  if (
    b.finance.currency !== currency[b.country] ||
    b.finance.strategy !== strategies[b.country]
  )
    fail('Wrong country financial strategy');
  source(b.finance.source);
  for (const [k, v] of Object.entries(b.finance))
    if (!['currency', 'strategy', 'source', 'living'].includes(k)) money(v);
  if (
    b.finance.living &&
    (!Array.isArray(b.finance.living) || b.finance.living.length !== 7)
  )
    fail('Invalid family thresholds');
  b.finance.living?.forEach(money);
  if ((Date.parse(b.reviewAfter) - Date.parse(b.verifiedOn)) / 86400000 > 366)
    fail('Rule verification interval must not exceed 366 days');
  if (Buffer.byteLength(JSON.stringify(b)) > 65000)
    fail('Rule bundle too large');
  return b;
}
