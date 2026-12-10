import { evidenceChecks, mrzDigit } from './evidence-checks';
describe('evidence-linked consistency checks', () => {
  const mrz =
    'P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL898902C36UTO7408122F1204159ZE184226B<<<<<10';
  it('checks ICAO TD3 example digits without an authenticity verdict', () => {
    expect(mrzDigit('L898902C3')).toBe(6);
    expect(
      evidenceChecks(mrz, 'passport').every((c) => c.status === 'consistent'),
    ).toBe(true);
  });
  it('does not silently fix OCR characters', () => {
    expect(
      evidenceChecks(mrz.replace('L898902C36', 'L898902C35'), 'passport').some(
        (c) => c.status === 'mismatch',
      ),
    ).toBe(true);
  });
  it('keeps partial MRZ unknown', () =>
    expect(evidenceChecks('P<INDPARTIAL', 'passport')[0].status).toBe(
      'unknown',
    ));
  it('detects invalid and expired ISO dates but leaves ambiguous dates unknown', () => {
    expect(
      evidenceChecks('Date of Birth: 2024-02-30', 'passport').some(
        (c) => c.code === 'birth_date' && c.status === 'mismatch',
      ),
    ).toBe(true);
    expect(
      evidenceChecks('Date of Expiry: 2020-01-01', 'passport').some(
        (c) => c.code === 'expiry_date' && c.status === 'mismatch',
      ),
    ).toBe(true);
    expect(
      evidenceChecks('Date of Birth: 01/02/2000', 'passport').some(
        (c) => c.code === 'birth_date' && c.status === 'unknown',
      ),
    ).toBe(true);
  });
  it('flags impossible marks', () =>
    expect(evidenceChecks('Percentage: 182%', 'transcript')[0].status).toBe(
      'mismatch',
    ));
  it('calculates bank arithmetic with decimal minor units', () => {
    expect(
      evidenceChecks(
        'Opening Balance: 0.10\nTotal Credits: 0.20\nTotal Debits: 0.00\nClosing Balance: 0.30',
        'bank_statement',
      )[0].status,
    ).toBe('consistent');
    expect(
      evidenceChecks(
        'Opening Balance: 100\nTotal Credits: 50\nTotal Debits: 20\nClosing Balance: 900',
        'bank_statement',
      )[0].status,
    ).toBe('mismatch');
  });
  it('does not guess missing transaction totals', () =>
    expect(
      evidenceChecks('Bank table without labels', 'bank_statement')[0].status,
    ).toBe('unknown'));
});
