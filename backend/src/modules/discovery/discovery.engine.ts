import {
  DEFAULT_WEIGHTS,
  ProgrammeFacts,
  Preferences,
  Check,
  normal,
  subjectTerms,
  feeAcademicYears,
} from './discovery.model';
export interface Academic {
  qualification?: string;
  subject?: string;
  score?: number;
  scale?: string;
  completed?: boolean;
}
export interface StudentEvidence {
  academics: Academic[];
  english: {
    test: string;
    overall: number;
    sections?: Record<string, number>;
    date?: string;
    expiry?: string;
  }[];
  workMonths?: number;
  provenance: string[];
  revision: number;
}
export function completedWorkMonths(
  records: {
    type: string;
    startDate?: string;
    endDate?: string;
    current?: boolean;
  }[],
  now = new Date(),
): number | undefined {
  if (records.some((r) => r.type === 'Fresher'))
    return records.some((r) => r.type === 'Full-time') ? undefined : 0;
  const eligible = records.filter((r) => r.type === 'Full-time');
  if (!eligible.length) return undefined;
  const months = new Set<number>(),
    current = now.getUTCFullYear() * 12 + now.getUTCMonth();
  for (const r of eligible) {
    if (!r.startDate || (!r.current && !r.endDate)) return undefined;
    const start = new Date(r.startDate),
      end = r.current ? now : new Date(r.endDate!);
    if (
      !Number.isFinite(start.getTime()) ||
      !Number.isFinite(end.getTime()) ||
      end < start ||
      start > now
    )
      return undefined;
    let first =
      start.getUTCFullYear() * 12 +
      start.getUTCMonth() +
      (start.getUTCDate() === 1 ? 0 : 1);
    const last = Math.min(
      current - 1,
      end.getUTCFullYear() * 12 +
        end.getUTCMonth() -
        (end.getUTCDate() ===
        new Date(
          Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0),
        ).getUTCDate()
          ? 0
          : 1),
    );
    if (last - first > 1200) return undefined;
    for (; first <= last; first++) months.add(first);
  }
  return months.size;
}
export function evaluateProgramme(
  f: ProgrammeFacts,
  destination: string,
  city: string,
  p: Preferences,
  student: StudentEvidence,
  now = new Date(),
  weights = DEFAULT_WEIGHTS,
) {
  if (f.durationOptions?.length)
    f = {
      ...f,
      durationMonths: f.durationOptions.find((o) => o.intake === p.intake)
        ?.months,
    };
  const checks: Check[] = [],
    today = now.toISOString().slice(0, 10),
    month = today.slice(0, 7);
  const add = (
    key: string,
    status: Check['status'],
    reason: string,
    source?: string,
  ) => checks.push({ key, status, reason, source });
  if (f.admissionNotes?.length)
    add(
      'alternative-policies',
      'manual',
      'Published alternative entry, waiver or conditional policies require evidence-backed consultant review; they are not automatically assumed met.',
      f.admissionNotes[0].source,
    );
  for (const r of f.requirements) {
    if (r.field === 'manual') {
      add(r.key, 'manual', r.label, r.source);
      continue;
    }
    if (r.field === 'workMonths') {
      add(
        r.key,
        student.workMonths === undefined
          ? 'missing'
          : student.workMonths >= (r.minimum ?? Infinity)
            ? 'met'
            : 'unmet',
        r.label,
        r.source,
      );
      continue;
    }
    const qualificationRule = f.requirements.find(
      (r) => r.field === 'qualification',
    );
    const completed = student.academics.filter((a) => a.completed === true);
    const qualified = qualificationRule
      ? completed.filter((a) =>
          qualificationRule.accepted?.some(
            (v) => normal(v) === normal(a.qualification),
          ),
        )
      : completed;
    const candidates = r.field === 'qualification' ? completed : qualified;
    if (completed.length && !candidates.length) {
      add(
        r.key,
        'manual',
        'Qualification relationship or equivalence needs review before this requirement can be evaluated.',
        r.source,
      );
      continue;
    }
    if (!candidates.length) {
      add(
        r.key,
        'missing',
        'Add a completed qualification to your profile. ' + r.label,
        r.source,
      );
      continue;
    }
    if (r.field === 'qualification' || r.field === 'subject') {
      const vals = candidates
        .map((a) => (r.field === 'qualification' ? a.qualification : a.subject))
        .filter(Boolean);
      add(
        r.key,
        !vals.length
          ? 'missing'
          : vals.some((v) => r.accepted?.some((x) => normal(x) === normal(v)))
            ? 'met'
            : 'manual',
        r.label + ' Exact labels only; unlisted equivalence requires review.',
        r.source,
      );
    } else {
      const grades = candidates.filter(
        (a) => a.score !== undefined && a.scale === r.scale,
      );
      add(
        r.key,
        !candidates.some((a) => a.score !== undefined)
          ? 'missing'
          : !grades.length
            ? 'manual'
            : grades.some((a) => a.score! >= r.minimum!)
              ? 'met'
              : 'unmet',
        r.label + ' No grading-scale conversion is inferred.',
        r.source,
      );
    }
  }
  if (!f.requirements.length || !f.requirementsComplete)
    add(
      'requirements_coverage',
      'unavailable',
      'Published requirements have not been fully modelled; check the official programme page.',
    );
  if (!f.english.length)
    add(
      'english',
      'unavailable',
      'Accepted English tests or waiver conditions require source verification.',
    );
  else if (!student.english.length)
    add(
      'english',
      'missing',
      'Add your completed English test and individual section scores.',
    );
  else {
    const alternatives: Check[][] = f.english.flatMap((e) =>
      student.english
        .filter((t) => normal(t.test) === normal(e.test))
        .map((t) => {
          const rows: Check[] = [
            {
              key: 'english_overall',
              status: t.overall >= e.overall ? 'met' : 'unmet',
              reason: `${e.test}: overall minimum ${e.overall}`,
              source: e.source,
            },
          ];
          for (const [k, v] of Object.entries(e.sections || {}))
            rows.push({
              key: 'english_' + k,
              status:
                t.sections?.[k] === undefined
                  ? 'missing'
                  : t.sections[k] >= v
                    ? 'met'
                    : 'unmet',
              reason: `${e.test}: ${k} minimum ${v}`,
              source: e.source,
            });
          if (e.validityMonths) {
            const validFrom = t.date ? new Date(t.date) : null;
            const expires = validFrom ? new Date(validFrom) : null;
            if (expires)
              expires.setUTCMonth(expires.getUTCMonth() + e.validityMonths);
            rows.push({
              key: 'english_validity',
              status: !expires
                ? 'missing'
                : !Number.isFinite(expires.getTime())
                  ? 'manual'
                  : t.date! > today || expires < now
                    ? 'unmet'
                    : 'met',
              reason:
                'Test validity on assessment date; university may require validity at enrolment.',
              source: e.source,
            });
          }
          if (t.expiry && t.expiry < today)
            rows.push({
              key: 'english_expired',
              status: 'unmet',
              reason: 'Saved test expiry has passed.',
              source: e.source,
            });
          return rows;
        }),
    );
    if (!alternatives.length)
      add(
        'english',
        'manual',
        'Saved test is not in the modelled accepted list. Check other accepted tests/waiver conditions.',
      );
    else {
      const alternativePriority = (rows: Check[]) =>
        rows.every((r) => r.status === 'met')
          ? 0
          : rows.some((r) => r.status === 'missing' || r.status === 'manual')
            ? 1
            : 2;
      alternatives.sort(
        (a, b) =>
          alternativePriority(a) - alternativePriority(b) ||
          a.filter((x) => x.status !== 'met').length -
            b.filter((x) => x.status !== 'met').length,
      );
      checks.push(...alternatives[0]);
    }
  }
  const fresh =
    (now.getTime() - Date.parse(f.verifiedOn + 'T00:00:00Z')) / 86400000 <=
    f.staleAfterDays;
  if (!fresh)
    add(
      'freshness',
      'manual',
      'Programme sources are stale; request re-verification.',
    );
  const available = f.intakes.filter(
    (i) => i.month >= month && (!i.deadline || i.deadline >= today),
  );
  if (!f.intakes.length)
    add(
      'availability',
      'unavailable',
      'Next intake and deadline are not yet verified.',
    );
  else if (!available.length)
    add('availability', 'unmet', 'No modelled intake remains open.');
  else if (p.intake && !available.some((i) => i.month === p.intake))
    add(
      'intake',
      'manual',
      'Preferred intake is not among the verified open intakes.',
    );
  if (available.length && !available.some((i) => i.deadline))
    add(
      'deadline',
      'unavailable',
      'Application deadline is not modelled for the available intake.',
    );
  const fee = f.tuitionOptions?.length
    ? f.tuitionOptions.find((o) => o.intake === p.intake)?.fee
    : f.tuition;
  const feeYearCompatible =
    !p.intake ||
    (!!fee && feeAcademicYears(p.intake).includes(fee.academicYear));
  let budget: 'within' | 'over' | 'unknown' = 'unknown';
  let difference: number | null = null;
  if (
    p.tuitionBudget !== undefined &&
    fee &&
    fee.international &&
    feeYearCompatible &&
    fee.currency === p.currency &&
    fee.basis === p.budgetBasis
  ) {
    difference = p.tuitionBudget - fee.amount;
    budget = difference >= 0 ? 'within' : 'over';
  }
  const budgetNote =
    budget === 'unknown'
      ? 'Tuition budget cannot be compared: amount, international audience, currency, academic year or period is unavailable/incompatible. No exchange rate assumed.'
      : `${fee!.currency} ${Math.abs(difference!)} ${budget === 'within' ? 'within' : 'above'} your ${p.budgetBasis} tuition budget.`;
  const living = f.living;
  const compatibleTotal = !!(
    fee?.international &&
    feeYearCompatible &&
    living &&
    fee.currency === living.currency &&
    fee.basis === living.basis &&
    (f.mandatoryFees || []).every(
      (v) => v.currency === fee.currency && v.basis === fee.basis,
    )
  );
  const estimatedTotal = compatibleTotal
    ? fee!.amount +
      living!.amount +
      (f.mandatoryFees || []).reduce((sum, v) => sum + v.amount, 0)
    : null;
  const totalBudgetNote =
    estimatedTotal !== null &&
    p.totalBudget !== undefined &&
    p.currency === fee!.currency &&
    p.budgetBasis === fee!.basis
      ? `${fee!.currency} ${estimatedTotal} modelled tuition/living/mandatory fees; ${estimatedTotal <= p.totalBudget ? 'within' : 'above'} the supplied overall budget. Application fee and unmodelled costs are excluded.`
      : 'Overall affordability cannot be established from the available cost coverage and compatible budget. No missing amount is treated as zero.';
  const missing = checks.filter((c) =>
    ['missing', 'unavailable', 'manual'].includes(c.status),
  );
  const gaps = checks.filter((c) => c.status === 'unmet');
  const ratio = (rows: Check[]) =>
    rows.length && rows.every((r) => r.status === 'met' || r.status === 'unmet')
      ? rows.filter((r) => r.status === 'met').length / rows.length
      : null;
  const academic = ratio(
      checks.filter((c) => f.requirements.some((r) => r.key === c.key)),
    ),
    english = ratio(checks.filter((c) => c.key.startsWith('english')));
  const wanted = [p.subject, p.specialization, p.careerGoals]
    .filter(Boolean)
    .join(' ');
  const exact =
    normal(f.subject) === normal(p.subject) ||
    normal(f.title).includes(normal(p.subject || '__none__'));
  const relevant = wanted
    ? exact
      ? 1
      : subjectTerms(wanted).some((t) =>
            normal(
              f.title + ' ' + f.subject + ' ' + (f.specialization || ''),
            ).includes(t),
          )
        ? 0.7
        : 0
    : null;
  const components = {
    academic,
    relevance: relevant,
    budget: budget === 'unknown' ? null : budget === 'within' ? 1 : 0,
    english,
    destination: p.destinations.length
      ? p.destinations.includes(destination as never)
        ? 1
        : 0
      : null,
    timing:
      p.intake || p.maxDurationMonths
        ? !f.intakes.length || (p.maxDurationMonths && !f.durationMonths)
          ? null
          : (!p.intake || available.some((i) => i.month === p.intake)) &&
              (!p.maxDurationMonths || f.durationMonths! <= p.maxDurationMonths)
            ? 1
            : 0
        : null,
  };
  const knownWeight = Object.entries(components).reduce(
    (sum, [k, v]) =>
      sum + (v === null ? 0 : weights[k as keyof typeof weights]),
    0,
  );
  const score =
    knownWeight >= 60
      ? Math.round(
          Object.entries(components).reduce(
            (sum, [k, v]) =>
              sum + (v ?? 0) * weights[k as keyof typeof weights],
            0,
          ),
        )
      : null;
  const mandatory = gaps.length
    ? 'unmet'
    : missing.length
      ? 'needs_verification'
      : 'met';
  const category = gaps.length
    ? gaps.some((g) => g.key === 'availability')
      ? 'not_currently_matched'
      : 'ambitious'
    : mandatory === 'met' && score !== null && score >= 70 && budget !== 'over'
      ? 'strong'
      : 'potential';
  return {
    category,
    score,
    mandatory,
    checks,
    components,
    knownWeight,
    dataCompleteness: Math.round(
      (checks.filter((c) => c.status === 'met' || c.status === 'unmet').length /
        Math.max(1, checks.length)) *
        100,
    ),
    fresh,
    budget: { status: budget, difference, reason: budgetNote },
    totalCost: {
      amount: estimatedTotal,
      currency: compatibleTotal ? fee!.currency : null,
      basis: compatibleTotal ? fee!.basis : null,
      estimated: living?.estimated ?? null,
      reason: totalBudgetNote,
    },
    reasons: [
      relevant === null
        ? 'Choose a subject to improve relevance.'
        : relevant > 0
          ? 'Programme matches your subject or related study interests.'
          : 'Subject preference differs from this programme.',
      ...checks.filter((c) => c.status !== 'met').map((c) => c.reason),
      budgetNote,
    ],
    nextActions: [
      ...new Set(
        missing.map((c) =>
          c.status === 'missing'
            ? 'Complete missing profile information.'
            : 'Review the official requirements with a consultant.',
        ),
      ),
      gaps.length
        ? 'Discuss documented gaps or choose alternative programmes.'
        : 'Review programme details before applying.',
    ],
    cityPreference: p.city ? normal(city) === normal(p.city) : null,
    disclaimer:
      'Profile alignment is not an admission probability. Requirements are preliminary comparisons, not admission or visa approval.',
  };
}
