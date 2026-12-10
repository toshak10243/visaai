import { calculateReadiness } from './readiness.engine';
import { ReadinessDto } from './readiness.dto';
const input = (): ReadinessDto => ({
  country: 'DE',
  currency: 'EUR',
  costs: [{ label: 'Tuition and living', amountMinor: 10000 }],
  funds: [
    {
      label: 'Remaining savings',
      reference: 'savings-a',
      kind: 'savings',
      amountMinor: 6000,
      confirmed: true,
    },
    {
      label: 'Loan pending',
      reference: 'loan-a',
      kind: 'loan',
      amountMinor: 10000,
      confirmed: false,
    },
  ],
  costsComplete: true,
  balancesExcludeTransfers: true,
});
describe('financial budget readiness', () => {
  it('does not count pending loans as available money', () => {
    const r = calculateReadiness(input());
    expect(r.confirmedMinor).toBe(6000);
    expect(r.shortfallMinor).toBe(4000);
    expect(r.status).toBe('funding_gap');
    expect(r.countryRulesStatus).toBe('rules_pending');
  });
  it('requires reconciliation of transferred savings', () => {
    const i = input();
    i.balancesExcludeTransfers = false;
    expect(calculateReadiness(i).status).toBe('more_information_needed');
  });
  it('rejects duplicate funding references irrespective of case', () => {
    const i = input();
    i.funds[1].reference = ' SAVINGS-A ';
    expect(() => calculateReadiness(i)).toThrow('unique');
  });
  it('never calls a zero budget sufficient', () => {
    const i = input();
    i.costs[0].amountMinor = 0;
    expect(calculateReadiness(i).status).toBe('more_information_needed');
  });
  it('calculates integer minor-unit surplus without visa eligibility claims', () => {
    const i = input();
    i.funds[1].confirmed = true;
    const r = calculateReadiness(i);
    expect(r.surplusMinor).toBe(6000);
    expect(r.status).toBe('budget_covered');
    expect(r.countryRulesStatus).toBe('rules_pending');
  });
});
