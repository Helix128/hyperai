# Stand-in for hypercoop's install.ps1.
$ErrorActionPreference = 'Stop'
Set-Content -LiteralPath (Join-Path $env:USERPROFILE 'install-coop.log') -Value "skip=$env:HYPERCOOP_SKIP_SETUP"
if (Test-Path -LiteralPath (Join-Path $env:USERPROFILE 'fail-install-coop')) { throw 'Checksum mismatch' }
# Hang with a child of our own, to check that cancelling stops the whole tree.
if (Test-Path -LiteralPath (Join-Path $env:USERPROFILE 'hang')) {
    $child = Start-Process -PassThru -NoNewWindow -FilePath "$env:SystemRoot\System32\PING.EXE" -ArgumentList '-n', '60', '127.0.0.1'
    Set-Content -LiteralPath (Join-Path $env:USERPROFILE 'child.pid') -Value $child.Id
    [Console]::Out.WriteLine('hanging')
    [Console]::Out.Flush()
    $child.WaitForExit()
}
$dir = Join-Path $env:LOCALAPPDATA 'Programs\hypercoop'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
Copy-Item -LiteralPath $env:FAKE_TOOL -Destination (Join-Path $dir 'hypercoop.exe')
