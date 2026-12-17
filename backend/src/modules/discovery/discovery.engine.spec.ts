import {
  evaluateProgramme,
  StudentEvidence,
  completedWorkMonths,
} from './discovery.engine';
import {
  validateFacts,
  validatePreferences,
  ProgrammeFacts,
  Preferences,
  safeLink,
  subjectTerms,
} from './discovery.model';
const url = 'https://catalogue.university.edu/programme';
const facts = (): ProgrammeFacts => ({
  title: 'Computing MSc',
  level: 'postgraduate',
  subject: 'Computer Science',
  durationMonths: 12,
  programmeUrl: url,
  verifiedOn: '2026-12-16',
  staleAfterDays: 30,
  requirementsComplete: true,
  requirements: [
    {
      key: 'degree',
      field: 'qualification',
      label: 'Bachelor required',
      accepted: ['Bachelor'],
      source: url,
    },
    {
      key: 'grade',
      field: 'grade',
      label: '70 percentage',
      scale: 'percentage',
      minimum: 70,
      source: url,
    },
  ],
  english: [
    {
      test: 'IELTS',
      overall: 6.5,
      sections: { writing: 6 },
      validityMonths: 24,
      source: url,
    },
  ],
  tuition: {
    amount: 20000,
    currency: 'GBP',
    basis: 'annual',
    academicYear: '2027',
    international: true,
    source: url,
  },
  intakes: [{ month: '2027-09', deadline: '2027-06-01', source: url }],
  sources: [{ url, note: 'Synthetic testing only', retrievedOn: '2026-12-16' }],
});
const prefs = (): Preferences => ({
  destinations: ['GB'],
  level: 'postgraduate',
  subject: 'Computer Science',
  currency: 'GBP',
  budgetBasis: 'annual',
  tuitionBudget: 25000,
  intake: '2027-09',
  maxDurationMonths: 12,
});
const student = (): StudentEvidence => ({
  academics: [
    {
      qualification: 'Bachelor',
      subject: 'Computer Science',
      score: 80,
      scale: 'percentage',
      completed: true,
    },
  ],
  english: [
    {
      test: 'IELTS',
      overall: 7,
      sections: { writing: 6.5 },
      date: '2026-01-01',
    },
  ],
  revision: 1,
  provenance: ['Synthetic portfolio'],
});
const run = (f = facts(), p = prefs(), s = student()) =>
  evaluateProgramme(
    f,
    'GB',
    'Test City',
    p,
    s,
    new Date('2026-12-16T12:00:00Z'),
  );
