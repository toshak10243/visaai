import { REPORT_BRAND_SYMBOL } from './brand';
export function escapeReportText(value: unknown): string {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );
}
export function renderDocumentReport(snapshot: Record<string, unknown>) {
  // All student/OCR/reviewer content is escaped. No external resources or scripts.
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DigiAbroad document preparation report</title><style>body{font:16px system-ui;margin:2rem auto;padding:1rem;max-width:900px;color:#142b4b}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:13px monospace}h1{font-size:24px}@media print{body{margin:0}}</style></head><body><img width="40" height="40" alt="DigiAbroad" src="' + REPORT_BRAND_SYMBOL + '"><p>digiabroad.com</p><h1>DigiAbroad document preparation report</h1><p>Private report. Contains personal information: share only with authorized recipients.</p><p>OCR extraction and consultant preparation review do not establish authenticity, admission eligibility or visa approval. Status and history are a snapshot at export time.</p><p>Use your browser print dialog to save this report as PDF.</p><pre>' +
    escapeReportText(JSON.stringify(snapshot, null, 2)) +
    '</pre></body></html>'
  );
}
