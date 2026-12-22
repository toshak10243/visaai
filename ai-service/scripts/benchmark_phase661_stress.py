"""Six development image perturbations and cold/warm probes, not new layouts."""
import io,json,time,statistics
from pathlib import Path
import numpy as np
import cv2,psutil
from PIL import Image,ImageEnhance,ImageFilter
from benchmark_phase661_documents import content,raster
from app.document_intelligence.pipeline import analyze
from app.core.config import settings
settings.OCR_SECONDARY_ENABLED=False
ROOT=Path(__file__).resolve().parents[2]
lines,rows,truth=content('class10',2000);original=raster(lines,rows,0)
variants={'clear':original,'rotation':original.rotate(3,expand=True,fillcolor='white'),
          'moderate-blur':original.filter(ImageFilter.GaussianBlur(1.1)),
          'low-contrast':ImageEnhance.Contrast(original).enhance(.4),
          'small-text':original.resize((700,original.height//2))}
array=np.asarray(original);height,width=array.shape[:2]
matrix=cv2.getPerspectiveTransform(np.float32([[0,0],[width,0],[width,height],[0,height]]),np.float32([[40,25],[width-55,0],[width-10,height-30],[0,height-5]]))
variants['perspective-shadow']=Image.fromarray(cv2.warpPerspective(array,matrix,(width,height),borderValue=(255,255,255)))
shade=np.linspace(.65,1,width)[None,:,None]
variants['perspective-shadow']=Image.fromarray(np.uint8(np.asarray(variants['perspective-shadow'])*shade))
records=[];proc=psutil.Process()
for kind,image in variants.items():
    out=io.BytesIO();image.save(out,format='PNG');start=time.perf_counter();cpu=time.process_time();r=analyze(out.getvalue(),'UNKNOWN')
    values={f['key']:f.get('normalized') for f in r['fields']}
    records.append(dict(variant=kind,fieldMatches=sum(values.get(k)==v for k,v in truth.items()),annotatedFields=len(truth),
      status=r['status'],durationMs=(time.perf_counter()-start)*1000,cpuSeconds=time.process_time()-cpu,rssAtCompletionBytes=proc.memory_info().rss))
warm=[]
for _ in range(2):
    out=io.BytesIO();original.save(out,format='PNG');start=time.perf_counter();analyze(out.getvalue(),'UNKNOWN');warm.append((time.perf_counter()-start)*1000)
(ROOT/'docs/testing/results/phase661-image-stress.json').write_text(json.dumps(dict(syntheticDevelopmentOnly=True,independentLayouts=1,variants=6,
    coldFirstCallMs=records[0]['durationMs'],sameInputWarmMs=warm,records=records,notRealCameraCalibration=True,secondaryEnabled=False),indent=2)+'\n')
print(json.dumps(dict(variants=len(records),matches=sum(r['fieldMatches'] for r in records),annotatedFields=sum(r['annotatedFields'] for r in records))))
