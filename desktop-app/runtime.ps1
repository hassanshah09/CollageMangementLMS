# First installation only. Refuse to extract anything unless the complete runtime matches.
$ErrorActionPreference='Stop'
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
$archive=Join-Path $env:MARKIT_TMP runtime.zip
$stream=[IO.File]::Create($archive)
try{
  foreach($i in 1..7){
    $name='markit-win-x64.zip.p{0:D2}' -f $i
    $part=Join-Path $env:MARKIT_TMP $name
    $url="https://collagemangementlms.65912.workers.dev/downloads/pkg/$name"
    Write-Output "Downloading runtime part $i of 7"
    if(Get-Command curl.exe -ErrorAction SilentlyContinue){
      & curl.exe -fsS --connect-timeout 30 --max-time 900 --retry 3 $url -o $part
      if($LASTEXITCODE){throw "Runtime download failed at part $i"}
    }else{
      Invoke-WebRequest -Uri $url -OutFile $part -TimeoutSec 900 -UseBasicParsing
    }
    $inputFile=[IO.File]::OpenRead($part)
    try{$inputFile.CopyTo($stream)}finally{$inputFile.Dispose()}
  }
}finally{$stream.Dispose()}
if((Get-FileHash $archive -Algorithm SHA256).Hash -ne '6225698ED98CD066B373A4C772F474F845123EEDCA0D759F31122644E72E4F83'){throw 'Runtime integrity check failed'}
Expand-Archive -LiteralPath $archive -DestinationPath $env:MARKIT_DST -Force
