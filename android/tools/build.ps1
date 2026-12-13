# Runs a Gradle task from the command line and prints only what matters.
# Usage: android\tools\build.ps1 [gradle args]   (default: :app:compileDebugKotlin)
# The short TEMP path works around a JDK loopback failure when TEMP is long.
$tmp = Join-Path $env:USERPROFILE '.gradle\tmp'
New-Item -ItemType Directory -Force $tmp | Out-Null
$env:TEMP = $tmp
$env:TMP = $tmp
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
$env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk'

$root = Split-Path $PSScriptRoot -Parent
[string[]]$gradleArgs = @($args)
if ($gradleArgs.Count -eq 0) { $gradleArgs = @(':app:compileDebugKotlin') }

$out = & (Join-Path $root 'gradlew.bat') -p $root @gradleArgs --console=plain 2>&1 | ForEach-Object { "$_" }
$code = $LASTEXITCODE
$out |
    Where-Object { $_ -notmatch '^\s+at |^> Task |^Download |^\s*$|RemoteException|^WARNING: |^w: ' } |
    Select-Object -First 120
exit $code
