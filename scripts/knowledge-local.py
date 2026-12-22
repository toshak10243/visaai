"""Optional native embedding worker, isolated from OCR. No external AI keys."""
import argparse, json, os, subprocess, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'ai-service/.packages'))
from dotenv import dotenv_values
import httpx,psutil


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('action',choices=['start','status','stop'])
    a=p.parse_args()
    folder=ROOT/'.local-tools/knowledge-runtime';folder.mkdir(parents=True,exist_ok=True)
    state=folder/'process.json'
    env={**os.environ,**{k:v for k,v in dotenv_values(ROOT/'.env').items() if v is not None}}
    key=env.get('OCR_SERVICE_KEY','')
    if len(key)<16:raise ValueError('Private service key required')
    if a.action=='stop':
        if state.exists():
            record=json.loads(state.read_text())
            try:
                process=psutil.Process(record['pid'])
                if abs(process.create_time()-record['created'])>1 or 'app.knowledge.server:app' not in process.cmdline():raise ValueError('Unexpected worker owner')
                process.terminate()
            except psutil.NoSuchProcess:pass
            state.unlink()
        print('Project embedding worker stop requested');return
    try:
        result=httpx.get('http://127.0.0.1:8003/health',headers={'X-Service-Key':key},timeout=5,trust_env=False)
        if result.status_code!=200 or result.json().get('generation') is not False:raise ValueError('Unexpected embedding port')
        print(json.dumps(result.json()));return
    except httpx.ConnectError:
        if a.action=='status':print('Embedding worker unavailable; OCR remains independent');return
    keep={'PATH','SYSTEMROOT','TEMP','TMP','USERPROFILE','APPDATA','LOCALAPPDATA','COMSPEC','WINDIR','PATHEXT','PROGRAMFILES','NUMBER_OF_PROCESSORS'}
    child={k:v for k,v in os.environ.items() if k.upper() in keep}
    child.update(OCR_SERVICE_KEY=key,PYTHONPATH=os.pathsep.join(str(ROOT/p) for p in ['.local-tools/rag-packages','ai-service/.packages','ai-service']),HF_HUB_OFFLINE='1',TRANSFORMERS_OFFLINE='1',KNOWLEDGE_MODEL='e5-small')
    with (folder/'worker.log').open('ab') as log:
        process=subprocess.Popen([sys.executable,'-m','uvicorn','app.knowledge.server:app','--host','127.0.0.1','--port','8003','--no-access-log'],cwd=ROOT/'ai-service',env=child,stdout=log,stderr=log,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
    state.write_text(json.dumps({'pid':process.pid,'created':psutil.Process(process.pid).create_time()}))
    print('Native embedding worker started; verify health separately')


if __name__=='__main__':
    try:main()
    except Exception:
        print('Embedding worker action incomplete; details kept private',file=sys.stderr);sys.exit(1)
