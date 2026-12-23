---
title: Install Hypercompact
description: Install the release on Linux or Windows, set up your clients, update, build from source and uninstall.
order: 2
group: Start
---

Install `hypercomp` and connect it to your coding clients. Releases cover Linux and Windows on x64 and ARM64. There are no macOS releases.

## Install on Linux

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.sh | sh
export PATH="$HOME/.local/bin:$PATH"
hypercomp status
```

The script needs `curl` or `wget`, and `sha256sum` or `shasum`. It puts `hypercomp` in `~/.local/bin` and runs `hypercomp install`. Because the script arrives through a pipe, that setup step asks nothing and writes configuration for all four clients, including ones you do not have installed.

`hypercomp status` lists each client with `INSTALLED`, `MCP`, `MODE` and the configuration path. Start a new client session afterwards. If the client shows a hook prompt, review it before you accept: the command should run your `hypercomp` with `handle` and the client name.

Saved output may contain sensitive data. Read [security](/hyperai/docs/compact/security/) before you use it on private work.

The script checks the release signature when `openssl` can verify Ed25519 (OpenSSL 3). Otherwise it warns, checks only the SHA-256 checksum, and you should run `hypercomp update`, which always verifies the signature.

## Choose clients and scope yourself

Install the binary without touching any client, then set up what you want.

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.sh | HYPERCOMPACT_SKIP_SETUP=1 sh
export PATH="$HOME/.local/bin:$PATH"
```

| Goal | Command |
| --- | --- |
| Pick from a menu | `hypercomp install` |
| All four clients | `hypercomp install all` |
| One client | `hypercomp install claude` (or `codex`, `agy`, `opencode`) |
| Only this repository | `hypercomp install codex --scope project` |
| Record eligible output without changing it | `hypercomp install claude --mode observe` |

For `--scope project`, run the command from the repository root or pass `--dir PATH`. Check that setup with `hypercomp status --scope project`, because plain `hypercomp status` shows only your user setup. Run without a target in a terminal, `hypercomp install` opens a menu with the clients it finds on `PATH`, plus the response skill (on by default), the mode and the scope. Move with the arrow keys, toggle with space, confirm with enter and quit with `q`.

## What setup writes

Each client gets a hook or plugin and the `hypercompact-skills` MCP server. Your own hooks and settings stay.

| Client | Hook or plugin (user / project) | MCP server entry |
| --- | --- | --- |
| Claude Code | `~/.claude/skills/hypercompact/` / `.claude/settings.json` | In that folder / `.mcp.json` |
| Codex CLI | `~/.codex/hooks.json` / `.codex/hooks.json` | `config.toml` in the same directory |
| Antigravity | `~/.gemini/config/plugins/hypercompact/` / `.agents/plugins/hypercompact/` | `mcp_config.json` in the plugin, and `~/.gemini/settings.json` if it exists (user scope) |
| OpenCode | `~/.config/opencode/plugins/hypercompact.js` / `.opencode/plugins/hypercompact.js` | Added by the plugin at run time |

For your user, Claude Code gets a plugin folder of its own, and your settings files stay as they are. If your version of Claude Code does not list that folder, or `~/.claude/skills` is a link or read-only, setup adds its entries to `~/.claude/settings.json` and `~/.claude.json` instead. `--in-settings` always does that.

In a file you share with other tools, setup adds only its own lines and keeps your order, spacing and comments. If it cannot do that safely, it leaves the file alone and names it. Before its first change to such a file, it keeps a private copy, which it deletes when uninstalling has cleaned the file.

`CLAUDE_CONFIG_DIR`, `CODEX_HOME` and `XDG_CONFIG_HOME` move the user paths of their client. The [session hint](/hyperai/docs/compact/reference/hooks-cli/) that setup adds also changes how the agent loads skills.

`--skill` installs the Hypercompact response skill, which asks the agent for shorter replies. It goes to `skills/hypercompact/SKILL.md` under `~/.claude`, `~/.agents` (Codex), `~/.gemini/config` (Antigravity) or `~/.config/opencode`. With project scope it goes under `.claude`, `.agents` or `.opencode`.

## Install on Windows

Run this in PowerShell. It needs OpenSSL 3, which Git for Windows includes.

```powershell
Invoke-WebRequest -UseBasicParsing https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.ps1 -OutFile "$env:TEMP\hypercompact-install.ps1"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$env:TEMP\hypercompact-install.ps1"
$env:Path = "$env:LOCALAPPDATA\Hypercompact\bin;$env:Path"
hypercomp --version
```

Add `%LOCALAPPDATA%\Hypercompact\bin` to your user `Path` for new terminals. The script accepts `-Version <tag>`, `-InstallDir <path>` and `-SkipSetup`. If `hypercomp.exe` is already there it stops, so use `hypercomp update`.

## Installer variables (Linux)

| Variable | Effect |
| --- | --- |
| `HYPERCOMPACT_VERSION` | Release tag to install. Default `latest`. |
| `HYPERCOMPACT_INSTALL_DIR` | Install directory. Default `~/.local/bin`. |
| `HYPERCOMPACT_BASE_URL` | Releases base URL. |
| `HYPERCOMPACT_SKIP_SETUP` | Any non-empty value leaves client configuration alone. |

The script also takes `--dry-run` and `--help`.

## Update

```sh
hypercomp update
```

This installs the latest stable release over the binary you are running. `hypercomp update channel nightly` installs the newest nightly once. The choice is not saved, so a later `hypercomp update` goes back to stable. Use `--version TAG` for a specific release, `--dir PATH` for another directory and `--dry-run` to see the download URLs first.

`update` replaces only the binary. Run `hypercomp install all` afterwards, or name the clients you use, with the same `--scope` and `--dir` options as the first time. The mode stays as it was. In Claude Code this moves an older setup from your settings files to the plugin folder. Then restart your clients.

## Build from source

You need Go 1.24 or newer.

```sh
git clone https://github.com/Helix128/hypercompact.git
cd hypercompact && ./install.sh
hypercomp install
```

`./install.sh [bin-directory]` builds into `~/.local/bin` by default. On Windows:

```powershell
Set-Location hypercompact
$bin = "$env:LOCALAPPDATA\Hypercompact\bin"
New-Item -ItemType Directory -Force -Path $bin | Out-Null
go build -o "$bin\hypercomp.exe" ./cmd/hypercomp
$env:Path = "$bin;$env:Path"
hypercomp install
```

## Uninstall

```sh
hypercomp uninstall claude
```

This removes the hooks, MCP entry and skill of one client. Entries you edited stay and are named. Add `--scope project` for a project setup. `hypercomp uninstall` with no target, or with `all`, removes all four clients and deletes the binary after you confirm; `-y` or `--yes` skips the question. If a client could not be cleaned, the binary stays. [Saved originals](/hyperai/docs/compact/security/) and statistics are kept unless you add `--purge`.

The [HyperAI installer](/hyperai/) can also update, repair or remove an installed tool. It shows its plan first.

Next: [daily use](/hyperai/docs/compact/usage/).
