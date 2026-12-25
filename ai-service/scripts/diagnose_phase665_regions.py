"""Known exposed synthetic failures only. Never changes fields or annotations."""
import io,json,time,sys
from pathlib import Path
from PIL import Image,ImageOps
import pypdfium2 as pdfium
from app.document_intelligence.pipeline import analyze_local
from app.document_intelligence.engines import recognize_region

ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'docs/testing/results'
groups=[('phase663-heldout-manifest.json','phase663-heldout',['financial-7-jpeg','financial-7-scanned-pdf','financial-7-hybrid-pdf']),
        ('phase664-document-manifest.json','phase664-corpus',['final-heldout-14','final-heldout-20'])]
records=[]
for manifest,folder,ids in groups:
    data=json.loads((OUT/manifest).read_text(encoding='utf8'))
    for case in data['cases']:
        if case['id'] not in ids:continue
        blob=(ROOT/'.local-tools'/folder/case['file']).read_bytes();started=time.perf_counter()
        result=analyze_local(blob,'UNKNOWN');readings=[]
        for page in result['pages']:
            if page['method']=='pdf-text':continue
            if blob.startswith(b'%PDF'):
                pdf=pdfium.PdfDocument(blob);p=pdf[page['number']-1]
                bitmap=p.render(scale=page['width']/p.get_width());image=bitmap.to_pil().copy()
                bitmap.close();p.close();pdf.close()
            else:
                with Image.open(io.BytesIO(blob)) as raw:image=ImageOps.exif_transpose(raw).convert('RGB')
            try:
                fragments=[fragment for line in page['lines'] for fragment in (line.get('fragments') or [line])]
                # Deliberately inspect printed short numbers and fused text in
                # exposed failures. This diagnosis is not an automatic value rule.
                targets=[f for f in fragments if f.get('bbox') and
                    (f['text'].strip().isdigit() and len(f['text'].strip())<=3 or any(a.isalpha() and b.isdigit() for a,b in zip(f['text'],f['text'][1:])))]
                for token in targets[:12]:
                    box=token['bbox'];x0=max(0,int(min(v[0] for v in box))-5);x1=min(image.width,int(max(v[0] for v in box))+6)
                    y0=max(0,int(min(v[1] for v in box))-5);y1=min(image.height,int(max(v[1] for v in box))+6)
                    if x1<=x0 or y1<=y0:continue
                    with image.crop((x0,y0,x1,y1)) as crop:
                        with crop.resize((crop.width*2,crop.height*2)) as enlarged:
                            alternative,_=recognize_region(enlarged)
                            with enlarged.transpose(Image.Transpose.ROTATE_180) as inverted:reverse,_=recognize_region(inverted)
                    readings.append(dict(page=page['number'],original=token,
                        uprightAlternative=alternative,invertedAlternative=reverse,automaticReplacement=False))
            finally:image.close()
        records.append(dict(id=case['id'],fields={f['key']:f['normalized'] for f in result['fields']},
            pageRecovery=[p['quality'].get('regionRecovery',{}) for p in result['pages']],
            diagnosticRegionReadings=readings,durationMs=(time.perf_counter()-started)*1000))
        print(case['id'],flush=True)
target=OUT/('phase665-known-region-regression.json' if '--final' in sys.argv else 'phase665-known-region-diagnosis.json')
if target.exists():raise SystemExit('Preserve recorded diagnosis; choose a new artifact explicitly')
target.write_text(json.dumps(dict(syntheticOnly=True,exposedRegression=True,
    noAutomaticValueReplacement=True,externalRequests=0,records=records),ensure_ascii=False,indent=2)+'\n',encoding='utf8')
