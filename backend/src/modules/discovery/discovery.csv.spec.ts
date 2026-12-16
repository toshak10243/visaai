import { parseCatalogueCsv } from './discovery.csv';

describe('Lossless bounded catalogue CSV', () => {
  const encode = (r: unknown) =>
    '"' + JSON.stringify(r).replace(/"/g, '""') + '"';
  it('preserves nested rules, commas, Unicode and embedded newlines', () => {
    const record = {
      slug: 'sample',
      facts: {
        title: 'Science, MSc',
        overview: 'line\nnext é',
        requirements: [{ minimum: 6.5 }],
      },
    };
    expect(
      parseCatalogueCsv('\uFEFFrecord_json\r\n' + encode(record) + '\r\n'),
    ).toEqual([record]);
  });
  it.each([
    'record_json\n"unclosed',
    'wrong\n{}',
    'record_json\n{},{}',
    'record_json\n"{}"x',
    'record_json\nnot-json',
  ])('rejects malformed transport %s', (s) =>
    expect(() => parseCatalogueCsv(s)).toThrow(),
  );
  it('rejects empty, oversized and excessive batches', () => {
    for (const s of [
      'record_json\n',
      'a'.repeat(1_000_001),
      'record_json\n' + '{}\n'.repeat(101),
    ])
      expect(() => parseCatalogueCsv(s)).toThrow();
  });
});
