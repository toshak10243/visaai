"""Project-only antivirus supervision. No OS service/task installation; no remote alerts."""
import argparse,json,subprocess,sys,time
from datetime import datetime,timezone
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]


def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('action',choices=['once','run']);args=parser.parse_args()
 runtime=ROOT/'.local-tools/scanner-watch';runtime.mkdir(parents=True,exist_ok=True);statefile=runtime/'status.json'
 state=json.loads(statefile.read_text()) if statefile.exists() else {}
 def powershell(action,timeout=120):return subprocess.run(['powershell.exe','-NoProfile','-File',str(ROOT/'scripts/clamav-local.ps1'),action],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=timeout).returncode
 while True:
  now=time.time();state['checkedAt']=datetime.now(timezone.utc).isoformat();state['alert']=None
  try:
   # Failed updates back off at least 24h; never hammer a rate-limited mirror.
   if now-state.get('lastUpdateAttempt',0)>86400:
    state['lastUpdateAttempt']=now;statefile.write_text(json.dumps(state))
    state['updateStatus']='updated' if powershell('Update')==0 else 'failed; next automatic attempt after 24h'
   probe=subprocess.run(['node','--env-file=.env','backend/scripts/check-clamav.cjs'],cwd=ROOT,capture_output=True,text=True,timeout=15)
   if probe.returncode:
    # Existing helper refuses an occupied port and verifies PID on Stop.
    if now-state.get('lastRestartAttempt',0)>300:
     state['lastRestartAttempt']=now;powershell('Start',30)
    state['alert']='SCANNER_UNAVAILABLE_OR_LOADING; uploads remain fail-closed'
   else:
    version=json.loads(probe.stdout)['version'];date=version.split('/',2)[2]
    age=now-datetime.strptime(date,'%a %b %d %H:%M:%S %Y').replace(tzinfo=timezone.utc).timestamp()
    state['definitionAgeHours']=round(age/3600,2)
    state['scanner']='available'
    if age>168*3600 or age< -86400:state['alert']='DEFINITIONS_STALE_OR_CLOCK_INVALID; backend refuses file release'
    elif age>48*3600:state['alert']='DEFINITIONS_AGING; inspect private update status'
   if state.get('updateStatus','').startswith('failed') and not state['alert']:state['alert']='DEFINITION_UPDATE_FAILED; inspect local updater, no aggressive retry'
  except Exception:
   state['alert']='SUPERVISOR_CHECK_FAILED; inspect local services, no scan bypass enabled'
  statefile.write_text(json.dumps(state,indent=2))
  print(json.dumps({'scanner':state.get('scanner','unavailable'),'definitionAgeHours':state.get('definitionAgeHours'),'alert':state['alert'],'updateStatus':state.get('updateStatus')}),flush=True)
  if args.action=='once':return
  time.sleep(60)


if __name__=='__main__':main()
