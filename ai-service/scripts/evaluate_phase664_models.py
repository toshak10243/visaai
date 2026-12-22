"""Offline, sequential CPU model research using verified synthetic inputs only.

Execute one kind in the isolated Python3.13 model environment. Not a server,
runtime adapter or permission to index documents. No pickle or remote code.
"""
import argparse
import importlib.util
import json
import math
import os
import socket
import statistics
import threading
import time
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'docs/testing/results'


def main(kind):
    os.environ.update(HF_HUB_OFFLINE='1',TRANSFORMERS_OFFLINE='1',HF_HUB_DISABLE_TELEMETRY='1',TOKENIZERS_PARALLELISM='false')
    # Reject accidental remote access as well as setting library offline flags.
    original_connect=socket.socket.connect
    def local_only(sock,address):
        if isinstance(address,tuple) and address[0] not in ('127.0.0.1','::1','localhost'):raise RuntimeError('External model network denied')
        return original_connect(sock,address)
    socket.socket.connect=local_only
    spec=importlib.util.spec_from_file_location('project_worker_limits',ROOT/'ai-service/app/document_intelligence/worker_limits.py')
    limits=importlib.util.module_from_spec(spec);spec.loader.exec_module(limits)
    limits.install_worker_limits(2560,50)
    import psutil
    process=psutil.Process();stop=threading.Event();memory=[];available=[]
    def monitor():
        while not stop.wait(.05):memory.append(process.memory_info().rss);available.append(psutil.virtual_memory().available)
    thread=threading.Thread(target=monitor,daemon=True);thread.start()
    begin=time.perf_counter();cpu=time.process_time();durations=[]
    report=dict(kind=kind,syntheticOnly=True,offline=True,remoteCode=False,safetensorsOnly=True,processLimitMiB=2560,cpuThreads=2,adopted=False)
    try:
        import torch
        torch.set_num_threads(2);torch.set_num_interop_threads(1)
        from transformers import AutoTokenizer,AutoModelForSequenceClassification,AutoImageProcessor,AutoModelForObjectDetection,AutoConfig
        names={'table':'microsoft--table-transformer-structure-recognition','reranker':'cross-encoder--mmarco-mMiniLMv2-L12-H384-v1','nli':'MoritzLaurer--mDeBERTa-v3-base-mnli-xnli'}
        folder=ROOT/'.local-tools/phase664-models'/names[kind]
        from verify_phase664_models import verify
        report['integrity']=verify(names[kind].replace('--','/',1))
        if kind=='table':
            from PIL import Image
            processor=AutoImageProcessor.from_pretrained(folder,local_files_only=True,trust_remote_code=False,use_fast=False)
            config=AutoConfig.from_pretrained(folder,local_files_only=True,trust_remote_code=False)
            config.use_pretrained_backbone=False
            model=AutoModelForObjectDetection.from_pretrained(folder,config=config,local_files_only=True,trust_remote_code=False,use_safetensors=True).eval()
            report['coldInitializationMs']=(time.perf_counter()-begin)*1000
            cases=json.loads((OUT/'phase663-heldout-manifest.json').read_text(encoding='utf8'))['cases']
            selected=['academic-0-png','academic-5-png','academic-6-png','financial-0-png','financial-4-png']
            rows=[]
            for key in selected:
                c=next(c for c in cases if c['id']==key)
                with Image.open(ROOT/'.local-tools/phase663-heldout'/c['file']) as image:
                    for mode in ['full-page','oracle-table-region']:
                        region=image.copy() if mode=='full-page' else image.crop((40,780,min(1870,image.width),min(1180,image.height)))
                        start=time.perf_counter()
                        inputs=processor(images=region,return_tensors='pt')
                        with torch.inference_mode():prediction=model(**inputs)
                        objects=processor.post_process_object_detection(prediction,threshold=.5,target_sizes=torch.tensor([[region.height,region.width]]))[0]
                        detections=[dict(label=model.config.id2label[int(label)],score=float(score),bbox=box.tolist()) for label,score,box in zip(objects['labels'],objects['scores'],objects['boxes'])]
                        elapsed=(time.perf_counter()-start)*1000;durations.append(elapsed)
                        rows.append(dict(id=key,mode=mode,durationMs=elapsed,expectedRows=len(c['cells']),expectedColumns=len(c['cells'][0]),predictedRows=sum(x['label']=='table row' for x in detections),predictedColumns=sum(x['label']=='table column' for x in detections),detections=detections,limitations='Oracle crop is component evaluation, not table detection or end-to-end extraction.'))
                        region.close()
            report['records']=rows
        else:
            tokenizer=AutoTokenizer.from_pretrained(folder,local_files_only=True,trust_remote_code=False)
            model=AutoModelForSequenceClassification.from_pretrained(folder,local_files_only=True,trust_remote_code=False,use_safetensors=True).eval()
            report['coldInitializationMs']=(time.perf_counter()-begin)*1000
            def score(pairs):
                output=[]
                for index in range(0,len(pairs),2):
                    batch=pairs[index:index+2];start=time.perf_counter()
                    inputs=tokenizer([x[0] for x in batch],[x[1] for x in batch],return_tensors='pt',padding=True,truncation=True,max_length=192)
                    with torch.inference_mode():logits=model(**inputs).logits
                    output.extend(logits.softmax(-1).tolist() if kind=='nli' else logits[:,0].tolist());durations.append((time.perf_counter()-start)*1000)
                return output
            if kind=='reranker':
                data=json.loads((OUT/'phase663-retrieval-manifest.json').read_text(encoding='utf8'));old=json.loads((OUT/'phase663-retrieval-heldout.json').read_text())['rows'];sources={s['id']:s for s in data['sources']};records=[]
                for q,r in zip(data['queries'],old):
                    scores=score([(q['text'],sources[i]['text']) for i in r['candidates']]);ranked=sorted(zip(r['candidates'],scores),key=lambda x:x[1],reverse=True)
                    records.append(dict(gold=q['gold'],language=q['language'],ranked=[dict(id=i,score=v) for i,v in ranked],baselineCandidates=r['candidates']))
                positives=[r for r in records if r['gold']]
                report.update(records=records,positiveRecallAt1=sum(r['ranked'][0]['id'] in r['gold'] for r in positives)/len(positives),acceptancePerformed=False,negativeAcceptance='Not applicable: reranker estimates relevance only.')
            else:
                data=json.loads((OUT/'phase664-entailment-manifest.json').read_text(encoding='utf8'));scores=score([(r['premise'],r['hypothesis']) for r in data['cases']])
                report['records']=[dict(id=r['id'],language=r['language'],split=r['split'],expected=r['expected'],predicted=model.config.id2label[max(range(len(v)),key=lambda i:v[i])],probabilities={model.config.id2label[i]:p for i,p in enumerate(v)}) for r,v in zip(data['cases'],scores)]
    except Exception as error:
        report.update(failed=True,errorClass=type(error).__name__,reason=str(error).replace(str(ROOT),'[WORKSPACE]')[:500])
    finally:
        stop.set();thread.join()
        report.update(endToEndMs=(time.perf_counter()-begin)*1000,cpuSeconds=time.process_time()-cpu,sampledPeakRssBytes=max(memory+[process.memory_info().rss]),minimumAvailableHostRamBytes=min(available+[psutil.virtual_memory().available]),sampleIntervalMs=50)
        if durations:report['warmBatchLatencyMs']=dict(p50=statistics.median(durations),p95=sorted(durations)[math.ceil(.95*len(durations))-1],maximum=max(durations),count=len(durations))
        (OUT/f'phase664-model-{kind}.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
        print(json.dumps({k:v for k,v in report.items() if k not in ('records',)}))


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('kind',choices=['table','reranker','nli']);main(parser.parse_args().kind)
