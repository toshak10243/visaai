# Native, project-local ClamAV operations. No service installation, firewall rule or admin requirement.
[CmdletBinding()]
param([ValidateSet('Configure','Update','Start','Status','Stop')][string]$Action='Status')
$ErrorActionPreference='Stop'
$projectRoot=Split-Path $PSScriptRoot -Parent
$scannerRoot=Join-Path $projectRoot '.local-tools\clamav'
$binaryRoot=Join-Path $scannerRoot 'clamav-1.4.7.win.x64'
$daemon=Join-Path $binaryRoot 'clamd.exe'
$updater=Join-Path $binaryRoot 'freshclam.exe'
$config=Join-Path $scannerRoot 'clamd.conf'
$updateConfig=Join-Path $scannerRoot 'freshclam.conf'
$pidFile=Join-Path $scannerRoot 'managed-clamd.pid'
if (!(Test-Path -LiteralPath $daemon)) { throw 'Install the verified official portable archive first; see docs/security/CLAMAV_LOCAL_SETUP.md.' }
switch ($Action) {
 'Configure' {
  foreach($child in @('database','logs','tmp')){New-Item -ItemType Directory -Path (Join-Path $scannerRoot $child) -Force | Out-Null}
  @"
DatabaseDirectory "$(Join-Path $scannerRoot 'database')"
LogFile "$(Join-Path $scannerRoot 'logs\clamd.log')"
LogTime yes
LogFileMaxSize 5M
LogRotate yes
TCPSocket 3310
TCPAddr 127.0.0.1
Foreground yes
MaxThreads 2
MaxQueue 8
StreamMaxLength 25M
MaxFileSize 25M
MaxScanSize 100M
MaxRecursion 16
MaxFiles 1000
MaxScanTime 20000
AlertExceedsMax yes
ReadTimeout 30
CommandReadTimeout 10
SendBufTimeout 1000
SelfCheck 600
FailIfCvdOlderThan 7
TemporaryDirectory "$(Join-Path $scannerRoot 'tmp')"
"@ | Set-Content -LiteralPath $config -Encoding ASCII
  @"
DatabaseDirectory "$(Join-Path $scannerRoot 'database')"
UpdateLogFile "$(Join-Path $scannerRoot 'logs\freshclam.log')"
LogTime yes
LogFileMaxSize 5M
LogRotate yes
DatabaseMirror database.clamav.net
Checks 12
ConnectTimeout 30
ReceiveTimeout 120
MaxAttempts 3
ScriptedUpdates yes
TestDatabases yes
"@ | Set-Content -LiteralPath $updateConfig -Encoding ASCII
  Write-Output 'Loopback-only ClamD and official FreshClam update configuration written.'
 }
 'Update' { & $updater "--config-file=$updateConfig" --stdout --quiet; if($LASTEXITCODE -ne 0){throw "FreshClam failed ($LASTEXITCODE); respect any reported cooldown, do not retry aggressively."} }
 'Start' {
  $listener=Get-NetTCPConnection -State Listen -LocalPort 3310 -ErrorAction SilentlyContinue
  if($listener){throw 'Port 3310 is already listening. Inspect Status; do not start a second scanner.'}
  $started=Start-Process -FilePath $daemon -ArgumentList ('--config-file="'+$config+'"') -WorkingDirectory $binaryRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $scannerRoot 'logs\stdout.log') -RedirectStandardError (Join-Path $scannerRoot 'logs\stderr.log')
  $started.Id | Set-Content -LiteralPath $pidFile -Encoding ASCII
  Write-Output "Started managed ClamD PID $($started.Id). Initial signature loading can take several minutes; check Status."
 }
 'Status' {
  & $daemon "--config-file=$config" --version
  & node (Join-Path $projectRoot 'backend/scripts/check-clamav.cjs')
  Get-NetTCPConnection -State Listen -LocalPort 3310 -ErrorAction SilentlyContinue | Select-Object LocalAddress,LocalPort,OwningProcess
  Get-ChildItem -LiteralPath (Join-Path $scannerRoot 'database') -ErrorAction SilentlyContinue | Where-Object Extension -in '.cvd','.cld' | Select-Object Name,Length,LastWriteTimeUtc
  Get-Content -LiteralPath (Join-Path $scannerRoot 'logs\clamd.log') -Tail 8 -ErrorAction SilentlyContinue
 }
 'Stop' {
  if(Test-Path -LiteralPath $pidFile){$managedId=[int](Get-Content -LiteralPath $pidFile)}
  else {
   # Recover only a uniquely listening process whose executable AND exact project config match below.
   $owners=@(Get-NetTCPConnection -State Listen -LocalPort 3310 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique)
   if($owners.Count -ne 1){throw 'No unique project scanner owner; refusing to stop.'}
   $managedId=[int]$owners[0]
  }
  $managed=Get-CimInstance Win32_Process -Filter "ProcessId=$managedId"
  if(!$managed -or $managed.ExecutablePath -ne $daemon -or !$managed.CommandLine.Contains($config)){throw 'PID/path/config mismatch; refusing to stop an unrelated process.'}
  Stop-Process -Id $managedId
  # Stop-Process can return before the listening socket is released; do not race Start.
  try { Wait-Process -Id $managedId -Timeout 15 -ErrorAction Stop }
  catch { if(Get-Process -Id $managedId -ErrorAction SilentlyContinue){throw 'Scanner did not stop within the bounded wait.'} }
  if(Test-Path -LiteralPath $pidFile){Remove-Item -LiteralPath $pidFile}
  Write-Output 'Stopped only the project-managed ClamD process. Uploads remain fail-closed.'
 }
}
