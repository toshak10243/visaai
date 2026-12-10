import { BadRequestException } from '@nestjs/common';
import { CountryFinancialDto } from './country.dto';
import { COUNTRY_RULES } from './country-rules';
import { calculateReadiness } from './readiness.engine';
export function assessCountryFunds(
  input: CountryFinancialDto,
  now = new Date(),
) {
  const rule = COUNTRY_RULES[input.country];
  if (input.currency !== rule.currency)
    throw new BadRequestException(
      `Use ${rule.currency}; no exchange rate is assumed.`,
    );
  const today = now.toISOString().slice(0, 10);
  const reasons: string[] = [];
  if (today > rule.reviewAfter)
    reasons.push(
      'Source review is due. Recheck the official requirements before relying on this version.',
    );
  if (
    input.applicationDate < rule.effectiveFrom ||
    input.applicationDate > rule.reviewAfter
  )
    reasons.push(
      'Application date is outside this reviewed rule window. Historical/future requirements need review.',
    );
  let livingMinor: number | null = null;
  if (input.country === 'CA') {
    if (input.quebec !== false)
      reasons.push(
        'Quebec status is missing or Quebec applies: CAQ and provincial financial rules need individual review.',
      );
    if (input.route !== 'available_funds')
      reasons.push(
        'Select available funds for the supported Canadian calculation.',
      );
    if (input.stayDays < 365)
      reasons.push(
        'Short Canadian programmes require individual financial-period review.',
      );
    if (
      input.quebec === false &&
      input.route === 'available_funds' &&
      input.stayDays >= 365
    ) {
      const ca = COUNTRY_RULES.CA.amounts;
      livingMinor =
        (ca.annualLiving[Math.min(input.familySize, 7) - 1] +
          Math.max(0, input.familySize - 7) * ca.extraPerson) *
        100;
    }
  } else if (input.country === 'AU') {
    if (input.familySize !== 1)
      reasons.push(
        'Family inclusion exemptions, dependant living costs and school fees need individual review under the October 2026 rules.',
      );
    if (input.applyingOffshore !== true)
      reasons.push(
        'Onshore status is missing or an onshore application exemption needs review.',
      );
    if (input.route !== 'available_funds')
      reasons.push(
        'Annual-income/sponsorship and other funding routes need individual evidence review.',
      );
    if (
      input.familySize === 1 &&
      input.applyingOffshore === true &&
      input.route === 'available_funds'
    )
      livingMinor = Math.ceil(
        (COUNTRY_RULES.AU.amounts.annualLiving *
          100 *
          Math.min(365, input.stayDays)) /
          365,
      );
  } else {
    if (input.familySize !== 1)
      reasons.push(
        'German dependant funding requirements need individual review.',
      );
    if (
      input.route === 'blocked_account' &&
      input.stayDays >= 365 &&
      input.familySize === 1
    )
      livingMinor = COUNTRY_RULES.DE.amounts.admittedAnnualLiving * 100;
    else if (
      input.route === 'seeking_place' &&
      input.seekingMonths &&
      input.stayDays <= 274 &&
      input.familySize === 1
    )
      livingMinor =
        COUNTRY_RULES.DE.amounts.seekingMonthlyLiving *
        input.seekingMonths *
        100;
    else
      reasons.push(
        'Choose admitted-study blocked-account funding for at least one year, or admission-seeking funding for up to nine months. Other routes/periods need review.',
      );
    if (
      input.route === 'seeking_place' &&
      input.seekingMonths &&
      input.seekingMonths * 31 < input.stayDays
    )
      reasons.push('The stated seeking months do not cover the intended stay.');
  }
  const budget = calculateReadiness({
    country: input.country,
    currency: input.currency,
    costs: [
      { label: 'Living benchmark', amountMinor: livingMinor ?? 0 },
      {
        label: 'Unpaid tuition for first year or shorter course',
        amountMinor: input.unpaidTuitionMinor,
      },
      { label: 'Travel', amountMinor: input.travelMinor },
      {
        label: 'Insurance and other costs',
        amountMinor: input.otherCostsMinor,
      },
    ],
    funds: input.funds,
    costsComplete: input.costsComplete,
    balancesExcludeTransfers: input.balancesExcludeTransfers,
  });
  if (!input.costsComplete)
    reasons.push(
      'Confirm the correct cost period and all additional costs; longer programmes need a financing plan beyond year one.',
    );
  if (!input.balancesExcludeTransfers)
    reasons.push(
      'Reconcile balances so transferred money is not counted twice.',
    );
  const blockedMinor = input.funds
    .filter((f) => f.confirmed && f.kind === 'blocked_account')
    .reduce((sum, f) => sum + f.amountMinor, 0);
  const blockedGap =
    input.country === 'DE' && livingMinor !== null
      ? Math.max(0, livingMinor - blockedMinor)
      : 0;
  const requiredMinor = livingMinor === null ? null : budget.requiredMinor;
  return {
    engineVersion: 'country-funds-v1',
    ruleSnapshot: rule,
    assessedOn: today,
    currency: rule.currency,
    livingMinor,
    requiredMinor,
    confirmedMinor: budget.confirmedMinor,
    unconfirmedMinor: budget.unconfirmedMinor,
    shortfallMinor: requiredMinor === null ? null : budget.shortfallMinor,
    blockedAccountShortfallMinor: input.country === 'DE' ? blockedGap : null,
    status:
      reasons.length || livingMinor === null
        ? 'more_information_needed'
        : budget.confirmedMinor < budget.requiredMinor || blockedGap > 0
          ? 'funding_gap'
          : 'financial_benchmark_covered',
    reasons,
    evidenceStatus: 'consultant_review_pending',
    admissionStatus: 'not_assessed',
    visaDecision: 'not_assessed',
    nextAction:
      'Have a consultant verify funding availability, source documents, the applicable route and all non-financial requirements. This is a self-reported financial comparison, not a visa or admission decision.',
  };
}
