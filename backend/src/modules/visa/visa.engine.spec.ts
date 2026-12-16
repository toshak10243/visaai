import { readFileSync } from 'fs';
import { resolve } from 'path';
import { randomUUID } from 'crypto';
import { assessVisa, matches } from './visa.engine';
import {
  VisaDraft,
  RuleBundle,
  validateDraft,
  validateBundle,
  money,
  decimal,
} from './visa.model';
const bundles: RuleBundle[] = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../../../docs/visa/official-rule-bundles.json'),
    'utf8',
  ),
);
const rule = (country: string) =>
  structuredClone(bundles.find((b) => b.country === country)!);
const draft = (country = 'CA'): VisaDraft => ({
  country,
  step: 0,
  facts: {
    age: 25,
    courseMonths: 12,
    dependants: 0,
    quebec: false,
    visaRequired: true,
    london: false,
    uk12Months: false,
    stayDays: 365,
  },
  costs: {
    currency: { CA: 'CAD', IE: 'EUR', AE: 'AED', AU: 'AUD', GB: 'GBP' }[
      country
    ]!,
    tuition: '10000',
    tuitionPaid: '0',
    tuitionBasis: 'annual',
    tuitionYear: '2027',
    travel: '1000',
    living: '12000',
  },
  funds: [],
  sponsors: [],
  evidence: [],
});
describe('Visa preparation deterministic engine', () => {
  it('keeps unknown ancillary costs incomplete instead of silently assuming zero', () => {
    const d = draft();
    expect(assessVisa(d, rule('CA'), [], '2026-12-16').finance.estimatedCostIncomplete).toBe(true);
    Object.assign(d.costs, {insurance:'0',visaFees:'0',other:'0',contingency:'0'});
    expect(assessVisa(d, rule('CA'), [], '2026-12-16').finance.estimatedCostIncomplete).toBe(false);
  });
  it('requires amount/currency support rather than counting an unrelated confirmed document', () => {
    const d = draft(),
      id = randomUUID();
    d.funds = [
      {
        id: randomUUID(),
        assetRef: 'unique',
        kind: 'savings',
        owner: 'Synthetic',
        amount: '100',
        currency: 'CAD',
        status: 'available',
        evidenceIds: [id],
      },
    ];
    const evidence = {
      kind: 'financial',
      documentId: id,
      versionId: randomUUID(),
      status: 'student_confirmed' as const,
      fields: [
        { key: 'currency', normalized: 'CAD' },
        { key: 'closingBalance', normalized: '50' },
      ],
    };
    expect(
      assessVisa(d, rule('CA'), [evidence], '2026-12-16').finance.byCurrency.CAD
        .documentSupported,
    ).toBe('0.00');
    evidence.fields[1].normalized = '100';
    expect(
      assessVisa(d, rule('CA'), [evidence], '2026-12-16').finance.byCurrency.CAD
        .documentSupported,
    ).toBe('100.00');
    evidence.kind = 'passport';
    expect(
      assessVisa(d, rule('CA'), [evidence], '2026-12-16').finance.byCurrency.CAD
        .documentSupported,
    ).toBe('0.00');
  });
  it('does not reuse one statement to count two different funding assets', () => {
    const d = draft(),
      id = randomUUID();
    d.funds = ['first', 'second'].map((assetRef) => ({
      id: randomUUID(),
      assetRef,
      kind: 'savings',
      owner: 'Synthetic',
      amount: '100',
      currency: 'CAD',
      status: 'available',
      evidenceIds: [id],
    }));
    expect(() => validateDraft(d)).toThrow('same funding evidence');
  });
  it('preserves loan planning states without counting impossible disbursement', () => {
    const d = draft();
    d.funds = [
      {
        id: randomUUID(),
        assetRef: 'loan',
        kind: 'loan',
        owner: 'Synthetic',
        amount: '100',
        currency: 'CAD',
        status: 'sanctioned',
        sanctionedAmount: '100',
        disbursedAmount: '101',
        evidenceIds: [],
      },
    ];
    expect(() => validateDraft(d)).toThrow('Disbursement exceeds');
  });
  it.each(['CA', 'IE', 'AE', 'AU', 'GB'])(
    'validates official %s source bundle and stays conservative',
    (country) => {
      const b = rule(country);
      expect(() => validateBundle(b)).not.toThrow();
      const result = assessVisa(draft(country), b, [], '2026-12-16');
      expect(result.status).not.toBe('published_requirements_appear_satisfied');
      expect(result.coverage.completeRuleCoverage).toBe(false);
    },
  );
  it.each([
    ['CA', '34448.00'],
    ['IE', '20000.00'],
    ['AU', '40710.00'],
    ['GB', '20827.00'],
  ])('calculates sourced %s financial subtotal exactly', (country, expected) =>
    expect(
      assessVisa(draft(country), rule(country), [], '2026-12-16').finance
        .publishedFinancialSubtotal,
    ).toBe(expected),
  );
  it('does not invent a UAE balance threshold', () =>
    expect(
      assessVisa(draft('AE'), rule('AE'), [], '2026-12-16').finance
        .publishedFinancialSubtotal,
    ).toBeNull());
  it('uses integer minor units and rejects float/scientific/negative/oversized input', () => {
    expect(decimal(money('0.10') + money('0.20'))).toBe('0.30');
    for (const value of [1.2, '-1', '1e4', '1.001', '100000000000'])
      expect(() => money(value)).toThrow();
  });
  it('subtracts tuition paid once and rejects overpayment without inventing negative cost', () => {
    const d = draft();
    d.costs.tuitionPaid = '1000';
    expect(
      assessVisa(d, rule('CA'), [], '2026-12-16').finance.remainingTuition,
    ).toBe('9000.00');
    d.costs.tuitionPaid = '11000';
    const r = assessVisa(d, rule('CA'), [], '2026-12-16');
    expect(r.finance.remainingTuition).toBeNull();
    expect(r.results.find((x) => x.key === 'tuition-paid')?.status).toBe(
      'unmet',
    );
  });
  it('retains foreign funds separately without invented rates', () => {
    const d = draft();
    d.funds = [
      {
        id: randomUUID(),
        assetRef: 'specimen',
        kind: 'savings',
        owner: 'Synthetic owner',
        amount: '500000',
        currency: 'INR',
        status: 'available',
        evidenceIds: [],
      },
    ];
    const r = assessVisa(d, rule('CA'), [], '2026-12-16');
    expect(r.finance.byCurrency.INR.declared).toBe('500000.00');
    expect(r.finance.publishedSubtotalVsDeclaredGap).toBe('34448.00');
    expect(r.finance.acceptedFundingShortfall).toBeNull();
  });
  it('does not treat planned loans or closing balance evidence as accepted funds', () => {
    const d = draft('GB');
    d.funds = [
      {
        id: randomUUID(),
        assetRef: 'loan',
        kind: 'loan',
        owner: 'Synthetic owner',
        amount: '30000',
        currency: 'GBP',
        status: 'sanctioned',
        evidenceIds: [randomUUID()],
      },
    ];
    const r = assessVisa(d, rule('GB'), [], '2026-12-16');
    expect(r.funding[0].status).toBe('manual');
    expect(r.finance.byCurrency.GBP.acceptedByVisaRules).toBeNull();
    expect(r.funding[0].documentSupported).toBe(false);
  });
  it('rejects duplicate underlying asset references regardless of case', () => {
    const d = draft(),
      f = {
        id: randomUUID(),
        assetRef: 'Same asset',
        kind: 'savings',
        owner: 'Synthetic',
        amount: '1',
        currency: 'CAD',
        status: 'available' as const,
        evidenceIds: [],
      };
    d.funds = [f, { ...f, id: randomUUID(), assetRef: 'same ASSET' }];
    expect(() => validateDraft(d)).toThrow('Duplicate');
  });
  it('permits incomplete draft fund/sponsor rows without accepting them', () => {
    const d = draft();
    d.sponsors = [
      {
        id: randomUUID(),
        relationship: '',
        country: '',
        currency: 'CAD',
        declaration: false,
        evidenceIds: [],
      },
    ];
    d.funds = [
      {
        id: randomUUID(),
        assetRef: '',
        kind: 'savings',
        owner: '',
        amount: '0',
        currency: 'CAD',
        status: 'planned',
        evidenceIds: [],
      },
    ];
    expect(() => validateDraft(d)).not.toThrow();
    expect(assessVisa(d, rule('CA'), [], '2026-12-16').funding[0].status).toBe(
      'manual',
    );
  });
  it.each(['2026-12-15', '2027-02-01'])(
    'does not use a future or stale rule at %s',
    (day) => {
      const r = assessVisa(draft(), rule('CA'), [], day);
      expect(r.finance.publishedFinancialSubtotal).toBeNull();
      expect(r.results[0].status).toBe('rule_unavailable');
    },
  );
  it('does not apply the wrong destination bundle', () =>
    expect(
      assessVisa(draft('IE'), rule('CA'), [], '2026-12-16').finance
        .publishedFinancialSubtotal,
    ).toBeNull());
  it('has three-valued AND/OR predicates without treating unknown as satisfied', () => {
    const f = { age: 25 };
    expect(
      matches(
        {
          op: 'and',
          conditions: [
            { op: 'gte', field: 'age', value: 18 },
            { op: 'eq', field: 'admission', value: true },
          ],
        },
        f,
      ),
    ).toBeNull();
    expect(
      matches(
        {
          op: 'or',
          conditions: [
            { op: 'gte', field: 'age', value: 18 },
            { op: 'eq', field: 'admission', value: true },
          ],
        },
        f,
      ),
    ).toBe(true);
  });
  it('does not apply an unverified exemption', () => {
    const d = draft();
    d.facts.palExemption = true;
    const r = assessVisa(d, rule('CA'), [], '2026-12-16');
    expect(r.results.find((x) => x.key === 'pal')?.status).toBe('manual');
  });
  it('rejects unsupported administrator code and non-official sources', () => {
    const b = rule('CA');
    (b.rules[0] as any).script = 'return true';
    expect(() => validateBundle(b)).toThrow();
    delete (b.rules[0] as any).script;
    b.sources[0].url = 'https://consultancy.example/';
    expect(() => validateBundle(b)).toThrow();
  });
  it('rejects malformed dates, false-as-string and arbitrary draft fields', () => {
    const d = draft();
    d.facts.applicationDate = '2026-99-99';
    expect(() => validateDraft(d)).toThrow();
    delete d.facts.applicationDate;
    d.facts.quebec = 'false';
    expect(() => validateDraft(d)).toThrow();
    delete d.facts.quebec;
    (d as any).ownerId = randomUUID();
    expect(() => validateDraft(d)).toThrow();
  });
  it('does not sum programme tuition as annual for multi-year studies', () => {
    const d = draft();
    d.facts.courseMonths = 24;
    d.costs.tuitionBasis = 'programme';
    expect(
      assessVisa(d, rule('CA'), [], '2026-12-16').finance
        .publishedFinancialSubtotal,
    ).toBeNull();
  });
  it('requires manual dependant applicability rather than applying student-only UK/Australian funds', () => {
    for (const country of ['GB', 'AU', 'IE']) {
      const d = draft(country);
      d.facts.dependants = 1;
      expect(
        assessVisa(d, rule(country), [], '2026-12-16').finance
          .publishedFinancialSubtotal,
      ).toBeNull();
    }
  });
  it('distinguishes continuous-holding dates from proof of continuous balances', () => {
    const d = draft('GB');
    d.facts = {
      ...d.facts,
      fundingRoute: 'cash',
      holdingStart: '2026-11-01',
      holdingEnd: '2026-11-28',
      applicationDate: '2026-12-16',
    };
    expect(
      assessVisa(d, rule('GB'), [], '2026-12-16').results.find(
        (r) => r.key === 'holding-period',
      )?.status,
    ).toBe('manual');
    d.facts.holdingStart = '2026-11-02';
    expect(
      assessVisa(d, rule('GB'), [], '2026-12-16').results.find(
        (r) => r.key === 'holding-period',
      )?.status,
    ).toBe('unmet');
  });
  it('never regards uploaded/unconfirmed evidence as a met test', () => {
    const b = rule('GB');
    b.rules = [
      {
        key: 'passport',
        label: 'Passport',
        source: b.sources[0].url,
        description: 'Synthetic rule fixture',
        requiredEvidence: ['passport'],
        manual: false,
      },
    ];
    const r = assessVisa(
      draft('GB'),
      b,
      [
        {
          kind: 'passport',
          documentId: randomUUID(),
          versionId: randomUUID(),
          status: 'awaiting_review',
        },
      ],
      '2026-12-16',
    );
    expect(r.results[0].status).toBe('missing_evidence');
  });
});
