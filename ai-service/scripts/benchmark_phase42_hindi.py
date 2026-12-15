"""Twelve printed Hindi/mixed-language synthetic camera/font variants, no paid API."""
import io,json,sys,time,hashlib
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageEnhance
sys.path.insert(0,str(Path(__file__).resolve().parent))
from benchmark_ocr import edit_distance
from app.document_intelligence.pipeline import analyze
import psutil


def main():
    root=Path(__file__).resolve().parents[2]
    fonts=[Path('C:/Windows/Fonts/Nirmala.ttc'),root/'.local-tools/ocr-fonts/NotoSansDevanagari.ttf']
    records=[]
    name='\u0906\u0936\u093e \u0936\u0930\u094d\u092e\u093e'
    base='SPECIMEN\n\u0905\u0902\u0915\u0924\u093e\u0932\u093f\u0915\u093e\n\u0928\u093e\u092e: '+name+'\n\u092a\u094d\u0930\u093e\u092a\u094d\u0924\u093e\u0902\u0915: 420\n\u092a\u0942\u0930\u094d\u0923\u093e\u0902\u0915: 500'
    for fontpath in fonts:
      if not fontpath.is_file():raise RuntimeError('Declared font unavailable')
      for size in [32,42,52]:
       for mixed in [False,True]:
        text=base+('\nPassing Year: 2024\nSubject | Maximum | Obtained\nMath | 100 | 84' if mixed else '')
        image=Image.new('RGB',(1400,900),'white');draw=ImageDraw.Draw(image)
        draw.multiline_text((70,60),text,font=ImageFont.truetype(str(fontpath),size),fill='black',spacing=24)
        if size==32:image=ImageEnhance.Contrast(image).enhance(.7)
        if size==52:image=image.rotate(2,expand=True,fillcolor='white')
        buffer=io.BytesIO();image.save(buffer,format='PNG');image.close()
        started=time.perf_counter();cpu=time.process_time()
        record={'font':fontpath.name,'fontSha256':hashlib.sha256(fontpath.read_bytes()).hexdigest(),'size':size,'mixedEnglish':mixed}
        try:
          result=analyze(buffer.getvalue(),'marksheet_hindi');actual=' '.join(result['rawText'].split());expected=' '.join(text.split())
          fields={f['key']:f['normalized'] for f in result['fields']}
          record.update(status=result['status'],classification=result['detectedType'],fieldOutcomes={key:fields.get(key)==value for key,value in {'fullName':name,'obtainedMarks':'420','maximumMarks':'500'}.items()},characterErrorRate=edit_distance(expected,actual)/len(expected),wordErrorRate=edit_distance(expected.split(),actual.split())/len(expected.split()))
        except Exception as error:record.update(status='FAILED',errorClass=type(error).__name__)
        record.update(durationMs=round((time.perf_counter()-started)*1000,2),cpuSeconds=round(time.process_time()-cpu,3),rssAtCompletionBytes=psutil.Process().memory_info().rss);records.append(record)
        print(fontpath.name,size,mixed,record['status'],flush=True)
    (root/'docs/testing/results/phase42-hindi.json').write_text(json.dumps({'documents':len(records),'results':records,'limitations':['Two printed font families and three sizes; not representative Hindi/handwriting/mobile-device calibration.','Noto font from Google Fonts OFL repository stored only in ignored local tools.','RSS is at completion, not peak; all failures retained.']},indent=2),encoding='utf-8')


if __name__=='__main__':main()
