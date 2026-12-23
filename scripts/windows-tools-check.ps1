# Installs, repairs and removes the real tools with the installer, in throwaway homes.
# CI runs it on Windows; C:\e2e\bin holds the three programs.
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$root = 'C:\e2e'
$problems = @(); $label = ''
function Check($name, $ok) { if ($ok) { Write-Host "ok    $name" } else { Write-Host "FAIL  $name"; $script:problems += "$label`: $name" } }

# Stand-in clients: they log the call and answer with a version. claude also lists the
# plugin folders, unless the home holds a file named no-plugins.
Set-Content "$root\client.go" @'
package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

func main() {
	f, _ := os.OpenFile(filepath.Join(os.Getenv("USERPROFILE"), "client-calls.log"), os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o600)
	fmt.Fprintln(f, filepath.Base(os.Args[0]), strings.Join(os.Args[1:], " "))
	if strings.HasPrefix(strings.Join(os.Args[1:], " "), "plugin list") {
		home := os.Getenv("USERPROFILE")
		list := []string{}
		if _, err := os.Stat(filepath.Join(home, "no-plugins")); err != nil {
			found, _ := filepath.Glob(filepath.Join(home, ".claude", "skills", "*", ".claude-plugin", "plugin.json"))
			for _, f := range found {
				list = append(list, fmt.Sprintf(`{"id":"%s@skills-dir","enabled":true}`, filepath.Base(filepath.Dir(filepath.Dir(f)))))
			}
		}
		fmt.Println("[" + strings.Join(list, ",") + "]")
		return
	}
	fmt.Println("1.0.0 (stand-in)")
}
'@
foreach ($c in 'claude', 'codex', 'opencode') { go build -o "$root\clients\$c.exe" "$root\client.go" }
Set-Content "$root\scripts\hypercompact.ps1" "`$d = Join-Path `$env:LOCALAPPDATA 'Hypercompact\bin'; New-Item -ItemType Directory -Force `$d | Out-Null; Copy-Item $root\bin\hypercomp.exe `$d"
Set-Content "$root\scripts\hypercoop.ps1" "`$d = Join-Path `$env:LOCALAPPDATA 'Programs\hypercoop'; New-Item -ItemType Directory -Force `$d | Out-Null; Copy-Item $root\bin\hypercoop.exe `$d"

