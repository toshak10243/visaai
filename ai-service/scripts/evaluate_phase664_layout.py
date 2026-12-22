"""Offline official PP-DocLayout-S component test, existing Paddle environment."""
import importlib.util,json,os,socket,time,threading
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
os.environ.update(PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK='True',HF_HUB_OFFLINE='1',OMP_NUM_THREADS='2')
connect=socket.socket.connect
def local_only(sock,address):
    if isinstance(address,tuple) and address[0] not in ('127.0.0.1','localhost','::1'):raise RuntimeError('External network denied')
    return connect(sock,address)
socket.socket.connect=local_only
spec=importlib.util.spec_from_file_location('worker_limits',ROOT/'ai-service/app/document_intelligence/worker_limits.py')
limits=importlib.util.module_from_spec(spec);spec.loader.exec_module(limits);limits.install_worker_limits(1536,50)
import psutil
proc=psutil.Process();memory=[];stop=threading.Event()
def monitor():
    while not stop.wait(.05):memory.append(proc.memory_info().rss)
thread=threading.Thread(target=monitor,daemon=True);thread.start()
started=time.perf_counter();cpu=time.process_time()
report=dict(syntheticOnly=True,model='PP-DocLayout-S',offline=True,adopted=False,processCapMiB=1536,records=[])
try:
    from verify_phase664_models import verify
    report['integrity']=verify('PaddlePaddle/PP-DocLayout-S')
    from paddleocr import LayoutDetection
    model=LayoutDetection(model_name='PP-DocLayout-S',model_dir=str(ROOT/'.local-tools/phase664-models/PaddlePaddle--PP-DocLayout-S'),device='cpu',enable_mkldnn=False,cpu_threads=2)
    report['coldInitializationMs']=(time.perf_counter()-started)*1000
    cases=json.loads((ROOT/'docs/testing/results/phase663-heldout-manifest.json').read_text(encoding='utf8'))['cases']
    for key in ['academic-0-png','academic-5-png','financial-0-png']:
        case=next(c for c in cases if c['id']==key);begin=time.perf_counter()
        predictions=list(model.predict(str(ROOT/'.local-tools/phase663-heldout'/case['file']),batch_size=1))
        value=predictions[0].json
        if isinstance(value,str):value=json.loads(value)
        result=value.get('res',value)
        report['records'].append(dict(id=key,durationMs=(time.perf_counter()-begin)*1000,boxes=result.get('boxes',[])))
except Exception as error:report.update(failed=True,errorClass=type(error).__name__,reason=str(error).replace(str(ROOT),'[WORKSPACE]')[:500])
finally:
    stop.set();thread.join();report.update(endToEndMs=(time.perf_counter()-started)*1000,cpuSeconds=time.process_time()-cpu,sampledPeakRssBytes=max(memory+[proc.memory_info().rss]))
    (ROOT/'docs/testing/results/phase664-layout-model.json').write_text(json.dumps(report,indent=2,default=lambda v:v.tolist() if hasattr(v,'tolist') else str(v))+'\n')
    print(json.dumps({k:v for k,v in report.items() if k!='records'}))
