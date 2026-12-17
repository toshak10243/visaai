import { ConfigService } from '@nestjs/config';
import { EmailService } from '../email/email.service';
describe('pending document email rendering', () => {
  const render = (text: string) => {
    const service = Object.create(EmailService.prototype) as any;
    service.config = new ConfigService({
      FRONTEND_URL: 'http://localhost:3000',
    });
    return service.documentRequestTemplate(text) as string;
  };
  it('renders the bounded private CTA, expiry and escaped instructions without sending mail', () => {
    const html = render(
      'Hi <img src=x onerror=alert(1)>\nPending document: Passport\nUpload pending document: http://localhost:3000/document-upload#' +
        'a'.repeat(64) +
        '\nLink expires: 2026-12-19',
    );
    expect(html).toContain('Upload pending document</a>');
    expect(html).toContain('Link expires');
    expect(html).toContain('&lt;img');
    expect(html).not.toContain('<img src=x');
  });
  it('does not create a button for another origin or arbitrary route', () => {
    expect(
      render(
        'Upload pending document: https://attacker.test/document-upload#abc',
      ),
    ).not.toContain('class="btn"');
    expect(
      render('Upload pending document: http://localhost:3000/elsewhere#abc'),
    ).not.toContain('class="btn"');
  });
});
