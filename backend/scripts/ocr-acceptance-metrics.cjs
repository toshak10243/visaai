// No provider, filesystem or database side effects. Original machine readings only.
const own = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
function reading(result, path) {
  if (
    typeof path !== 'string' ||
    path.length > 220 ||
    !/^(fields|resume|tables|classification)\.[A-Za-z0-9_.-]+$/.test(path)
  )
    throw Error('Invalid annotation path');
  const keys = path.split('.');
  if (keys.some((k) => ['__proto__', 'constructor', 'prototype'].includes(k)))
    throw Error('Unsafe annotation path');
  if (keys[0] === 'classification') {
    if (path !== 'classification.document')
      throw Error('Unsupported classification annotation');
    return result.detectedType ?? null;
  }
  if (keys[0] === 'fields') {
    if (keys.length !== 2) throw Error('Field path must name one field');
    return result.fields.find((f) => f.key === keys[1])?.normalized ?? null;
  }
  let value = result;
  for (const key of keys) {
    if (!own(value, key)) return null;
    value = value[key];
  }
  if (value != null && !['string', 'number', 'boolean'].includes(typeof value))
    throw Error('Annotate scalar leaves, not whole records');
  return value ?? null;
}
const normalized = (v) =>
  v == null ? null : String(v).normalize('NFKC').trim().replace(/\s+/gu, ' ');
function score(result, annotations) {
  if (!Array.isArray(annotations.entries) || annotations.entries.length > 5000)
    throw Error('Bounded entries required');
  const seen = new Set(),
    outcomes = [];
  for (const item of annotations.entries) {
    if (seen.has(item.path)) throw Error('Duplicate annotation path');
    seen.add(item.path);
    if (item.reviewed !== true) continue;
    if (
      typeof item.critical !== 'boolean' ||
      (!['string', 'number', 'boolean'].includes(typeof item.expected) &&
        item.expected !== null)
    )
      throw Error('Reviewed expected scalar or null required');
    if (typeof item.expected === 'string' && item.expected.length > 2000)
      throw Error('Expected value too long');
    if (typeof item.expected === 'string' && !item.expected.trim())
      throw Error(
        'Use null for genuinely absent values; blank expectations are not ground truth',
      );
    const actual = reading(result, item.path),
      expected = normalized(item.expected),
      value = normalized(actual);
    const absent = value === null || value === '';
    const outcome =
      expected === null
        ? absent
          ? 'CORRECT_ABSENCE'
          : 'FALSE_FILLED'
        : absent
          ? 'MISSING'
          : value === expected
            ? 'MATCH'
            : 'INCORRECT';
    const key = item.path.startsWith('fields.') ? item.path.slice(7) : null;
    const missingFlagged = key
      ? result.fields.some(
          (f) =>
            f.key === key && (f.origin === 'missing' || f.normalized == null),
        )
      : null;
    outcomes.push({
      path: item.path,
      critical: item.critical,
      expected: item.expected,
      actual,
      outcome,
      missingFlagged,
    });
  }
  const fraction = (matched, total) => ({
    matched,
    total,
    accuracy: total ? matched / total : null,
  });
  const present = outcomes.filter((x) => x.expected !== null),
    critical = present.filter((x) => x.critical),
    tables = present.filter((x) => x.path.startsWith('tables.')),
    nested = present.filter((x) => x.path.startsWith('resume.'));
  const absent = outcomes.filter((x) => x.expected === null),
    absentFields = absent.filter((x) => x.path.startsWith('fields.'));
  return {
    schemaVersion: 1,
    scoring:
      'NFKC and whitespace only; case/number/date/unit differences preserved; no matching alternative or student correction substituted',
    criticalFields: fraction(
      critical.filter((x) => x.outcome === 'MATCH').length,
      critical.length,
    ),
    allPresentValues: fraction(
      present.filter((x) => x.outcome === 'MATCH').length,
      present.length,
    ),
    tableCells: fraction(
      tables.filter((x) => x.outcome === 'MATCH').length,
      tables.length,
    ),
    nestedValues: fraction(
      nested.filter((x) => x.outcome === 'MATCH').length,
      nested.length,
    ),
    expectedAbsence: fraction(
      absent.filter((x) => x.outcome === 'CORRECT_ABSENCE').length,
      absent.length,
    ),
    missingFieldDetection: fraction(
      absentFields.filter((x) => x.missingFlagged === true).length,
      absentFields.length,
    ),
    missingPresentValues: present.filter((x) => x.outcome === 'MISSING').length,
    incorrectlyFilledAbsentValues: absent.filter(
      (x) => x.outcome === 'FALSE_FILLED',
    ).length,
    unreviewed: annotations.entries.length - outcomes.length,
    outcomes,
    processingMs: Number.isFinite(result.durationMs) ? result.durationMs : null,
    unsupportedLayouts: annotations.unsupportedLayouts || [],
    limitations: [
      'Only explicitly reviewed annotations count. Zero denominators are unknown, not 100%.',
      'Missing-field detection here measures explicitly annotated absent scalar fields, not comprehensive document completeness.',
      'Table/nested paths must be manually aligned by the annotator; indices do not establish correct record relationships.',
      'Timing is the saved pipeline duration; queue/end-to-end durations are recorded separately. No universal accuracy or authenticity claim.',
    ],
  };
}
function template(result) {
  const entries = result.fields.map((f) => ({
    path: 'fields.' + f.key,
    reviewed: false,
    critical: false,
    expected: null,
  }));
  function walk(value, path) {
    if (
      value == null ||
      ['string', 'number', 'boolean'].includes(typeof value)
    ) {
      entries.push({ path, reviewed: false, critical: false, expected: null });
      return;
    }
    if (typeof value === 'object')
      for (const [k, v] of Object.entries(value)) {
        if (
          ['source', 'cellEvidence', 'reviewRequired', 'limitations'].includes(
            k,
          )
        )
          continue;
        walk(v, path + '.' + k);
      }
  }
  entries.push({
    path: 'classification.document',
    reviewed: false,
    critical: false,
    expected: null,
  });
  if (result.resume) walk(result.resume, 'resume');
  for (const [t, table] of result.tables.entries())
    for (const [r, row] of table.rows.entries())
      for (const [c] of row.cells.entries())
        entries.push({
          path: `tables.${t}.rows.${r}.cells.${c}`,
          reviewed: false,
          critical: false,
          expected: null,
        });
  return {
    schemaVersion: 1,
    annotationInstructions:
      'Read the original. For each scored scalar set reviewed=true, critical explicitly, expected to the printed canonical value, or null only if genuinely absent. Add paths for omitted fields/records/cells. Never copy OCR blindly. Use unsupportedLayouts for unreadable/unsupported regions; annotate every relevant cell to measure full table coverage.',
    entries,
    unsupportedLayouts: [],
  };
}
module.exports = { reading, score, template };
