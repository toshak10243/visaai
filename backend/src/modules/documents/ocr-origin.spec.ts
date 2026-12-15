import { privateOcrOrigin } from './document-intelligence.service';
describe('private OCR transport origin', () => {
  it('normalizes an approved loopback origin', () =>
    expect(privateOcrOrigin('http://127.0.0.1:8000/')).toBe(
      'http://127.0.0.1:8000',
    ));
  it.each([
    'https://example.test',
    'http://localhost@evil.test',
    'http://user:secret@localhost:8000',
    'http://localhost:8000/api/v1',
    'file:///tmp/document',
    'http://localhost:8000/?target=external',
  ])('rejects non-approved transport configuration %s', (value) =>
    expect(() => privateOcrOrigin(value)).toThrow(),
  );
});
