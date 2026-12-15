"""200-case frozen synthetic local engine evaluation. No external AI requests."""
import hashlib,json,os,sys,time,threading,platform
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tests'))
from phase42_benchmark_fixtures import cases
from app.document_intelligence.pipeline import analyze
from app.core.config import settings
from benchmark_ocr import edit_distance
import psutil


def main():
    records=[]; process=psutil.Process()
    dataset=list(cases())
    manifest=hashlib.sha256(json.dumps([{k:v for k,v in item.items() if k!='data'} for item in dataset],sort_keys=True).encode()).hexdigest()
    label='hybrid' if settings.OCR_SECONDARY_ENABLED else settings.OCR_DEFAULT_ENGINE
    output=Path(__file__).resolve().parents[2]/'docs/testing/results'/('phase42-200-'+label+'.json')
    for index,item in enumerate(dataset):
        start=time.perf_counter();cpu=time.process_time();samples=[];stop=threading.Event()
        def sampler():
            while not stop.wait(.02): samples.append(process.memory_info().rss)
        thread=threading.Thread(target=sampler,daemon=True);thread.start()
        record={key:item[key] for key in ['id','split','format']}
        try:
            result=analyze(item['data'],item['selected'])
            fields={f['key']:f for f in result['fields']}
            outcomes={key:fields.get(key,{}).get('normalized')==value for key,value in item['truth'].items()}
            actual=' '.join(result['rawText'].split()); expected=' '.join(item['text'].split())
            record.update(status=result['status'],fieldMatches=sum(outcomes.values()),annotatedFields=len(outcomes),fieldOutcomes=outcomes,
                          classificationCorrect=result['detectedType']==item['classification'] if item['classification'] else None,
                          humanReviewRequired=all(f['reviewRequired'] for f in result['fields']),
                          falseAutomaticAcceptances=sum(not f['reviewRequired'] and f['normalized']!=item['truth'][key] for key,f in fields.items() if key in item['truth']),
                          characterErrorRate=edit_distance(expected,actual)/max(1,len(expected)),wordErrorRate=edit_distance(expected.split(),actual.split())/max(1,len(expected.split())),
                          secondaryStatus=(result.get('multiEngine') or {}).get('status','DISABLED'),externalRequests=0)
        except Exception as error:
            record.update(status='FAILED',errorClass=type(error).__name__,fieldMatches=0,annotatedFields=len(item['truth']))
        finally:stop.set();thread.join()
        record.update(durationMs=round((time.perf_counter()-start)*1000,2),cpuSeconds=round(time.process_time()-cpu,3),peakSampledRssBytes=max(samples or [process.memory_info().rss]))
        records.append(record)
        report={'datasetManifestSha256':manifest,'engine':label,'host':platform.platform(),'documents':len(records),'expectedDocuments':200,'results':records,
                'limitations':['Synthetic author-defined templates; evaluation families not used to tune after the run. Not blinded independent or representative real student evidence.','Variants share templates; 200 files are not 200 independent layouts.','Field outcomes cover only annotated keys; not complete-field precision or recall.','Table-cell and missing-field metrics remain from dedicated annotated tests, not inferred from this corpus.','External Gemini is evaluated separately within the owner-approved request/budget cap.','Sampled process RSS excludes separate Paddle server memory in hybrid mode.']}
        output.write_text(json.dumps(report,indent=2),encoding='utf-8')
        print(label,index+1,record['status'],record['fieldMatches'],'/',record['annotatedFields'],flush=True)


if __name__=='__main__':main()
