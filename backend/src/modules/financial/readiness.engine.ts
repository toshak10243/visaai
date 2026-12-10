import { BadRequestException } from '@nestjs/common';
import { ReadinessDto } from './readiness.dto';

export function calculateReadiness(input: ReadinessDto) {
  const references = input.funds.map((f) => f.reference.trim().toLowerCase());
  if (
    input.costs.some((c) => !c.label.trim()) ||
    input.funds.some((f) => !f.label.trim() || !f.reference.trim())
  )
    throw new BadRequestException(
      'Give each cost and funding source a label and each source a unique reference.',
    );
  if (new Set(references).size !== references.length)
    throw new BadRequestException(
      'Funding source references must be unique. Do not count the same funds twice.',
    );
  const requiredMinor = input.costs.reduce((sum, c) => sum + c.amountMinor, 0);
  const confirmedMinor = input.funds
    .filter((f) => f.confirmed)
    .reduce((sum, f) => sum + f.amountMinor, 0);
  const unconfirmedMinor = input.funds
    .filter((f) => !f.confirmed)
    .reduce((sum, f) => sum + f.amountMinor, 0);
  const incomplete =
    !input.costsComplete ||
    !input.balancesExcludeTransfers ||
    requiredMinor === 0;
  return {
    engineVersion: 'budget-v1',
    currency: input.currency,
    requiredMinor,
    confirmedMinor,
    unconfirmedMinor,
    shortfallMinor: Math.max(0, requiredMinor - confirmedMinor),
    surplusMinor: Math.max(0, confirmedMinor - requiredMinor),
    status: incomplete
      ? 'more_information_needed'
      : confirmedMinor >= requiredMinor
        ? 'budget_covered'
        : 'funding_gap',
    countryRulesStatus: 'rules_pending',
    reasons: [
      ...(!input.costsComplete
        ? [
            'Confirm the full cost period and include tuition, living expenses, insurance and other applicable costs.',
          ]
        : []),
      ...(!input.balancesExcludeTransfers
        ? [
            'Exclude money transferred to GIC/blocked accounts from the remaining savings balance before adding those accounts separately.',
          ]
        : []),
      ...(requiredMinor === 0 ? ['A non-zero cost budget is required.'] : []),
      ...(unconfirmedMinor > 0
        ? [
            'Unconfirmed funding is shown separately and excluded from available funding.',
          ]
        : []),
      'This compares user-entered amounts only. Funding evidence and official country requirements have not been verified.',
    ],
    nextAction: incomplete
      ? 'Complete and reconcile your inputs.'
      : confirmedMinor < requiredMinor
        ? 'Resolve the funding gap and request a consultant review.'
        : 'Ask your consultant to verify evidence and applicable country requirements.',
  };
}
