$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
$env:JAVA_HOME=Split-Path (Split-Path (Get-Command javac).Source)
$bt="$env:ANDROID_HOME\build-tools\35.0.0"
$android="$env:ANDROID_HOME\platforms\android-35\android.jar"
function Assert-MarkItBuild { if($LASTEXITCODE -ne 0){throw "Build failed at $($MyInvocation.ScriptLineNumber)"} }
Push-Location web
try {
 if(!(Test-Path node_modules/.bin/vite.cmd)){npm.cmd ci --no-audit; Assert-MarkItBuild}
 npm.cmd run build; Assert-MarkItBuild
} finally {Pop-Location}
$out="out-"+[guid]::NewGuid().ToString('N').Substring(0,8)
New-Item -Type Directory "$out/classes","$out/dex" | Out-Null
$main='app/src/main'
& "$bt\aapt2.exe" compile --dir "$main/res" -o "$out/res.zip"; Assert-MarkItBuild
& "$bt\aapt2.exe" link --java "$out/generated" -o "$out/core.apk" -I $android --manifest "$main/AndroidManifest.xml" "$out/res.zip"; Assert-MarkItBuild
$src=(Get-ChildItem "$main/java","$out/generated" -Recurse -Filter *.java).FullName
javac -encoding UTF-8 --release 8 -classpath $android -d "$out/classes" $src; Assert-MarkItBuild
jar cf "$out/classes.jar" -C "$out/classes" .; Assert-MarkItBuild
& "$bt\d8.bat" --min-api 26 --lib $android --output "$out/dex" "$out/classes.jar"; Assert-MarkItBuild
# Stage assets under assets/ and let jar build POSIX entry paths, including on Windows.
Copy-Item -LiteralPath web/dist -Destination "$out/assets" -Recurse
jar uf "$out/core.apk" -C "$out/dex" classes.dex -C "$out" assets; Assert-MarkItBuild
$entries = jar tf "$out/core.apk"
Assert-MarkItBuild
if ($entries | Where-Object { $_.Contains('\') }) { throw "Invalid APK path separator" }
$root=(Resolve-Path web/dist).Path
Get-ChildItem web/dist -File -Recurse | ForEach-Object {
    $expected='assets/'+$_.FullName.Substring($root.Length+1).Replace('\','/')
    if($entries -cnotcontains $expected){throw "Missing APK entry $expected"}
}
& "$bt\zipalign.exe" -f 4 "$out/core.apk" "$out/aligned.apk"; Assert-MarkItBuild
$key="$HOME\.android\debug.keystore"
if(!(Test-Path $key)){New-Item -ItemType Directory -Force (Split-Path $key) | Out-Null; keytool -genkeypair -keystore $key -storepass android -keypass android -alias androiddebugkey -dname 'CN=Android Debug,O=Android,C=US' -keyalg RSA -validity 10000; Assert-MarkItBuild}
& "$bt\apksigner.bat" sign --ks $key --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android --out "$out/MarkIt.apk" "$out/aligned.apk"; Assert-MarkItBuild
& "$bt\apksigner.bat" verify --verbose "$out/MarkIt.apk"; Assert-MarkItBuild
Copy-Item "$out/MarkIt.apk" MarkIt.apk -Force
} finally { Pop-Location }