describe('deterministic programme discovery', () => {
  it.each(['admissionNotes', 'tuitionOptions', 'durationOptions'])(
    'rejects null %s entries as a validation error',
    (key) => {
      const f = facts();
      (f as any)[key] = [null];
      try {
        validateFacts(f);
        throw Error('Expected validation rejection');
      } catch (e) {
        expect((e as any).getStatus?.()).toBe(400);
      }
    },
  );
  it.each([
    'undergraduate',
    'postgraduate',
    'engineering',
    'commerce',
    'science',
    'business',
    'no-English',
    'limited-budget',
    'academic-gap',
    'incomplete',
  ])(
    'preserves incomplete-rule warnings for synthetic %s profiles',
    (scenario) => {
      const f = facts(),
        p = prefs(),
        s = student();
      f.requirementsComplete = false;
      if (scenario === 'undergraduate') {
        f.level = 'undergraduate';
        p.level = 'undergraduate';
        s.academics[0].qualification = 'School';
      }
      if (['engineering', 'commerce', 'science', 'business'].includes(scenario))
        s.academics[0].subject = scenario;
      if (scenario === 'no-English') s.english = [];
      if (scenario === 'limited-budget') p.tuitionBudget = 1;
      if (scenario === 'incomplete') s.academics = [];
      if (scenario === 'academic-gap') s.academics[0].completed = false;
      const result = run(f, p, s);
      expect(result.category).not.toBe('strong');
      expect(
        result.checks.some(
          (c) =>
            c.status === 'unavailable' ||
            c.status === 'manual' ||
            c.status === 'missing',
        ),
      ).toBe(true);
      if (scenario === 'limited-budget')
        expect(result.budget.status).toBe('over');
    },
  );
  it('uses exact intake fee and duration without a global fallback', () => {
    const f = facts();
    f.tuitionOptions = [
      { intake: '2027-09', fee: { ...f.tuition!, amount: 24000 } },
    ];
    f.durationOptions = [{ intake: '2027-09', months: 16, source: url }];
    expect(() => validateFacts(f)).not.toThrow();
    expect(run(f).budget.status).toBe('within');
    expect(run(f, { ...prefs(), intake: '2027-01' }).budget.status).toBe(
      'unknown',
    );
    expect(run(f, { ...prefs(), intake: undefined }).budget.status).toBe(
      'unknown',
    );
    expect(f.durationMonths).toBe(12);
    f.tuitionOptions[0].intake = '2028-01';
    expect(() => validateFacts(f)).toThrow();
  });
  it('does not automatically waive or approve alternative entry notes', () => {
    const f = facts();
    f.admissionNotes = [
      {
        kind: 'english_waiver',
        label: 'Evidence review required',
        source: url,
      },
    ];
    expect(run(f).checks.some((c) => c.status === 'manual')).toBe(true);
  });
  it('does not reuse a different academic-year price for the selected intake', () => {
    const f = facts();
    f.tuition!.academicYear = '2025/26';
    expect(run(f, { ...prefs(), intake: '2027-09' }).budget.status).toBe(
      'unknown',
    );
    expect(
      run(f, { ...prefs(), intake: '2027-09' }).totalCost.amount,
    ).toBeNull();
  });
  it('uses the labelled academic start year without extending its price to an unverified intake year', () => {
    const f = facts();
    f.tuition!.academicYear = '2027/28';
    expect(run(f, { ...prefs(), intake: '2027-09' }).budget.status).toBe(
      'within',
    );
    expect(run(f, { ...prefs(), intake: '2028-01' }).budget.status).toBe(
      'unknown',
    );
    f.tuition!.academicYear = 'contact admissions';
    expect(run(f, { ...prefs(), intake: '2028-01' }).budget.status).toBe(
      'unknown',
    );
  });
  it('counts non-overlapping full completed months only', () =>
    expect(
      completedWorkMonths(
        [
          { type: 'Full-time', startDate: '2024-12-01', current: true },
          { type: 'Full-time', startDate: '2025-01-01', current: true },
        ],
        new Date('2026-12-16'),
      ),
    ).toBe(24));
  it('does not count a partial starting month', () =>
    expect(
      completedWorkMonths(
        [{ type: 'Full-time', startDate: '2026-10-15', current: true }],
        new Date('2026-12-16'),
      ),
    ).toBe(1));
  it('does not turn missing work dates into verified zero', () =>
    expect(
      completedWorkMonths([{ type: 'Full-time', current: true }]),
    ).toBeUndefined());
  it('treats an explicit fresher as zero work months', () =>
    expect(completedWorkMonths([{ type: 'Fresher' }])).toBe(0));
  it('rejects malformed nested import data', () =>
    expect(() => validateFacts({ ...facts(), requirements: [null] })).toThrow(
      'Invalid programme structure',
    ));
  it('rejects inherited destination property names', () =>
    expect(() =>
      validatePreferences({ ...prefs(), destinations: ['toString'] }),
    ).toThrow());
  it('scores a fully modelled match without claiming probability', () => {
    const r = run();
    expect(r.category).toBe('strong');
    expect(r.score).toBe(100);
    expect(r.mandatory).toBe('met');
    expect(r.disclaimer).toContain('not an admission probability');
  });
  it('evaluates a programme-specific 50 percent threshold without creating a country rule',()=>{
    const f=facts();f.requirements.find(r=>r.key==='grade')!.minimum=50;
    const s=student();s.academics[0].score=40;
    expect(run(f,prefs(),s).checks.find(c=>c.key==='grade')?.status).toBe('unmet');
    s.academics[0].score=74;
    expect(run(f,prefs(),s).checks.find(c=>c.key==='grade')?.status).toBe('met');
  });
  it('never hides a mandatory grade gap', () => {
    const s = student();
    s.academics[0].score = 60;
    expect(run(facts(), prefs(), s).category).toBe('ambitious');
    expect(run(facts(), prefs(), s).mandatory).toBe('unmet');
  });
  it('does not convert GPA into percentage', () => {
    const s = student();
    s.academics[0].scale = 'GPA:4';
    s.academics[0].score = 4;
    expect(
      run(facts(), prefs(), s).checks.find((c) => c.key === 'grade')?.status,
    ).toBe('manual');
  });
  it('ignores uncompleted education', () => {
    const s = student();
    s.academics[0].completed = false;
    expect(
      run(facts(), prefs(), s).checks.find((c) => c.key === 'degree')?.status,
    ).toBe('missing');
  });
  it('does not borrow a high secondary grade for bachelor admission', () => {
    const s = student();
    s.academics[0].score = 60;
    s.academics.push({
      qualification: 'Secondary',
      score: 99,
      scale: 'percentage',
      completed: true,
    });
    expect(
      run(facts(), prefs(), s).checks.find((c) => c.key === 'grade')?.status,
    ).toBe('unmet');
  });
  it('keeps unknown qualifications manual', () => {
    const s = student();
    s.academics[0].qualification = 'Unknown award';
    expect(run(facts(), prefs(), s).category).toBe('potential');
  });
  it('requires missing English section scores', () => {
    const s = student();
    delete s.english[0].sections;
    expect(
      run(facts(), prefs(), s).checks.find((c) => c.key === 'english_writing')
        ?.status,
    ).toBe('missing');
  });
  it('rejects expired tests', () => {
    const s = student();
    s.english[0].date = '2020-01-01';
    expect(run(facts(), prefs(), s).mandatory).toBe('unmet');
  });
  it('does not assume English waiver', () => {
    const s = student();
    s.english = [];
    expect(
      run(facts(), prefs(), s).checks.find((c) => c.key === 'english')?.status,
    ).toBe('missing');
  });
  it('does not treat unsupported test as a confirmed rejection', () => {
    const s = student();
    s.english[0].test = 'Unmodelled';
    expect(
      run(facts(), prefs(), s).checks.find((c) => c.key === 'english')?.status,
    ).toBe('manual');
  });
  it('uses a fully passing English alternative', () => {
    const f = facts();
    f.english.push({ test: 'PTE', overall: 60, source: url });
    const s = student();
    s.english.push({ test: 'PTE', overall: 70 });
    s.english[0].overall = 5;
    expect(
      run(f, prefs(), s).checks.find((c) => c.key === 'english_overall')
        ?.status,
    ).toBe('met');
  });
  it('does not award full points for missing information', () => {
    const s = student();
    s.academics = [];
    s.english = [];
    const p = prefs();
    delete p.tuitionBudget;
    const r = run(facts(), p, s);
    expect(r.score).toBeNull();
    expect(r.category).toBe('potential');
  });
  it('flags stale source data', () => {
    const f = facts();
    f.verifiedOn = '2025-01-01';
    expect(run(f).fresh).toBe(false);
    expect(run(f).category).toBe('potential');
  });
  it('rejects closed intake even if preferences otherwise fit', () => {
    const f = facts();
    f.intakes[0].deadline = '2026-01-01';
    expect(run(f).category).toBe('not_currently_matched');
  });
  it('does not invent availability', () => {
    const f = facts();
    f.intakes = [];
    expect(run(f).checks.find((c) => c.key === 'availability')?.status).toBe(
      'unavailable',
    );
  });
  it('does not invent deadlines', () => {
    const f = facts();
    delete f.intakes[0].deadline;
    expect(run(f).category).toBe('potential');
  });
  it('keeps incomplete rule coverage out of strong matches', () => {
    const f = facts();
    f.requirementsComplete = false;
    expect(run(f).category).toBe('potential');
  });
  it('compares same currency and fee period', () =>
    expect(run().budget.status).toBe('within'));
  it('does not convert currency', () => {
    const p = prefs();
    p.currency = 'INR';
    expect(run(facts(), p).budget.status).toBe('unknown');
  });
  it('does not compare annual and whole-course tuition', () => {
    const p = prefs();
    p.budgetBasis = 'programme';
    expect(run(facts(), p).budget.status).toBe('unknown');
  });
  it('missing fees are not free', () => {
    const f = facts();
    delete f.tuition;
    expect(run(f).budget.status).toBe('unknown');
    expect(run(f).totalCost.amount).toBeNull();
  });
  it('over-budget is not a strong match', () => {
    const p = prefs();
    p.tuitionBudget = 1;
    expect(run(facts(), p).category).not.toBe('strong');
  });
  it('calculates a labelled partial cost estimate only with compatible components', () => {
    const f = facts();
    f.living = {
      amount: 10000,
      currency: 'GBP',
      basis: 'annual',
      source: url,
      estimated: true,
    };
    expect(run(f).totalCost.amount).toBe(30000);
    expect(run(f).totalCost.estimated).toBe(true);
  });
  it('does not silently combine incompatible living cost currency', () => {
    const f = facts();
    f.living = {
      amount: 10000,
      currency: 'USD',
      basis: 'annual',
      source: url,
      estimated: true,
    };
    expect(run(f).totalCost.amount).toBeNull();
  });
  it('related terms do not imply identical entry requirements', () => {
    expect(subjectTerms('Computing')).toContain('data science');
    const p = prefs();
    p.subject = 'Artificial Intelligence';
    expect(run(facts(), p).components.relevance).toBe(0.7);
  });
  it('validates source-backed programme facts', () =>
    expect(validateFacts(facts())).toEqual(facts()));
  it('rejects invented unlisted source references', () => {
    const f = facts();
    f.requirements[0].source = 'https://other.edu/admission';
    expect(() => validateFacts(f)).toThrow();
  });
  it('requires grade scales', () => {
    const f = facts();
    delete f.requirements[1].scale;
    expect(() => validateFacts(f)).toThrow();
  });
  it('rejects unsafe external links', () => {
    for (const u of [
      'http://university.edu',
      'https://127.0.0.1/a',
      'https://localhost',
      'javascript:alert(1)',
      'https://user:secret@uni.edu',
    ])
      expect(() => safeLink(u)).toThrow();
  });
  it('allows undecided preferences', () =>
    expect(
      validatePreferences({
        destinations: [],
        currency: 'INR',
        budgetBasis: 'annual',
      }).destinations,
    ).toEqual([]));
  it('rejects outdated launch destination', () =>
    expect(() =>
      validatePreferences({ ...prefs(), destinations: ['DE'] }),
    ).toThrow());
  it('rejects negative or invalid preference amounts', () => {
    expect(() =>
      validatePreferences({ ...prefs(), tuitionBudget: -1 }),
    ).toThrow();
    expect(() =>
      validatePreferences({ ...prefs(), tuitionBudget: NaN }),
    ).toThrow();
  });
  it('rejects extra preference fields', () =>
    expect(() =>
      validatePreferences({ ...prefs(), userId: 'someone-else' }),
    ).toThrow());
  it('preserves zero budget rather than treating it missing', () =>
    expect(
      validatePreferences({ ...prefs(), tuitionBudget: 0 }).tuitionBudget,
    ).toBe(0));
});
