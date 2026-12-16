"""Local development corpus for unfamiliar forms; no external AI or private data."""
import io,json,sys,time,threading,statistics,math
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tests'))
from intelligence_fixtures import pdf_fixture,image_fixture
from app.document_intelligence.pipeline import analyze
from app.core.config import settings
from benchmark_ocr import edit_distance
from docx import Document
import psutil


def main():
    settings.OCR_SECONDARY_ENABLED=False
    process=psutil.Process();records=[]
    titles=['LIBRARY CLEARANCE','EQUIPMENT CUSTODY','LAB ALLOCATION','MEMBERSHIP',
            'EVENT CONFIRMATION','TRANSPORT ALLOCATION','RESEARCH ACCESS','HOSTEL INVENTORY']
    for index,title in enumerate(titles):
        text=f'SPECIMEN {title}\nRecord reference: DEMO-{index+10}\nAssigned contact: Mira Example'
        for file_format in ['PDF','DOCX','PNG']:
            if file_format=='PDF':data=pdf_fixture(text)
            elif file_format=='PNG':data=image_fixture(text)
            else:
                document=Document()
                for line in text.splitlines():document.add_paragraph(line)
                stream=io.BytesIO();document.save(stream);data=stream.getvalue()
            stop=threading.Event();samples=[]
            def sample():
                while not stop.wait(.02):samples.append(process.memory_info().rss)
            monitor=threading.Thread(target=sample,daemon=True);monitor.start()
            start=time.perf_counter();cpu=time.process_time()
            record={'case':index+1,'format':file_format,'annotatedFields':2}
            try:
                result=analyze(data,'passport')
                values={field['label']:field['normalized'] for field in result['fields']}
                normalized_text=' '.join(result['rawText'].split());expected_text=' '.join(text.split())
                record.update(fieldMatches=sum(values.get(key)==value for key,value in [('Record reference',f'DEMO-{index+10}'),('Assigned contact','Mira Example')]),
                    classificationCorrect=result['detectedType']=='UNKNOWN',
                    characterErrorRate=edit_distance(expected_text,normalized_text)/max(1,len(expected_text)),
                    wordErrorRate=edit_distance(expected_text.split(),normalized_text.split())/max(1,len(expected_text.split())),
                    stageTimings=result['timings'],pageTimings=[page['quality'].get('timings') for page in result['pages']],
                    externalRequests=result['aiFallback']['externalRequests'],reviewRequired=all(field['reviewRequired'] for field in result['fields']),status=result['status'])
            except Exception as error:
                record.update(status='FAILED',errorClass=type(error).__name__,fieldMatches=0)
            finally:stop.set();monitor.join()
            record.update(durationMs=round((time.perf_counter()-start)*1000,2),cpuSeconds=round(time.process_time()-cpu,3),peakSampledRssBytes=max(samples or [process.memory_info().rss]))
            records.append(record)
            print('Synthetic case',index+1,file_format,record['status'],flush=True)
    durations=sorted(item['durationMs'] for item in records)
    report={'scope':'24 synthetic unfamiliar-form development documents; 8 title variants of one simple label-value layout x 3 formats',
        'engine':'RapidOCR and native extraction; secondary disabled for isolated measurement',
        'documents':len(records),'annotatedFields':sum(row['annotatedFields'] for row in records),
        'fieldMatches':sum(row['fieldMatches'] for row in records),
        'classificationMatches':sum(row.get('classificationCorrect',False) for row in records),
        'latencyMs':{'median':statistics.median(durations),'p95':durations[math.ceil(.95*len(durations))-1],'max':max(durations)},
        'results':records,'limitations':['Development evidence, not independent held-out or real-world accuracy.',
            'Eight different form titles share one simple field layout; these are not eight independent layout families or a diversity acceptance benchmark.',
            'Only two annotated printed fields per document; not complete-field precision/recall, relationship or table evaluation.',
            'One shared host; sampled RSS includes persistent model and excludes separate servers; no capacity claim.',
            'Unknown classification is correct for these non-specialized forms. Wrong upload hint does not establish passport identity.']}
    output=Path(__file__).resolve().parents[2]/'docs/testing/results/phase44-unfamiliar-forms.json'
    output.write_text(json.dumps(report,indent=2),encoding='utf-8')


if __name__=='__main__':main()
