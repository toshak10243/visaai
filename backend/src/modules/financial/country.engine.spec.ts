import { assessCountryFunds } from './country.engine';
import { countryRuleCatalogue } from './country-rules';
import { CountryFinancialDto } from './country.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
const now = new Date('2026-12-10T00:00:00Z');
const input = (): CountryFinancialDto => ({
  country: 'CA',
  currency: 'CAD',
  applicationDate: '2026-12-10',
  familySize: 1,
  stayDays: 365,
  route: 'available_funds',
  quebec: false,
  unpaidTuitionMinor: 1000000,
  travelMinor: 200000,
  otherCostsMinor: 10000,
  costsComplete: true,
  balancesExcludeTransfers: true,
  funds: [
    {
      label: 'Savings',
      reference: 'savings',
      kind: 'savings',
      confirmed: true,
      amountMinor: 10000000,
    },
  ],
});
describe('official country financial scope and calculations', () => {
  it('adds current Canadian living, tuition, travel and other costs', () => {
    const r = assessCountryFunds(input(), now);
    expect(r.livingMinor).toBe(2344800);
    expect(r.requiredMinor).toBe(3554800);
    expect(r.status).toBe('financial_benchmark_covered');
    expect(r.visaDecision).toBe('not_assessed');
  });
  it.each([
    [2, 29192],
    [7, 62054],
    [8, 68372],
    [20, 144188],
  ])(
    'uses applicant-inclusive Canadian family size %s',
    (familySize, amount) => {
      expect(
        assessCountryFunds({ ...input(), familySize }, now).livingMinor,
      ).toBe(amount * 100);
    },
  );
  it.each([undefined, true])(
    'never applies outside-Quebec numbers to uncertain or Quebec context %s',
    (quebec) => {
      const r = assessCountryFunds({ ...input(), quebec }, now);
      expect(r.livingMinor).toBeNull();
      expect(r.requiredMinor).toBeNull();
      expect(r.status).toBe('more_information_needed');
    },
  );
  it.each(['2026-08-31', '2027-01-01'])(
    'does not approve unreviewed application date %s',
    (applicationDate) => {
      expect(
        assessCountryFunds({ ...input(), applicationDate }, now).status,
      ).toBe('more_information_needed');
    },
  );
  it('expires source freshness independently of application date', () => {
    expect(assessCountryFunds(input(), new Date('2027-01-01')).status).toBe(
      'more_information_needed',
    );
    expect(
      countryRuleCatalogue(new Date('2027-01-01')).every(
        (r) => r.freshness === 'review_due',
      ),
    ).toBe(true);
  });
  it('uses daily AU proration, rounded up to a cent, with a 12-month cap', () => {
    const i = {
      ...input(),
      country: 'AU' as const,
      currency: 'AUD',
      applyingOffshore: true,
      stayDays: 100,
    };
    expect(assessCountryFunds(i, now).livingMinor).toBe(
      Math.ceil((2971000 * 100) / 365),
    );
    expect(assessCountryFunds({ ...i, stayDays: 730 }, now).livingMinor).toBe(
      2971000,
    );
  });
  it.each([
    { familySize: 2 },
    { applyingOffshore: false },
    { applyingOffshore: undefined },
    { route: 'alternative' },
  ])('requires AU special-case review %j', (patch) => {
    const r = assessCountryFunds(
      {
        ...input(),
        country: 'AU',
        currency: 'AUD',
        applyingOffshore: true,
        ...patch,
      },
      now,
    );
    expect(r.requiredMinor).toBeNull();
    expect(r.status).toBe('more_information_needed');
  });
  it('does not count ordinary savings as German blocked funds', () => {
    const r = assessCountryFunds(
      { ...input(), country: 'DE', currency: 'EUR', route: 'blocked_account' },
      now,
    );
    expect(r.livingMinor).toBe(1190400);
    expect(r.blockedAccountShortfallMinor).toBe(1190400);
    expect(r.status).toBe('funding_gap');
  });
  it('accepts confirmed blocked balance for the admitted benchmark', () => {
    const i = {
      ...input(),
      country: 'DE' as const,
      currency: 'EUR',
      route: 'blocked_account',
    };
    i.funds.push({
      label: 'Blocked',
      reference: 'blocked',
      kind: 'blocked_account',
      confirmed: true,
      amountMinor: 1190400,
    });
    expect(assessCountryFunds(i, now).status).toBe(
      'financial_benchmark_covered',
    );
  });
  it('uses the distinct German admission-seeking benchmark', () => {
    const r = assessCountryFunds(
      {
        ...input(),
        country: 'DE',
        currency: 'EUR',
        route: 'seeking_place',
        stayDays: 270,
        seekingMonths: 9,
      },
      now,
    );
    expect(r.livingMinor).toBe(981900);
  });
  it('does not accept too few funded seeking months', () => {
    expect(
      assessCountryFunds(
        {
          ...input(),
          country: 'DE',
          currency: 'EUR',
          route: 'seeking_place',
          stayDays: 270,
          seekingMonths: 1,
        },
        now,
      ).status,
    ).toBe('more_information_needed');
  });
  it('excludes unconfirmed funds', () => {
    const i = input();
    i.funds[0].confirmed = false;
    const r = assessCountryFunds(i, now);
    expect(r.confirmedMinor).toBe(0);
    expect(r.unconfirmedMinor).toBe(10000000);
    expect(r.status).toBe('funding_gap');
  });
  it.each([{ costsComplete: false }, { balancesExcludeTransfers: false }])(
    'requires input acknowledgements %j',
    (patch) => {
      expect(assessCountryFunds({ ...input(), ...patch }, now).status).toBe(
        'more_information_needed',
      );
    },
  );
  it('rejects unsupported currency and duplicate references', () => {
    expect(() =>
      assessCountryFunds({ ...input(), currency: 'EUR' }, now),
    ).toThrow('CAD');
    const i = input();
    i.funds.push({ ...i.funds[0], reference: ' SAVINGS ' });
    expect(() => assessCountryFunds(i, now)).toThrow('unique');
  });
  it.each([
    { familySize: 0 },
    { stayDays: 0 },
    { unpaidTuitionMinor: -1 },
    { seekingMonths: 10 },
    { applicationDate: '2026-02-30' },
    { applicationDate: '2026-12-10T00:00:00Z' },
    { costsComplete: null },
    {
      funds: [
        {
          label: 'x',
          reference: 'x',
          kind: 'savings',
          confirmed: true,
          amountMinor: 1.5,
        },
      ],
    },
  ])('validates malformed input %j', async (patch) => {
    expect(
      (
        await validate(
          plainToInstance(CountryFinancialDto, { ...input(), ...patch }),
        )
      ).length,
    ).toBeGreaterThan(0);
  });
});