foreach ($form in 'folder', 'settings') {
$h = "$root\home-$form"; $script:label = $form; Write-Host "=== $form ==="
$env:USERPROFILE = $h; $env:HOME = $h; $env:APPDATA = "$h\AppData\Roaming"; $env:LOCALAPPDATA = "$h\AppData\Local"
$compact = "$h\AppData\Local\Hypercompact\bin"; $coop = "$h\AppData\Local\Programs\hypercoop"
$env:PATH = "$compact;$coop;$root\clients;C:\Windows\System32;C:\Windows;C:\Windows\System32\WindowsPowerShell\v1.0"
New-Item -ItemType Directory -Force "$h\.claude", "$h\.codex", $env:APPDATA, $env:LOCALAPPDATA | Out-Null
$mine = @{
  "$h\.claude\CLAUDE.md"     = "# My own rules`r`n`r`nAlways be kind.`r`n"
  "$h\.claude\settings.json" = "{`r`n  `"theme`": `"dark`"`r`n}`r`n"
  "$h\.codex\config.toml"    = "# my codex`r`nmodel = `"x`"`r`n"
}
foreach ($f in $mine.Keys) { [IO.File]::WriteAllText($f, $mine[$f]) }
if ($form -eq 'settings') { New-Item "$h\no-plugins" | Out-Null }
$folders = "$h\.claude\skills\hypercompact", "$h\.claude\skills\hypercoop"
function Forms {
  $inFolder = @($folders | Where-Object { Test-Path "$_\.claude-plugin\plugin.json" }).Count
  $user = if (Test-Path "$h\.claude.json") { [IO.File]::ReadAllText("$h\.claude.json") } else { '' }
  "$inFolder folders, " + @('"hypercompact-skills"', '"hypercoop"' | Where-Object { $user.Contains($_) }).Count + ' entries'
}
$expected = if ($form -eq 'settings') { '0 folders, 2 entries' } else { '2 folders, 0 entries' }
function Hyper { $script:out = & "$root\bin\hyperai.exe" --scripts "$root\scripts" @args 2>&1 | Out-String; $script:code = $LASTEXITCODE; Write-Host "--- hyperai $args -> $code"; Write-Host $out }

Hyper --yes --clients 'claude,codex,opencode'
Check 'install exits 0' ($code -eq 0)
Check 'both programs are there' ((Test-Path "$compact\hypercomp.exe") -and (Test-Path "$coop\hypercoop.exe"))
Check 'every client is ready' (([regex]::Matches($out, ': ready')).Count -eq 6)
Check "both tools are registered once ($(Forms))" ((Forms) -eq $expected)

Hyper --action repair --yes --clients 'claude,codex,opencode'
Check 'repair exits 0' ($code -eq 0)
Check "and still once after a repair ($(Forms))" ((Forms) -eq $expected)

Hyper --action uninstall --yes --clients codex
Check 'removing one client exits 0' ($code -eq 0)
Check 'the programs stay' ((Test-Path "$compact\hypercomp.exe") -and (Test-Path "$coop\hypercoop.exe"))
Check 'codex settings are back' ([IO.File]::ReadAllText("$h\.codex\config.toml") -ceq $mine["$h\.codex\config.toml"])

Add-Content "$h\.claude\rules\workflow.md" 'my note'
Hyper --action uninstall --yes
Check 'uninstall exits 0' ($code -eq 0)
Check 'the clients to restart are named' ($out -match 'Restart Claude Code')
Check "nothing is registered ($(Forms))" ((Forms) -eq '0 folders, 0 entries')
Check 'the edited file is named' ($out -match 'you edited it')
Check 'the edited file stays' (Test-Path "$h\.claude\rules\workflow.md")
foreach ($try in 1..60) { if (!(Get-ChildItem $compact, $coop -Force -Recurse -ErrorAction SilentlyContinue)) { break }; Start-Sleep -Milliseconds 500 }
Get-ChildItem $compact, $coop -Force -Recurse -ErrorAction SilentlyContinue | ForEach-Object { Write-Host "left: $($_.FullName)" }
Check 'both programs deleted themselves' (!(Get-ChildItem $compact, $coop -Force -Recurse -ErrorAction SilentlyContinue))
foreach ($f in $mine.Keys) { Check "identical: $f" ([IO.File]::ReadAllText($f) -ceq $mine[$f]) }

Hyper --action uninstall --yes
Check 'uninstalling again exits 0' ($code -eq 0)

Hyper --yes --clients claude
Check 'an edited file is never overwritten' (($code -eq 1) -and ($out -match '--force') -and ((Get-Content -Raw "$h\.claude\rules\workflow.md") -match 'my note'))
Remove-Item "$h\.claude\rules\workflow.md"
Hyper --yes --clients claude
Check 'installing again exits 0' ($code -eq 0)

# A skills folder that is a junction: the entry is used and nothing behind it changes.
Hyper --action uninstall --yes
Remove-Item -Recurse -Force "$h\.claude\skills" -ErrorAction SilentlyContinue
New-Item -ItemType Directory "$h\elsewhere" | Out-Null
New-Item -ItemType Junction -Path "$h\.claude\skills" -Target "$h\elsewhere" | Out-Null
function Tool($name) { $script:out = & "$root\bin\$name.exe" @args 2>&1 | Out-String; $script:code = $LASTEXITCODE; Write-Host "--- $name $args -> $code"; Write-Host $out }
Tool hypercoop setup --global --target claude
Check 'hypercoop sets up beside a linked skills folder' (($code -eq 0) -and ($out -match 'is a link') -and ((Forms) -eq '0 folders, 1 entries'))
Tool hypercoop init --global --target claude
Check 'its interview skill is left out and named' (($code -eq 0) -and ($out -match 'is a link'))
Tool hypercomp install claude
Check 'hypercompact installs beside a linked skills folder' (($code -eq 0) -and ($out -match 'is a link') -and ((Forms) -eq '0 folders, 2 entries'))
Check 'nothing is behind the link' (!(Get-ChildItem "$h\elsewhere" -Force))
Tool hypercomp uninstall claude
Check 'hypercompact is taken out again' (($code -eq 0) -and ((Forms) -eq '0 folders, 1 entries'))
Tool hypercoop uninstall --target claude --yes
Check 'hypercoop is taken out again' (($code -eq 0) -and ((Forms) -eq '0 folders, 0 entries') -and (Test-Path "$h\elsewhere"))
Hyper --yes --clients claude
Check 'the installer works with a linked skills folder' (($code -eq 0) -and ((Forms) -eq '0 folders, 2 entries') -and !(Get-ChildItem "$h\elsewhere" -Force))
Hyper --action uninstall --yes
Check 'and uninstalls with one' (($code -eq 0) -and ((Forms) -eq '0 folders, 0 entries') -and (Test-Path "$h\elsewhere"))

# The user links the skills folder after installing: the plugin behind it is not touched.
if ($form -eq 'folder') {
  [IO.Directory]::Delete("$h\.claude\skills")
  Tool hypercomp install claude
  Check 'hypercompact is in its folder' (($code -eq 0) -and ((Forms) -eq '1 folders, 0 entries'))
  Remove-Item -Recurse -Force "$h\elsewhere"; Move-Item "$h\.claude\skills" "$h\elsewhere"
  New-Item -ItemType Junction -Path "$h\.claude\skills" -Target "$h\elsewhere" | Out-Null
  Tool hypercomp uninstall claude
  Check 'uninstall names a plugin behind a link and leaves it' (($code -eq 1) -and ($out -match 'is a link') -and (Test-Path "$h\elsewhere\hypercompact\.claude-plugin\plugin.json"))
}

Write-Host 'Left in the home folder:'; Get-ChildItem $h -Recurse -File -Force | ForEach-Object { Write-Host "  $($_.FullName)" }
}
if ($problems) { throw "Failed: $($problems -join '; ')" }
Write-Host 'All checks passed.'
