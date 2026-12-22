"""Owner-assisted local OCR acceptance. No paid generation; no Docker or global service installation."""
import argparse,json,os,subprocess,sys,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'ai-service/.packages'))
import httpx,psutil
from dotenv import dotenv_values

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('action',choices=['start','status','stop','restart']);parser.add_argument('--frontend-port',type=int,choices=[3000,3001],default=3000);args=parser.parse_args();frontend_port=args.frontend_port
 env={**os.environ,**{k:v for k,v in dotenv_values(ROOT/'.env').items() if v is not None}}
 runtime=ROOT/'.local-tools/acceptance-runtime';runtime.mkdir(parents=True,exist_ok=True)
 state=runtime/'processes.json';owned=json.loads(state.read_text()) if state.exists() else []
 def run(command,cwd=ROOT):
  label=next((Path(arg).name for arg in command if str(arg).endswith(('.py','.ps1','.cjs'))),Path(command[0]).name)
  result=subprocess.run(command,cwd=cwd,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  if result.returncode:raise RuntimeError('Local component '+label+' failed with exit '+str(result.returncode))
 def service(name,action):run(['powershell.exe','-NoProfile','-NonInteractive','-Command',f"$s=Get-Service -Name '{name}' -ErrorAction Stop; if($s.Status -ne 'Running') {{ {action}-Service -Name '{name}' -ErrorAction Stop }}"])
 def listeners(port):return [psutil.Process(pid) for pid in {c.pid for c in psutil.net_connections(kind='tcp') if c.status=='LISTEN' and c.laddr.port==port and c.pid}]
 def app_process(p,folder,marker):
  return Path(p.cwd()).resolve()==(ROOT/folder).resolve() and marker in ' '.join(p.cmdline())
 if args.action in ('stop','restart'):
  watchstate=runtime/'scanner-watch.json'
  if watchstate.exists():
   watch=json.loads(watchstate.read_text())
   try:
    watcher=psutil.Process(watch['pid'])
    if abs(watcher.create_time()-watch['created'])<1 and str(ROOT/'scripts/scanner-watch.py') in watcher.cmdline():
     for child in watcher.children(recursive=True):child.terminate()
     watcher.terminate()
   except psutil.NoSuchProcess:pass
   watchstate.unlink()
  # User authorizes repository app restart; verify cwd/entry before stopping any PID.
  for port,folder,marker in [(frontend_port,'frontend','next'),(4000,'backend','dist/main')]:
   for p in listeners(port):
    if not app_process(p,folder,marker):raise RuntimeError('Unrelated process owns app port')
    for child in p.children(recursive=True):child.terminate()
    p.terminate()
  run([sys.executable,str(ROOT/'scripts/ocr-local.py'),'stop'])
  if listeners(3310):run(['powershell.exe','-NoProfile','-File',str(ROOT/'scripts/clamav-local.ps1'),'Stop'])
  time.sleep(1)
  if args.action=='stop':print('Project app/OCR/scanner stopped. PostgreSQL/Redis shared Windows services preserved.');return
 if args.action in ('start','restart'):
  service('postgresql-x64-18','Start');service('Redis','Start')
  if not listeners(3310):run(['powershell.exe','-NoProfile','-File',str(ROOT/'scripts/clamav-local.ps1'),'Start'])
  # OCR helper explicitly inherits only safe settings; keys remain absent from worker environment.
  env['LOCAL_OCR_ACCEPTANCE']='true';run([sys.executable,str(ROOT/'scripts/ocr-local.py'),'start','--acceptance'])
  for port,folder,command,marker in [
    (4000,'backend',['node','dist/main.js'],'dist/main'),
    (frontend_port,'frontend',['node','node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',str(frontend_port)],'next')]:
   processes=listeners(port)
   if processes:
    if any(not app_process(p,folder,marker) for p in processes):raise RuntimeError('Unexpected app port owner')
    if port==4000 and any(p.environ().get('LOCAL_OCR_ACCEPTANCE')!='true' for p in processes):raise RuntimeError('Existing backend not in acceptance mode; use restart')
    continue
   childenv={**env,'FRONTEND_URL':f'http://localhost:{frontend_port}','KNOWLEDGE_SYNTHETIC_ENABLED':os.environ.get('KNOWLEDGE_SYNTHETIC_ENABLED','false'),'LOCAL_OCR_ACCEPTANCE':'true','OCR_AI_LIVE_APPROVED':'false','OCR_AI_FALLBACK_ENABLED':'false','OCR_AI_TEST_OWNER_IDS':'','GEMINI_API_KEY':'','OPENAI_API_KEY':'','ANTHROPIC_API_KEY':'','INTERVIEW_AI_ENABLED':'false','DOCUMENT_ALLOW_UNSCANNED_DEVELOPMENT':'false'}
   log=(runtime/f'{folder}.log').open('ab')
   try:p=subprocess.Popen(command,cwd=ROOT/folder,env=childenv,stdout=log,stderr=log,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
   finally:log.close()
   owned=[item for item in owned if item['port']!=port]+[{'pid':p.pid,'port':port}];state.write_text(json.dumps(owned))
  watchstate=runtime/'scanner-watch.json'
  watch=json.loads(watchstate.read_text()) if watchstate.exists() else None
  alive=False
  if watch:
   try:
    watcher=psutil.Process(watch['pid']);alive=abs(watcher.create_time()-watch['created'])<1 and str(ROOT/'scripts/scanner-watch.py') in watcher.cmdline()
   except psutil.NoSuchProcess:pass
  if not alive:
   with (runtime/'scanner-watch.log').open('ab') as log:
    watcher=subprocess.Popen([sys.executable,str(ROOT/'scripts/scanner-watch.py'),'run'],cwd=ROOT,stdout=log,stderr=log,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
   watchstate.write_text(json.dumps({'pid':watcher.pid,'created':psutil.Process(watcher.pid).create_time()}))
  for _ in range(30):
   if listeners(frontend_port) and listeners(4000):break
   time.sleep(1)
 def http_status():
  status=[]
  for port,route in [(frontend_port,'/login'),(4000,'/api/v1/auth/policies'),(8000,'/api/v1/documents/capabilities'),(8001,'/api/v1/documents/capabilities'),(8002,'/api/v1/documents/capabilities')]:
   try:
    r=httpx.get(f'http://127.0.0.1:{port}{route}',headers={'X-Service-Key':env.get('OCR_SERVICE_KEY','')} if port>=8000 else {},timeout=8,trust_env=False)
    status.append({'port':port,'httpStatus':r.status_code,'healthy':r.status_code==200})
   except Exception:status.append({'port':port,'healthy':False})
  return status
 # Process creation/listening is not HTTP readiness. Native Python imports can
 # finish after Next/Nest are already listening, especially under local load.
 status=http_status()
 if args.action in ('start','restart'):
  deadline=time.monotonic()+90
  while not all(item['healthy'] for item in status) and time.monotonic()<deadline:
   time.sleep(1)
   status=http_status()
 scanner_command=['node','--env-file=.env','backend/scripts/check-clamav.cjs']
 if args.action in ('start','restart'):
  deadline=time.monotonic()+60
  while subprocess.run(scanner_command,cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode:
   if time.monotonic()>=deadline:raise RuntimeError('Scanner definitions still loading; run status after initialization')
   time.sleep(2)
 else:run(scanner_command)
 run(['node','-e',"const{Client}=require('./backend/node_modules/pg');const d=new Client({host:process.env.DB_HOST||'localhost',port:Number(process.env.DB_PORT||5432),user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,database:process.env.DB_NAME,connectionTimeoutMillis:3000});d.connect().then(()=>d.query('SELECT 1')).then(()=>d.end()).catch(()=>{process.exitCode=1;d.end()})"])
 backend=listeners(4000)
 workers=[p for port in (8000,8001,8002) for p in listeners(port)]
 disabled=bool(backend) and len(workers)>=3 and all(p.environ().get('LOCAL_OCR_ACCEPTANCE')=='true' and not p.environ().get('GEMINI_API_KEY') and not p.environ().get('OPENAI_API_KEY') for p in backend+workers) and all(p.environ().get('OCR_AI_LIVE_APPROVED')=='false' and not p.environ().get('OCR_AI_TEST_OWNER_IDS') for p in backend)
 print(json.dumps({'services':status,'clamav':'PONG','externalGenerationDisabled':disabled,'url':f'http://localhost:{frontend_port}/documents','database':'SELECT 1 passed'}))
 if not disabled or not all(s['healthy'] for s in status):raise RuntimeError('Readiness check incomplete')

if __name__=='__main__':
 try:main()
 except Exception as error:
  reason=str(error) if isinstance(error,RuntimeError) else type(error).__name__
  print('Local acceptance action incomplete ('+reason+'). Check services, app builds, safe port ownership and current-user service permissions. No credentials or document values emitted.',file=sys.stderr);sys.exit(1)
