"""Native local OCR supervisor helper. Not a Windows service or production supervisor."""
import argparse,json,os,subprocess,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
AI=ROOT/'ai-service'
sys.path.insert(0,str(AI/'.packages'))
from dotenv import dotenv_values
import httpx
import psutil


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=['start','status','stop'])
    parser.add_argument('--acceptance',action='store_true',help='Force local real-document mode with provider generation denied')
    args=parser.parse_args()
    env={**os.environ,**{key:value for key,value in dotenv_values(ROOT/'.env').items() if value is not None},**{key:value for key,value in dotenv_values(AI/'.env').items() if value is not None}}
    if args.acceptance:env['LOCAL_OCR_ACCEPTANCE']='true'
    if not env.get('OCR_SERVICE_KEY'):raise RuntimeError('Private OCR service key is required locally')
    runtime=ROOT/'.local-tools/ocr-runtime';runtime.mkdir(parents=True,exist_ok=True)
    state=runtime/'processes.json';owned=json.loads(state.read_text()) if state.exists() else []
    modes=[(8000,sys.executable,'rapidocr','en'),(8001,str(AI/'.venv-paddle/Scripts/python.exe'),'paddleocr','en'),(8002,str(AI/'.venv-paddle/Scripts/python.exe'),'paddleocr','hi')]
    output=[]
    for port,python,engine,language in modes:
      if args.action=='stop':
        for entry in owned:
          if entry['port']!=port:continue
          try:
            process=psutil.Process(entry['pid'])
            command=process.cmdline()
            if Path(process.cwd()).resolve()!=AI.resolve() or 'uvicorn' not in command or str(port) not in command:raise RuntimeError('Refusing to stop an unrelated process')
            for child in process.children(recursive=True):
                child.terminate()
            process.terminate();output.append({'port':port,'status':'stop-requested'})
          except psutil.NoSuchProcess:pass
        continue
      try:
        response=httpx.get(f'http://127.0.0.1:{port}/api/v1/documents/capabilities',headers={'X-Service-Key':env['OCR_SERVICE_KEY']},timeout=3,trust_env=False)
        if response.status_code!=200 or response.json().get('engine')!=engine:raise RuntimeError('Port occupied by unexpected service')
        output.append({'port':port,'status':'available','engine':engine,'expectedLanguage':language})
        continue
      except httpx.ConnectError:
        if args.action=='status':output.append({'port':port,'status':'unavailable'});continue
      if not Path(python).is_file():raise RuntimeError('Configured isolated Python is not installed')
      systemkeys={'PATH','SYSTEMROOT','TEMP','TMP','USERPROFILE','APPDATA','LOCALAPPDATA','COMSPEC','WINDIR','PATHEXT','PROGRAMFILES','PROGRAMFILES(X86)','ALLUSERSPROFILE','NUMBER_OF_PROCESSORS','PROCESSOR_ARCHITECTURE','PYTHONIOENCODING'}
      childenv={**{key:value for key,value in os.environ.items() if key.upper() in systemkeys},**{key:value for key,value in env.items() if key.startswith('OCR_') and not key.startswith('OCR_AI_')},'PYTHONPATH':str(AI/'.packages')+os.pathsep+str(AI) if engine=='rapidocr' else str(AI),'OCR_DEFAULT_ENGINE':engine,'OCR_PADDLE_LANGUAGE':language,'OCR_SECONDARY_ENABLED':'true' if engine=='rapidocr' else 'false','OCR_AI_FALLBACK_ENABLED':'false','LOCAL_OCR_ACCEPTANCE':env.get('LOCAL_OCR_ACCEPTANCE','false'),'OPENAI_API_KEY':'','GEMINI_API_KEY':'','ANTHROPIC_API_KEY':''}
      log=(runtime/f'port-{port}.log').open('ab')
      try:
        process=subprocess.Popen([python,'-m','uvicorn','app.main:app' if engine=='rapidocr' else 'app.document_intelligence.server:app','--host','127.0.0.1','--port',str(port)],cwd=AI,env=childenv,stdout=log,stderr=log,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
      finally:log.close()
      owned=[item for item in owned if item['port']!=port]+[{'pid':process.pid,'port':port}]
      state.write_text(json.dumps(owned))
      output.append({'port':port,'status':'started','engine':engine,'expectedLanguage':language})
    print(json.dumps(output))


if __name__=='__main__':
    try:main()
    except Exception:
        print('Local OCR action incomplete; inspect private service status. No credentials displayed.',file=sys.stderr)
        sys.exit(1)
