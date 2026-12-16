$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

Write-Host '=== MarkIt Desktop Full Setup Builder (Windows x64) ==='
if (!(Test-Path 'node_modules')) {
  npm.cmd ci --no-audit
  if ($LASTEXITCODE -ne 0) { throw "npm ci failed ($LASTEXITCODE)" }
}

# Build full NSIS single-file Setup EXE (packs Electron runtime + all app files inside MarkIt-Setup-1.0.0-x64.exe)
npm.cmd run build:win:nsis
if ($LASTEXITCODE -ne 0) { throw "build:win:nsis failed ($LASTEXITCODE)" }

$pkg = Get-Content -LiteralPath 'package.json' -Raw | ConvertFrom-Json
$builtSetup = Join-Path 'dist' ("MarkIt-Setup-" + $pkg.version + "-x64.exe")
if (!(Test-Path -LiteralPath $builtSetup)) {
  throw "Expected setup installer not found: $builtSetup"
}

$downloadsDir = Resolve-Path '../public/downloads' -ErrorAction SilentlyContinue
if (-not $downloadsDir) {
  New-Item -ItemType Directory -Path '../public/downloads' -Force | Out-Null
  $downloadsDir = Resolve-Path '../public/downloads'
}

$destExe = Join-Path $downloadsDir.Path 'MarkIt-Setup-x64.exe'
Copy-Item -LiteralPath $builtSetup -Destination $destExe -Force

$hash = (Get-FileHash -LiteralPath $destExe -Algorithm SHA256).Hash.ToLowerInvariant()
$size = (Get-Item -LiteralPath $destExe).Length

$verFile = Join-Path $downloadsDir.Path 'version.json'
if (Test-Path -LiteralPath $verFile) {
  $meta = Get-Content -LiteralPath $verFile -Raw | ConvertFrom-Json
} else {
  $meta = [PSCustomObject]@{}
}

$meta | Add-Member -NotePropertyName 'desktopFilename' -NotePropertyValue 'MarkIt-Setup-x64.exe' -Force
$meta | Add-Member -NotePropertyName 'desktopUrl' -NotePropertyValue '/downloads/MarkIt-Setup-x64.exe' -Force
$meta | Add-Member -NotePropertyName 'desktopAvailable' -NotePropertyValue $true -Force
$meta | Add-Member -NotePropertyName 'desktopSizeBytes' -NotePropertyValue $size -Force
$meta | Add-Member -NotePropertyName 'desktopSha256' -NotePropertyValue $hash -Force

$meta | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $verFile -Encoding UTF8
Write-Host "Ready for web download: $destExe ($size bytes, sha256=$hash)"
