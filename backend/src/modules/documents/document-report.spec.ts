import { renderDocumentReport } from './document-report';
describe('private document report', () => {
  it('exports complete structured values independently of editor viewport and preserves final claims', () => {
    const summary = Array.from({length:30},(_,index)=>'Synthetic summary line '+index).join('\n');
    const responsibilities = Array.from({length:3},(_,index)=>('Complete responsibility '+index+' with printed continuation. ').repeat(8));
    const snapshot = {ocr:{fields:[{key:'summary',normalized:summary}],resume:{employment:[{responsibilities}],skills:['Python','React'],projects:['Example Shop supports 100+ recorded requests.']}},confirmedOcr:null};
    const html = renderDocumentReport(snapshot);
    const parsed = JSON.parse(html.match(/<pre>([\s\S]*?)<\/pre>/)![1].replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&'));
    expect(parsed).toEqual(snapshot);
    expect(html).toContain('Synthetic summary line 29');
    expect(html).toContain('100+');
    expect(html).not.toContain('<textarea');
  });
  it('escapes active content supplied through OCR, filenames and reviewer text', () => {
    const html = renderDocumentReport({
      name: '</pre><script>alert(1)</script>',
      reason: '<img src=x onerror=alert(1)>',
    });
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html.match(/<img /g)).toHaveLength(1);
    expect(html).toContain('src="data:image/webp;base64,');
    expect(html).toContain('DigiAbroad document preparation report');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('do not establish authenticity');
  });
});
