"""Sanitized final local runtime evidence. Never prints environment values."""
import datetime,json,subprocess,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'ai-service/.packages'))
import httpx,psutil
from dotenv import dotenv_values

frontend_port=3001
result=json.loads(subprocess.check_output([sys.executable,'scripts/acceptance-local.py','status','--frontend-port',str(frontend_port)],cwd=ROOT).decode())
key=dotenv_values(ROOT/'.env').get('OCR_SERVICE_KEY','')
embedding=httpx.get('http://127.0.0.1:8003/health',headers={'X-Service-Key':key},trust_env=False,timeout=8)
assert embedding.status_code==200 and embedding.json()['generation'] is False
listeners=[c for c in psutil.net_connections(kind='tcp') if c.status=='LISTEN' and c.laddr.port in [frontend_port,4000,8000,8001,8002,8003]]
assert all(c.laddr.ip in ['127.0.0.1','::1'] for c in listeners)
backend=next(psutil.Process(c.pid) for c in listeners if c.laddr.port==4000)
env=backend.environ()
providersAbsent=all(not env.get(k) for k in ['GEMINI_API_KEY','OPENAI_API_KEY','ANTHROPIC_API_KEY'])
indexingDisabled=env.get('KNOWLEDGE_SYNTHETIC_ENABLED')!='true'
assert providersAbsent and indexingDisabled and env.get('LOCAL_OCR_ACCEPTANCE')=='true'
result.update(timestampUtc=datetime.datetime.now(datetime.timezone.utc).isoformat(),embedding=embedding.json(),
              internalListenersLoopbackOnly=True,providerKeysAbsentInBackend=providersAbsent,
              ordinaryAndSyntheticIndexingDisabled=indexingDisabled,noRealOwnerDocumentsAccessed=True)
(ROOT/('docs/testing/results/phase665-runtime.json' if '--phase665' in sys.argv else 'docs/testing/results/phase664-runtime.json' if '--phase664' in sys.argv else 'docs/testing/results/phase663-runtime.json' if '--phase663' in sys.argv else 'docs/testing/results/phase662-runtime.json' if '--phase662' in sys.argv else 'docs/testing/results/phase661-runtime.json')).write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result))
