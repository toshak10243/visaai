// Deterministic consistency checks. Never a document authenticity/visa decision.
export interface EvidenceCheck {
  code: string;
  status: 'consistent' | 'mismatch' | 'unknown';
  reason: string;
  evidence: { line: number; text: string }[];
}
export const CHECK_VERSION = 'document-consistency-v1';
export const MRZ_SOURCE =
  'https://www.icao.int/publications/documents/9303_p4_cons_en.pdf';
export function mrzDigit(text: string) {
  return (
    [...text].reduce(
      (sum, c, i) =>
        sum +
        (c === '<' ? 0 : /\d/.test(c) ? Number(c) : c.charCodeAt(0) - 55) *
          [7, 3, 1][i % 3],
      0,
    ) % 10
  );
}
export function evidenceChecks(
  raw: string,
  documentType: string,
  now = new Date(),
): EvidenceCheck[] {
  const lines = raw
    .replace(/\r/g, '')
    .split('\n')
    .map((text, index) => ({ line: index + 1, text: text.trim() }));
  const checks: EvidenceCheck[] = [];
  const add = (
    code: string,
    status: EvidenceCheck['status'],
    reason: string,
    evidence: EvidenceCheck['evidence'] = [],
  ) => checks.push({ code, status, reason, evidence });
  if (documentType === 'passport') {
    const start = lines.findIndex(
      (l, i) =>
        /^P[A-Z<][A-Z<]{3}[A-Z<]{39}$/.test(l.text) &&
        /^[A-Z0-9<]{44}$/.test(lines[i + 1]?.text || ''),
    );
    if (start < 0)
      add(
        'passport_td3_mrz',
        'unknown',
        'A complete two-line TD3 MRZ was not identified. Other formats and OCR errors require manual review.',
      );
    else {
      const a = lines[start],
        b = lines[start + 1],
        s = b.text;
      for (const [code, body, digit] of [
        ['number', s.slice(0, 9), s[9]],
        ['birth', s.slice(13, 19), s[19]],
        ['expiry', s.slice(21, 27), s[27]],
        ['optional', s.slice(28, 42), s[42]],
        [
          'composite',
          s.slice(0, 10) + s.slice(13, 20) + s.slice(21, 43),
          s[43],
        ],
      ]) {
        if (digit === '<' && code === 'number')
          add(
            'mrz_' + code,
            'unknown',
            'Extended passport numbering requires manual review.',
            [b],
          );
        else {
          const expected =
            code === 'optional' && /^<+$/.test(body) && digit === '<'
              ? '<'
              : String(mrzDigit(body));
          add(
            'mrz_' + code,
            digit === expected ? 'consistent' : 'mismatch',
            digit === expected
              ? 'MRZ check digit is internally consistent; this does not verify the issuer.'
              : 'MRZ check digit mismatch; check the scan and original before drawing a conclusion.',
            [a, b],
          );
        }
      }
    }
  }
  // Only explicitly labelled YYYY-MM-DD dates are interpreted. Ambiguous dates stay unknown.
  for (const [label, code] of [
    ['Date of Birth', 'birth_date'],
    ['Date of Expiry', 'expiry_date'],
  ] as const) {
    const row = lines.find((l) =>
      new RegExp('^' + label + '\\s*[:：]', 'i').test(l.text),
    );
    if (row) {
      const value = row.text.split(/[:：]/).slice(1).join(':').trim();
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
      if (!match) {
        add(
          code,
          'unknown',
          'Date format is ambiguous or unsupported; confirm the date manually.',
          [row],
        );
        continue;
      }
      const date = new Date(value + 'T00:00:00Z');
      if (
        !Number.isFinite(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
      )
        add(code, 'mismatch', 'Date is not a valid calendar date.', [row]);
      else if (code === 'birth_date' && date > now)
        add(code, 'mismatch', 'Birth date is in the future.', [row]);
      else if (code === 'expiry_date' && value < now.toISOString().slice(0, 10))
        add(
          code,
          'mismatch',
          'The labelled document expiry date has passed. Country-specific validity requirements are not assessed.',
          [row],
        );
      else
        add(
          code,
          'consistent',
          'The labelled date passes the basic calendar check; no country-specific validity rule was applied.',
          [row],
        );
    }
  }
  if (['transcript', 'marksheet_10', 'marksheet_12'].includes(documentType)) {
    const row = lines.find((l) =>
      /^(?:Percentage|Total Marks)\s*[:：]/i.test(l.text),
    );
    const value = row?.text.split(/[:：]/)[1]?.trim() || '';
    const pct = /^(-?\d{1,6}(?:\.\d{1,4})?)\s*%$/.exec(value),
      ratio =
        /^(-?\d{1,6}(?:\.\d{1,4})?)\s*\/\s*(-?\d{1,6}(?:\.\d{1,4})?)$/.exec(
          value,
        );
    if (pct)
      add(
        'marks_range',
        Number(pct[1]) >= 0 && Number(pct[1]) <= 100
          ? 'consistent'
          : 'mismatch',
        'Percentage must be between zero and 100; grading equivalence is not inferred.',
        [row!],
      );
    else if (ratio)
      add(
        'marks_range',
        Number(ratio[1]) >= 0 &&
          Number(ratio[2]) > 0 &&
          Number(ratio[1]) <= Number(ratio[2])
          ? 'consistent'
          : 'mismatch',
        'Earned marks must not exceed a positive maximum. This does not validate the institution or grade.',
        [row!],
      );
    else
      add(
        'marks_range',
        'unknown',
        'An explicitly labelled percentage or earned/maximum marks was not found. Table extraction needs manual review.',
      );
  }
  if (documentType === 'bank_statement') {
    const labels = [
      'Opening Balance',
      'Total Credits',
      'Total Debits',
      'Closing Balance',
    ];
    const evidence = labels.map((label) =>
      lines.find((l) =>
        new RegExp('^' + label + '\\s*[:：]', 'i').test(l.text),
      ),
    );
    const amounts = evidence.map((row) => {
      const v = row?.text.split(/[:：]/)[1]?.trim() || '';
      if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(v)) return null;
      const [whole, fraction = ''] = v.split('.');
      return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    });
    if (amounts.some((v) => v === null))
      add(
        'bank_arithmetic',
        'unknown',
        'Four unambiguous labelled decimal balances/totals are required in the same currency. No transaction table, currency conversion or financial coverage is inferred.',
        evidence.filter((e) => !!e),
      );
    else
      add(
        'bank_arithmetic',
        amounts[0]! + amounts[1]! - amounts[2]! === amounts[3]
          ? 'consistent'
          : 'mismatch',
        'Opening balance plus total credits minus total debits must equal closing balance. Verify source currency and statement period manually.',
        evidence.filter((e) => !!e),
      );
  }
  return checks;
}
