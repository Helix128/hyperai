---
title: Install
description: Install Hypercompact on Linux or Windows, choose a hook scope, update, or build from source.
order: 2
group: Start
---

Releases support Linux and Windows on x64 and ARM64. The release installer on Linux puts `hypercomp` in `~/.local/bin` and registers hooks for the clients it finds.

## Linux quick install

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.sh | sh
export PATH="$HOME/.local/bin:$PATH"
hypercomp hooks status
```

Start a new client session and review any hook prompts. Saved output may contain sensitive data; see [SECURITY.md](https://github.com/Helix128/hypercompact/blob/main/SECURITY.md) before using it on private logs.

### Installer environment variables

| Variable | Effect |
| --- | --- |
| `HYPERCOMPACT_VERSION` | Release tag to install (default `latest`). |
| `HYPERCOMPACT_INSTALL_DIR` | Install directory (default `~/.local/bin`). |
| `HYPERCOMPACT_BASE_URL` | Release base URL (default the GitHub releases of `Helix128/hypercompact`). |
| `HYPERCOMPACT_SKIP_SETUP` | When set, installs the binary and leaves client configuration alone. |

The script also accepts `--dry-run` and `--help`.

## Choose the scope yourself

Install the binary without client setup, then configure what you need. For project scope, run the command from the repository root.

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.sh | HYPERCOMPACT_SKIP_SETUP=1 sh
export PATH="$HOME/.local/bin:$PATH"
```

| Goal | Command |
| --- | --- |
| Configure all installed clients | `hypercomp install` |
| Only Claude Code | `hypercomp install claude` |
| Only OpenCode | `hypercomp install opencode` |
| Only Codex in this repository | `hypercomp install codex --scope project` |
| Measure eligible output without changing it | `hypercomp install --mode observe` |

`hypercomp install` with no target opens an interactive TUI on a terminal and configures all clients otherwise. Run `hypercomp hooks status` to check registration, then restart the client. To remove a project registration, use the same target and scope:

```sh
hypercomp hooks uninstall codex --scope project
```

## Windows

Run this in PowerShell. The installer uses OpenSSL 3 (also bundled with Git for Windows) to verify signed checksums.

```powershell
Invoke-WebRequest -UseBasicParsing https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release.ps1 -OutFile "$env:TEMP\hypercompact-install.ps1"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$env:TEMP\hypercompact-install.ps1"
$env:Path = "$env:LOCALAPPDATA\Hypercompact\bin;$env:Path"
hypercomp --version
```

Add `%LOCALAPPDATA%\Hypercompact\bin` to your user `Path` for future terminals. Pass `-Version <tag>` for a specific release or `-SkipSetup` to leave client configuration alone.

## Update

```sh
hypercomp update
hypercomp update channel stable
hypercomp update channel nightly
hypercomp update --version <tag>
```

`hypercomp update` defaults to the stable channel. Options: `--version TAG`, `--dir PATH`, `--dry-run`. `--version` cannot be combined with `channel`. The updater verifies the Ed25519 signature on the checksum list and the archive SHA-256 before installing.

## Build from source

Requires Go 1.24 or newer.

```sh
git clone https://github.com/Helix128/hypercompact.git
cd hypercompact && ./install.sh
```

`./install.sh [bin-directory]` builds `hypercomp` into `~/.local/bin` by default. Then run `hypercomp install`.

## Uninstall

`hypercomp uninstall <claude|codex|agy|opencode>` removes the integration for one client. With no target or with `all`, it asks for confirmation (`-y` or `--yes` skips it) and also deletes the `hypercomp` binary.

Next: [usage](/hyperai/docs/compact/usage/).
