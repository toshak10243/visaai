param([switch]$InstallPackages,[switch]$PrefetchModels)
$ErrorActionPreference='Stop'
$projectRoot=Split-Path -Parent $PSScriptRoot
$runtimeRoot=Join-Path $projectRoot '.local-tools/python313'
$runtime=Join-Path $runtimeRoot 'package/tools/python.exe'
$environment=Join-Path $projectRoot 'ai-service/.venv-paddle'
$interpreter=Join-Path $environment 'Scripts/python.exe'
if(-not (Test-Path -LiteralPath $runtime)){
 New-Item -ItemType Directory -Force -Path $runtimeRoot | Out-Null
 $archive=Join-Path $runtimeRoot 'python.nupkg'
 Invoke-WebRequest -Uri 'https://api.nuget.org/v3-flatcontainer/python/3.13.11/python.3.13.11.nupkg' -OutFile $archive
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 [IO.Compression.ZipFile]::ExtractToDirectory($archive,(Join-Path $runtimeRoot 'package'))
}
$signature=Get-AuthenticodeSignature -LiteralPath $runtime
if($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'Python Software Foundation'){throw 'Official PSF runtime signature verification failed'}
if(-not (Test-Path -LiteralPath $interpreter)){& $runtime -m venv $environment;if($LASTEXITCODE -ne 0){throw 'Local virtual environment creation failed'}}
if($InstallPackages){
 & $interpreter -m pip install --only-binary=:all: --index-url https://pypi.org/simple -r (Join-Path $projectRoot 'ai-service/requirements-paddle-observed.lock.txt')
 if($LASTEXITCODE -ne 0){throw 'Isolated dependency installation failed'}
}
if($PrefetchModels){
 Push-Location (Join-Path $projectRoot 'ai-service')
 try{& $interpreter scripts/prepare_paddle_models.py --prefetch;if($LASTEXITCODE -ne 0){throw 'Explicit Paddle model setup/integrity check failed'}}finally{Pop-Location}
}
Write-Output 'Project-local Python 3.13 environment ready. Global Python, PATH and registry were not modified.'
