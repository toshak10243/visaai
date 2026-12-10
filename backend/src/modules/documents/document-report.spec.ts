import { renderDocumentReport } from './document-report';
describe('private document report', () => {
  it('escapes active content supplied through OCR, filenames and reviewer text', () => {
    const html = renderDocumentReport({
      name: '</pre><script>alert(1)</script>',
      reason: '<img src=x onerror=alert(1)>',
    });
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('do not establish authenticity');
  });
});
