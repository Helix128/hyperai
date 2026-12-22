# Stand-in for hypercompact's install-release.ps1.
param([switch] $SkipSetup)
$ErrorActionPreference = 'Stop'
Set-Content -LiteralPath (Join-Path $env:USERPROFILE 'install-compact.log') -Value "skip=$SkipSetup"
if (Test-Path -LiteralPath (Join-Path $env:USERPROFILE 'fail-install-compact')) { throw 'Checksum mismatch' }
$dir = Join-Path $env:LOCALAPPDATA 'Hypercompact\bin'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
Copy-Item -LiteralPath $env:FAKE_TOOL -Destination (Join-Path $dir 'hypercomp.exe')
