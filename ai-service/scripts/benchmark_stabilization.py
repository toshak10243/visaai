"""Bounded known synthetic development regression, not independent acceptance."""
import io,json,sys,time,threading,math,statistics
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tests'))
sys.path.insert(0,str(Path(__file__).resolve().parent))
from intelligence_fixtures import CASES,pdf_fixture,image_fixture
from hardening_fixtures import hindi_fixture
from app.document_intelligence.pipeline import analyze
from app.core.config import settings
from benchmark_ocr import edit_distance
from docx import Document
import psutil

def main():
 settings.OCR_SECONDARY_ENABLED=False
 corpus=[]
 for kind,(text,truth) in CASES.items():corpus.append((kind,'searchable-pdf',pdf_fixture(text),text,truth))
 for kind in ['marksheet_12','passport','resume','bank_statement','ielts_trf']:
  text,truth=CASES[kind];corpus.append((kind,'image',image_fixture(text),text,truth))
 text,truth=CASES['marksheet_12']
 for variant in ['rotated','blurred','skewed','low_resolution']:corpus.append(('marksheet_12',variant,image_fixture(text,variant),text,truth))
 doc=Document()
 for line in CASES['resume'][0].splitlines():doc.add_paragraph(line)
 out=io.BytesIO();doc.save(out);corpus.append(('resume','docx',out.getvalue(),*CASES['resume']))
 records=[];proc=psutil.Process()
 for index,(kind,fmt,data,text,truth) in enumerate(corpus):
  samples=[];stop=threading.Event()
  def sample():
   while not stop.wait(.05):samples.append(proc.memory_info().rss)
  monitor=threading.Thread(target=sample,daemon=True);monitor.start();start=time.perf_counter();cpu=time.process_time()
  row={'case':index+1,'category':kind,'format':fmt,'annotatedFields':len(truth)}
  try:
   result=analyze(data,kind);values={f['key']:f.get('normalized') for f in result['fields']};actual=' '.join(result['rawText'].split());expected=' '.join(text.split())
   row.update(status=result['status'],detectedType=result['detectedType'],fieldMatches=sum(values.get(k)==v for k,v in truth.items()),missingFields=sum(values.get(k) in [None,''] for k in truth),incorrectFields=sum(values.get(k) not in [None,'',v] for k,v in truth.items()),characterErrorRate=edit_distance(expected,actual)/max(1,len(expected)),wordErrorRate=edit_distance(expected.split(),actual.split())/max(1,len(expected.split())),timings=result['timings'],pageTimings=[p['quality'].get('timings') for p in result['pages']],tableRows=sum(len(t['rows']) for t in result['tables']),allFieldsRequireReview=all(f['reviewRequired'] for f in result['fields']),externalRequests=result['aiFallback']['externalRequests'])
  except Exception as e:row.update(status='FAILED',errorClass=type(e).__name__,fieldMatches=0)
  finally:stop.set();monitor.join()
  row.update(durationMs=round((time.perf_counter()-start)*1000,2),cpuSeconds=round(time.process_time()-cpu,3),sampledPeakRssBytes=max(samples or [proc.memory_info().rss]));records.append(row);print('Synthetic',index+1,fmt,row['status'],flush=True)
  Path(__file__).resolve().parents[2].joinpath('docs/testing/results/stabilization-ocr.json').write_text(json.dumps({'syntheticOnly':True,'dataset':'Existing known development fixtures; no independent accuracy claim','secondaryEnabled':False,'documents':len(records),'fieldMatches':sum(r['fieldMatches'] for r in records),'annotatedFields':sum(r['annotatedFields'] for r in records),'records':records,'limitations':['Primary native/RapidOCR bounded regression only; separate Hindi/Paddle routing checks required.','Table rows counted; table-cell accuracy is not annotated by this corpus.','No real documents, independent held-out accuracy, mobile devices or staging capacity acceptance.']},indent=2)+'\n')
 durations=sorted(r['durationMs'] for r in records);print(json.dumps({'documents':len(records),'p50Ms':statistics.median(durations),'p95Ms':durations[math.ceil(.95*len(durations))-1],'maxMs':max(durations)}))
if __name__=='__main__':main()
