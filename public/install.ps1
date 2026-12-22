# Downloads the HyperAI installer for Windows, checks its SHA-256, runs it and deletes it.
# Works in Windows PowerShell 5.1 and PowerShell 7.
#
#   irm https://helix128.github.io/hyperai/install.ps1 | iex
#
# `iex` takes no arguments. To pass them, run the script as a script block:
#
#   & ([scriptblock]::Create((irm https://helix128.github.io/hyperai/install.ps1))) --yes
#
# The exit code is left in $LASTEXITCODE. `exit` is used only when this runs as a
# script file, because with `iex` it would close your window.

# The outer braces make a download that is cut short fail to parse, so nothing runs.
if ($true) {
    & {
        $ErrorActionPreference = 'Stop'
        $ProgressPreference = 'SilentlyContinue'
        $code = 1
        $dir = $null
        $tls = [Net.ServicePointManager]::SecurityProtocol
        # PowerShell reads `compact,coop` as a list. Give the program the text you typed.
        $forward = @(foreach ($a in $args) { if ($a -is [array]) { $a -join ',' } else { "$a" } })

        try {
            $base = 'https://github.com/Helix128/hyperai/releases/latest/download'
            $web = @{ UseBasicParsing = $true }
            # HYPERAI_BASE_URL exists for tests, so only addresses of this computer are accepted.
            if ($env:HYPERAI_BASE_URL) {
                $uri = $null
                if (-not ([uri]::TryCreate($env:HYPERAI_BASE_URL, [UriKind]::Absolute, [ref]$uri) -and
                        $uri.Scheme -in 'http', 'https' -and -not $uri.UserInfo -and
                        $uri.Host -in '127.0.0.1', 'localhost', '[::1]')) {
                    throw 'HYPERAI_BASE_URL is accepted only for loopback addresses such as http://127.0.0.1:8000. Nothing was run.'
                }
                $base = $uri.AbsoluteUri.TrimEnd('/')
                # No redirects, so the request stays on this computer.
                $web.MaximumRedirection = 0
            }

            if ($env:OS -ne 'Windows_NT') {
                throw 'This system is not supported. This script runs on Windows x64 or ARM64. On Linux, run: curl -fsSL https://helix128.github.io/hyperai/install.sh | sh'
            }
            # The registry names the processor of the machine, also from an emulated PowerShell.
            $arch = (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment').PROCESSOR_ARCHITECTURE
            switch ($arch) {
                'AMD64' { $asset = 'hyperai_windows_amd64.exe' }
                'ARM64' { $asset = 'hyperai_windows_arm64.exe' }
                default { throw "Windows on $arch is not supported. HyperAI runs on x64 or ARM64." }
            }

            # Windows PowerShell 5.1 may not offer TLS 1.2 by default.
            [Net.ServicePointManager]::SecurityProtocol = $tls -bor [Net.SecurityProtocolType]::Tls12

            $path = Join-Path ([IO.Path]::GetTempPath()) ('hyperai-' + [guid]::NewGuid().ToString('N'))
            $dir = (New-Item -ItemType Directory -Path $path).FullName

            Write-Host "Downloading $asset"
            foreach ($name in 'checksums.txt', $asset) {
                try {
                    Invoke-WebRequest @web -Uri "$base/$name" -OutFile (Join-Path $dir $name)
                } catch {
                    throw "$base/$name could not be downloaded. Nothing was run. $($_.Exception.Message)"
                }
            }

            $expected = @(foreach ($line in Get-Content -LiteralPath (Join-Path $dir 'checksums.txt')) {
                    $fields = -split $line
                    if ($fields.Count -eq 2 -and ($fields[1] -ceq $asset -or $fields[1] -ceq "*$asset")) { $fields[0] }
                })
            if ($expected.Count -eq 0) { throw "checksums.txt does not list $asset. Nothing was run." }

            $exe = Join-Path $dir $asset
            # .NET directly: Get-FileHash is missing from some Windows PowerShell 5.1 sessions.
            $stream = [IO.File]::OpenRead($exe)
            try {
                $actual = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($stream)) -replace '-'
            } finally {
                $stream.Dispose()
            }
            if ($expected.Count -ne 1 -or $actual -ne $expected[0]) {
                throw "The checksum does not match for $asset. Nothing was run."
            }

            # The program's own messages and exit code are not PowerShell errors.
            $ErrorActionPreference = 'Continue'
            $PSNativeCommandUseErrorActionPreference = $false
            & $exe @forward
            $code = $LASTEXITCODE
        } catch {
            [Console]::Error.WriteLine("HyperAI: $($_.Exception.Message)")
        } finally {
            [Net.ServicePointManager]::SecurityProtocol = $tls
            if ($dir) { Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue }
        }

        $global:LASTEXITCODE = $code
        if ($PSCommandPath) { exit $code }
    } @args
}
