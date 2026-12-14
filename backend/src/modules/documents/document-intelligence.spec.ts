import {
  normalizedCompare,
  validateIntelligenceResult,
} from './document-intelligence.service';
describe('document intelligence contracts', () => {
  it('distinguishes absent data and normalized matches without identity inference', () => {
    expect(normalizedCompare(null, 'Asha')).toBe('MISSING_IN_DOCUMENT');
    expect(normalizedCompare('Asha', null)).toBe('MISSING_IN_PROFILE');
    expect(normalizedCompare('Asha Sharma', 'asha sharma')).toBe(
      'NORMALIZED_MATCH',
    );
    expect(normalizedCompare('A Sharma', 'Asha Sharma')).toBe('MISMATCH');
    expect(normalizedCompare('7.0',7,'decimal')).toBe('NORMALIZED_MATCH');
  });
  const base = () => ({
    schemaVersion: 'ocr-v2',
    status: 'COMPLETED',
    authenticityVerified: false,
    issuerVerification: 'NOT_PERFORMED',
    rawText: 'SPECIMEN',
    pages: [],
    fields: [],
    findings: [],
    tables: [],
    aiFallback: { enabled: false, externalRequests: 0 },
  });
  it('rejects issuer/authenticity claims and unapproved external requests', () => {
    expect(() =>
      validateIntelligenceResult({ ...base(), authenticityVerified: true }),
    ).toThrow();
    expect(() =>
      validateIntelligenceResult({
        ...base(),
        aiFallback: { enabled: true, externalRequests: 1 },
      }),
    ).toThrow();
  });
  it('rejects duplicate fields and out-of-bound result payloads', () => {
    expect(() =>
      validateIntelligenceResult({
        ...base(),
        fields: [
          { key: 'name', original: 'A', normalized: 'A' },
          { key: 'name', original: 'B', normalized: 'B' },
        ],
      }),
    ).toThrow();
    expect(() =>
      validateIntelligenceResult({ ...base(), rawText: 'x'.repeat(250001) }),
    ).toThrow();
  });
  it('allows missing values without generating confidence', () => {
    const r = validateIntelligenceResult({
      ...base(),
      fields: [{ key: 'name', original: null, normalized: null }],
    });
    expect(r.fields[0].normalized).toBeNull();
  });
});
