const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  { score, reading, template } = require('./ocr-acceptance-metrics.cjs');
const result = {
  durationMs: 42,
  fields: [
    { key: 'name', normalized: 'Wrong', origin: 'extracted' },
    { key: 'dob', normalized: null, origin: 'missing' },
  ],
  tables: [{ rows: [{ cells: ['Math', '81'] }] }],
  resume: { education: [{ organization: 'School' }] },
};
const e = (path, expected, critical = false) => ({
  path,
  expected,
  critical,
  reviewed: true,
});
test('wrong and missing present values count against critical denominator', () => {
  const x = score(result, {
    entries: [
      e('fields.name', 'Right', true),
      e('fields.dob', '2000-01-01', true),
    ],
  });
  assert.equal(x.criticalFields.accuracy, 0);
  assert.equal(x.missingPresentValues, 1);
});
test('absent values and unsupported omissions are explicit, zero denominator unknown', () => {
  const x = score(result, {
    entries: [e('fields.dob', null), e('fields.name', null)],
  });
  assert.equal(x.expectedAbsence.accuracy, 0.5);
  assert.equal(x.missingFieldDetection.accuracy, 0.5);
  assert.equal(x.incorrectlyFilledAbsentValues, 1);
  assert.equal(x.criticalFields.accuracy, null);
});
test('nested and table cells scored independently without guessing alignment', () => {
  const x = score(result, {
    entries: [
      e('tables.0.rows.0.cells.1', '81'),
      e('resume.education.0.organization', 'School'),
    ],
  });
  assert.equal(x.tableCells.accuracy, 1);
  assert.equal(x.nestedValues.accuracy, 1);
});
test('unreviewed defaults never count as correct', () => {
  const x = score(result, template(result));
  assert.equal(x.allPresentValues.total, 0);
  assert.ok(x.unreviewed > 0);
});
test('duplicate and prototype paths rejected', () => {
  assert.throws(() =>
    score(result, { entries: [e('fields.name', 'x'), e('fields.name', 'y')] }),
  );
  assert.throws(() => reading(result, 'resume.__proto__.x'));
});
test('case and numeric ambiguity not normalized away', () => {
  const x = score(result, {
    entries: [
      e('tables.0.rows.0.cells.1', '81.0'),
      e('resume.education.0.organization', 'school'),
    ],
  });
  assert.equal(x.allPresentValues.matched, 0);
});
test('blank reviewed expectation cannot inflate a denominator', () => {
  assert.throws(() =>
    score(result, { entries: [e('fields.name', '  ', true)] }),
  );
});

test('document category can be annotated without altering the machine reading', () => {
  assert.equal(
    reading({ detectedType: 'UNKNOWN' }, 'classification.document'),
    'UNKNOWN',
  );
  assert.equal(
    score(
      { ...result, detectedType: 'passport' },
      { entries: [e('classification.document', 'academic', true)] },
    ).criticalFields.accuracy,
    0,
  );
});
