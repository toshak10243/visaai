import {
  Condition,
  decimal,
  money,
  RuleBundle,
  Status,
  validateDraft,
  VisaDraft,
} from './visa.model';
export type EvidenceState = {
  reviewRevision?: number;
  documentId: string;
  versionId: string;
  kind: string;
  status:
    'uploaded' | 'awaiting_review' | 'student_confirmed' | 'human_reviewed';
  resultId?: string;
  fields?: unknown[];
};
export function matches(
  c: Condition,
  facts: VisaDraft['facts'],
): boolean | null {
  if (c.op === 'and' || c.op === 'or') {
    const rows = c.conditions.map((x) => matches(x, facts));
    return c.op === 'and'
      ? rows.includes(false)
        ? false
        : rows.includes(null)
          ? null
          : true
      : rows.includes(true)
        ? true
        : rows.includes(null)
          ? null
          : false;
  }
  const leaf = c as { op: string; field: string; value?: any };
  const v = facts[leaf.field];
  if (v === undefined || v === '') return null;
  if (leaf.op === 'present') return true;
  if (leaf.op === 'eq') return v === leaf.value;
  return typeof v === 'number' && typeof leaf.value === 'number'
    ? v >= leaf.value
    : null;
}
export function assessVisa(
  d: VisaDraft,
  b: RuleBundle | null,
  evidence: EvidenceState[],
  today = new Date().toISOString().slice(0, 10),
) {
  validateDraft(d);
  const results: {
    key: string;
    label: string;
    status: Status;
    reason: string;
    source?: string;
    evidence: string[];
  }[] = [];
  const add = (
    key: string,
    label: string,
    status: Status,
    reason: string,
    source?: string,
    refs: string[] = [],
  ) => results.push({ key, label, status, reason, source, evidence: refs });
  const applicable =
    !!b &&
    b.country === d.country &&
    b.effectiveFrom <= today &&
    (!b.effectiveUntil || b.effectiveUntil >= today) &&
    b.reviewAfter >= today;
  if (
    typeof d.facts.applicationDate === 'string' &&
    b &&
    d.facts.applicationDate > b.reviewAfter
  )
    add(
      'future-application',
      'Intended application date',
      'rule_unavailable',
      'Current rules expire before the intended application date. Re-verify before applying; calculations are current-source planning only.',
      b.finance.source,
    );
  if (typeof d.facts.age === 'number' && d.facts.age < 18)
    add(
      'minor',
      'Minor applicant',
      'manual',
      'Guardian consent, welfare and applicable minor pathways require separate professional review; adult planning assumptions are not certified.',
    );
  if (!applicable)
    add(
      'rule-source',
      'Current published rules',
      'rule_unavailable',
      'No applicable current verified rule bundle. Re-verification is required.',
    );
  else
    for (const r of b!.rules) {
      const condition = r.condition ? matches(r.condition, d.facts) : true;
      if (condition === false) {
        add(
          r.key,
          r.label,
          'not_applicable',
          'Declared circumstances do not trigger this condition; no exemption is certified.',
          r.source,
        );
        continue;
      }
      if (condition === null) {
        add(
          r.key,
          r.label,
          'missing_information',
          'Provide applicant circumstances needed to establish applicability.',
          r.source,
        );
        continue;
      }
      const exception = r.exceptions ? matches(r.exceptions, d.facts) : false;
      if (exception !== false) {
        add(
          r.key,
          r.label,
          'manual',
          'Possible exemption requires its exact conditions and evidence to be professionally verified.',
          r.source,
        );
        continue;
      }
      const refs = evidence.filter((e) => r.requiredEvidence.includes(e.kind));
      const test = r.test ? matches(r.test, d.facts) : true;
      if (test === false)
        add(
          r.key,
          r.label,
          'unmet',
          r.description,
          r.source,
          refs.map((e) => e.documentId),
        );
      else if (test === null)
        add(
          r.key,
          r.label,
          'missing_information',
          r.description,
          r.source,
          refs.map((e) => e.documentId),
        );
      else if (
        r.requiredEvidence.some((kind) => !refs.some((e) => e.kind === kind))
      )
        add(
          r.key,
          r.label,
          'missing_evidence',
          r.description,
          r.source,
          refs.map((e) => e.documentId),
        );
      else if (
        refs.some(
          (e) => e.status === 'uploaded' || e.status === 'awaiting_review',
        )
      )
        add(
          r.key,
          r.label,
          'missing_evidence',
          'Evidence uploaded but confirmation/review is incomplete. ' +
            r.description,
          r.source,
          refs.map((e) => e.documentId),
        );
      else
        add(
          r.key,
          r.label,
          r.manual ? 'manual' : 'met',
          (r.manual
            ? 'Professional verification required. '
            : 'Based on declared circumstances and confirmed linked evidence; authenticity is not established. ') +
            r.description,
          r.source,
          refs.map((e) => e.documentId),
        );
    }
  if (b && applicable && !b.coverageComplete)
    add(
      'coverage',
      'Rule coverage',
      'manual',
      'Published bundle covers selected requirements, not every applicant pathway or local visa-office condition.',
      b.finance.source,
    );
  const c = d.costs,
    tuition = c.tuition === undefined ? null : money(c.tuition),
    paid = money(c.tuitionPaid || '0');
  const tuitionRemaining =
    tuition === null ? null : tuition >= paid ? tuition - paid : null;
  if (tuition !== null && paid > tuition)
    add(
      'tuition-paid',
      'Tuition payments',
      'unmet',
      'Tuition paid exceeds the obligation entered. Correct the values; deposits must not be counted twice.',
    );
  if (!c.tuitionBasis || !c.tuitionYear)
    add(
      'tuition-basis',
      'Tuition context',
      'missing_information',
      'Provide fee basis and academic year. Catalogue estimates are not an offer or CAS obligation.',
    );
  let living: bigint | null = null,
    official: bigint | null = null;
  const f = b?.finance,
    notes: string[] = [];
  const months =
    typeof d.facts.courseMonths === 'number' ? d.facts.courseMonths : null;
  const dependants =
    typeof d.facts.dependants === 'number' ? d.facts.dependants : null;
  if (f && applicable && f.currency === c.currency) {
    if (f.strategy === 'canada') {
      if (
        d.facts.quebec === false &&
        dependants !== null &&
        months !== null &&
        months >= 12 &&
        f.living?.length === 7
      ) {
        let people = dependants + 1;
        living =
          money(f.living[Math.min(people, 7) - 1]) +
          (people > 7 ? BigInt(people - 7) * money(f.extraPerson || '0') : 0n);
      } else
        notes.push(
          'Canada: Quebec, unknown family size and courses shorter than a year require a separately verified basis; no unsupported proration.',
        );
    }
    if (f.strategy === 'ireland') {
      if (
        months !== null &&
        dependants === 0 &&
        d.facts.visaRequired !== undefined
      ) {
        if (months > 8 && f.annual) living = money(f.annual);
        else if (months < 8 && months > 0 && f.monthly && f.shortCap)
          living =
            money(f.monthly) * BigInt(months) > money(f.shortCap)
              ? money(f.shortCap)
              : money(f.monthly) * BigInt(months);
        else
          notes.push(
            'Exactly eight months and dependant pathways need verified applicability review.',
          );
      }
    }
    if (f.strategy === 'australia') {
      if (
        dependants === 0 &&
        typeof d.facts.stayDays === 'number' &&
        d.facts.stayDays > 0 &&
        f.annual
      ) {
        const days = BigInt(Math.min(365, d.facts.stayDays));
        living = (money(f.annual) * days + 364n) / 365n;
        notes.push(
          'Living cost prorated by days/365, rounded upward to one minor unit.',
        );
      } else
        notes.push(
          'Accompanying-family, annual-income and sponsored alternatives require current pathway review.',
        );
    }
    if (f.strategy === 'uk') {
      if (
        typeof d.facts.london === 'boolean' &&
        months !== null &&
        months > 0 &&
        dependants === 0 &&
        f.london &&
        f.outsideLondon
      ) {
        living =
          money(d.facts.london ? f.london : f.outsideLondon) *
          BigInt(Math.min(9, months));
      } else
        notes.push(
          'Location, course months and dependant eligibility/maintenance must be established.',
        );
      if (d.facts.uk12Months !== false) {
        living = null;
        notes.push(
          'Twelve-month UK residence exemption or unknown status requires exact verification.',
        );
      }
      if (d.facts.fundingRoute === 'cash') {
        const start = d.facts.holdingStart,
          end = d.facts.holdingEnd,
          apply = d.facts.applicationDate;
        if (
          typeof start === 'string' &&
          typeof end === 'string' &&
          typeof apply === 'string'
        ) {
          const days = (Date.parse(end) - Date.parse(start)) / 86400000 + 1,
            age = (Date.parse(apply) - Date.parse(end)) / 86400000;
          add(
            'holding-period',
            '28-day evidence window',
            days >= 28 && age >= 0 && age <= 31 ? 'manual' : 'unmet',
            days >= 28 && age >= 0 && age <= 31
              ? 'Declared dates fit the window, but continuous minimum balances and acceptable ownership/evidence require review. A closing balance cannot prove continuity.'
              : 'The declared holding/evidence dates do not meet the 28-day/31-day window.',
            f.source,
          );
        } else
          add(
            'holding-period',
            '28-day evidence window',
            'missing_information',
            'Enter holding start/end and intended application date; continuous balances still require evidence review.',
            f.source,
          );
      } else
        add(
          'funding-route',
          'Financial evidence route',
          'manual',
          'Cash holding rules and loan/official-sponsorship alternatives must be applied to the correct evidence route.',
          f.source,
        );
    }
    if (f.strategy === 'manual')
      notes.push(
        'No universal UAE bank-balance threshold is asserted. Verify the chosen sponsor/institution and authority requirements.',
      );
    const requiresTravel = ['canada', 'australia'].includes(f.strategy);
    const tuitionPeriodSupported =
      c.tuitionBasis === 'offer' ||
      c.tuitionBasis === 'annual' ||
      (c.tuitionBasis === 'programme' && months !== null && months <= 12);
    if (
      living !== null &&
      tuitionRemaining !== null &&
      tuitionPeriodSupported &&
      (!requiresTravel || c.travel !== undefined)
    )
      official =
        living + tuitionRemaining + (requiresTravel ? money(c.travel!) : 0n);
    else if (living !== null)
      notes.push(
        'Financial subtotal incomplete: establish tuition period/obligation and required travel. Whole-course fees cannot be treated as first-year fees for a longer programme.',
      );
  } else if (f && f.currency !== c.currency)
    notes.push(
      'Input currency differs from the official threshold. No reliable dated conversion configured; no cross-currency financial decision.',
    );
  const total =
    tuitionRemaining === null
      ? null
      : tuitionRemaining +
        [
          'living',
          'travel',
          'insurance',
          'visaFees',
          'healthSurcharge',
          'other',
          'contingency',
        ].reduce((sum, k) => sum + money(c[k as keyof typeof c] || '0'), 0n);
  const grouped: Record<
    string,
    { declared: bigint; documentSupported: bigint; manual: bigint }
  > = {};
  const fundResults = d.funds.map((fund) => {
    const a = money(fund.amount);
    const g = (grouped[fund.currency] ??= {
      declared: 0n,
      documentSupported: 0n,
      manual: 0n,
    });
    g.declared += a;
    const refs = evidence.filter(
      (e) =>
        fund.evidenceIds.includes(e.documentId) &&
        [
          'financial',
          'sponsorship',
          'loan_sanction',
          'scholarship',
          'gic',
        ].includes(e.kind),
    );
    const supported = refs.some((e) => {
      if (!['student_confirmed', 'human_reviewed'].includes(e.status))
        return false;
      const fields = (e.fields || []) as { key: string; normalized: unknown }[];
      const currency = fields.find((x) => x.key === 'currency')?.normalized;
      const amount = fields.find((x) =>
        [
          'closingBalance',
          'availableBalance',
          'loanAmount',
          'closing_balance',
          'available_balance',
          'loan_amount',
        ].includes(x.key),
      )?.normalized;
      try {
        return (
          currency === fund.currency &&
          amount !== undefined &&
          money(String(amount)) >= a
        );
      } catch {
        return false;
      }
    });
    if (supported) g.documentSupported += a;
    const reasons: string[] = [];
    if (!fund.owner.trim() || !fund.assetRef.trim())
      reasons.push('Complete the owner and private asset reference.');
    if (!supported)
      reasons.push(
        'Missing compatible confirmed current-version amount/currency evidence. A document link alone does not support the declared amount.',
      );
    for (const e of refs) {
      const fields = (e.fields || []) as { key: string; normalized: unknown }[];
      const currency = fields.find((f) => f.key === 'currency')?.normalized;
      const balance = fields.find((f) =>
        [
          'closingBalance',
          'closing_balance',
          'availableBalance',
          'available_balance',
        ].includes(f.key),
      )?.normalized;
      if (currency === fund.currency && balance !== undefined) {
        try {
          if (money(String(balance)) < a)
            reasons.push(
              'Declared amount exceeds the linked confirmed balance; reconcile the evidence.',
            );
        } catch {
          reasons.push('Confirmed balance format requires review.');
        }
      }
    }
    if (fund.status !== 'available')
      reasons.push(
        'Not declared available; proposed/applied/sanctioned credit is not automatically accessible funding.',
      );
    if (['property', 'income'].includes(fund.kind))
      reasons.push(
        'Non-liquid asset or expected income is not counted as available visa funds.',
      );
    if (
      fund.availableOn &&
      fund.availableOn > String(d.facts.applicationDate || today)
    )
      reasons.push('Availability is after the assessment/application date.');
    if (fund.restrictions)
      reasons.push('Availability restrictions need review.');
    if (['parent', 'sponsor'].includes(fund.kind) && !fund.sponsorId)
      reasons.push('Link the relevant sponsor record and declaration.');
    g.manual += a;
    return {
      id: fund.id,
      kind: fund.kind,
      amount: fund.amount,
      currency: fund.currency,
      status: 'manual' as const,
      documentSupported: supported,
      reasons: [
        ...reasons,
        'Ownership, genuine access, source and destination acceptability are not established by OCR or a student checkbox.',
      ],
      evidence: refs.map((e) => e.documentId),
    };
  });
  for (const s of d.sponsors)
    if (!s.declaration || !s.evidenceIds.length)
      add(
        'sponsor-' + s.id,
        'Sponsor evidence',
        'missing_evidence',
        'Provide the sponsor declaration, relationship, financial support, commitments and supporting evidence. No invented salary ratio applies.',
      );
  if (d.facts.refusalHistory === true)
    add(
      'immigration-history',
      'Immigration history',
      'manual',
      'Review voluntarily disclosed history with an appropriately authorized professional. No rejection probability is inferred.',
    );
  const funding = Object.fromEntries(
    Object.entries(grouped).map(([currency, g]) => [
      currency,
      {
        declared: decimal(g.declared),
        documentSupported: decimal(g.documentSupported),
        requiringManualReview: decimal(g.manual),
        acceptedByVisaRules: null,
      },
    ]),
  );
  const declared = grouped[c.currency]?.declared || 0n;
  const checklist = (b?.rules || []).flatMap((r) =>
    r.requiredEvidence.map((kind) => ({
      requirement: r.key,
      kind,
      source: r.source,
      documents: evidence.filter((e) => e.kind === kind),
      status:
        results.find((x) => x.key === r.key)?.status || 'rule_unavailable',
    })),
  );
  const unresolved = results.filter(
    (r) => !['met', 'not_applicable'].includes(r.status),
  );
  const status =
    !applicable ||
    results.some((r) =>
      ['missing_information', 'rule_unavailable'].includes(r.status),
    )
      ? 'insufficient_information'
      : results.some((r) => ['unmet', 'missing_evidence'].includes(r.status))
        ? 'additional_preparation_required'
        : results.some((r) => r.status === 'manual') || d.funds.length
          ? 'professional_review_recommended'
          : 'published_requirements_appear_satisfied';
  return {
    status,
    results,
    checklist,
    finance: {
      currency: c.currency,
      remainingTuition:
        tuitionRemaining === null ? null : decimal(tuitionRemaining),
      publishedLivingSubtotal: living === null ? null : decimal(living),
      publishedFinancialSubtotal: official === null ? null : decimal(official),
      estimatedStudyCost: total === null ? null : decimal(total),
      estimatedCostIncomplete:
        tuitionRemaining === null ||
        ['living', 'travel', 'insurance', 'visaFees', 'other', 'contingency',
          ...(d.country === 'GB' ? ['healthSurcharge'] : [])]
          .some((key) => c[key as keyof typeof c] === undefined),
      byCurrency: funding,
      declaredPlanningShortfall:
        total === null
          ? null
          : decimal(total > declared ? total - declared : 0n),
      publishedSubtotalVsDeclaredGap:
        official === null
          ? null
          : decimal(official > declared ? official - declared : 0n),
      acceptedFundingShortfall: null,
      conversion:
        'Unavailable: original currencies retained; no invented exchange rates.',
      notes,
    },
    coverage: {
      profileInformation: Object.keys(d.facts).length,
      documentItems: checklist.length,
      confirmedDocumentItems: checklist.filter((c) =>
        c.documents.some((e) =>
          ['student_confirmed', 'human_reviewed'].includes(e.status),
        ),
      ).length,
      publishedRequirementCounts: Object.fromEntries(
        [
          'met',
          'unmet',
          'missing_information',
          'missing_evidence',
          'manual',
          'not_applicable',
          'rule_unavailable',
        ].map((s) => [s, results.filter((r) => r.status === s).length]),
      ),
      completeRuleCoverage: b?.coverageComplete || false,
    },
    funding: fundResults,
    nextActions: unresolved
      .map((r) => ({
        requirement: r.key,
        action: r.reason,
        priority:
          r.status === 'unmet' ? 1 : r.status === 'missing_evidence' ? 2 : 3,
      }))
      .sort((a, b) => a.priority - b.priority),
    disclaimer:
      'Informational visa preparation and planning, not a visa decision, immigration advice or authenticity certification. Declared/document-linked funds are not necessarily acceptable visa evidence. Human review does not guarantee authority acceptance.',
  };
}
