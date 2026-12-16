---
title: Install and set up
description: Install the hypercoop binary, register it with your coding client and verify the setup.
order: 2
group: Start
---
## Requirements

Linux on amd64 or arm64 with glibc 2.35 or newer, such as Debian 12 or Ubuntu 22.04. Windows 11 on amd64 supports the client side only; hosting and administration need Linux. macOS is unsupported. You also need Git.

## Install

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercoop/main/scripts/install.sh | sh
```

The installer downloads the latest [release](https://github.com/Helix128/hypercoop/releases), verifies the archive SHA-256 checksum, writes `hypercoop` to `~/.local/bin` and configures your clients for all projects. It also sets up OpenCode when `opencode` is on your `PATH` or `~/.config/opencode` exists. Add `$HOME/.local/bin` to your `PATH` if needed, then restart your client.

| Variable | Effect |
| --- | --- |
| `HYPERCOOP_VERSION` | Pin a release tag (a `v*` tag). Default: latest. |
| `HYPERCOOP_INSTALL_DIR` | Destination directory. Default: `~/.local/bin`. |
| `HYPERCOOP_SKIP_SETUP` | When set, install the binary only and skip client configuration. |

Verify the result in your project:

```sh
hypercoop doctor --target all
```

`--target all` covers Codex, Claude and Antigravity. It does not include OpenCode.

## One project only

Install without touching user configuration, then initialize the repository. This example uses Codex; use `claude` for Claude Code.

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercoop/main/scripts/install.sh | HYPERCOOP_SKIP_SETUP=1 sh
export PATH="$HOME/.local/bin:$PATH"
hypercoop init --target codex
hypercoop setup --target codex --local
hypercoop doctor --target codex
```

Antigravity reads project rules and skills but needs user-level MCP registration: run `hypercoop init --target agy` in the repository and `hypercoop setup --target agy --global` once.

## All projects, or repeat setup

```sh
hypercoop setup --global --target all
hypercoop init --global --target all
hypercoop doctor --target all
```

Global setup registers MCP in `~/.claude.json`, `~/.codex/config.toml` and `~/.gemini/config/mcp_config.json`. Global init installs rules, skills and agent profiles for Claude Code and Codex. `setup` also accepts `--dry-run`, `--force` and `--optimize`.

## OpenCode

OpenCode is opt-in.

```sh
hypercoop init --target opencode
hypercoop setup --target opencode
hypercoop doctor --target opencode
```

`setup --target opencode` registers the server in `opencode.jsonc` (or an existing `opencode.json`); with `--global` it edits `~/.config/opencode/`. An existing different `hypercoop` entry is kept unless you pass `--force`.

## Client files

`init` manages the block between `<!-- BEGIN hypercoop -->` and `<!-- END hypercoop -->` in the client instructions. Text outside the block is left alone.

| Client | Project files | MCP configuration |
| --- | --- | --- |
| Codex CLI | `AGENTS.md`, `.agents/rules/`, `.agents/skills/`, `.codex/agents/` | `.codex/config.toml` |
| Claude Code | `CLAUDE.md`, `.claude/rules/`, `.claude/skills/`, `.claude/agents/`, `.claude/settings.json` | `.mcp.json` |
| Antigravity | `AGENTS.md`, `.agents/rules/`, `.agents/skills/`, `.agents/agents/` | `~/.gemini/config/mcp_config.json` |
| OpenCode | `AGENTS.md`, `.agents/rules/`, `.agents/skills/`, `.opencode/agents/` | `opencode.jsonc` or `opencode.json` |

`hypercoop status` reports profiles that differ from the shipped ones. Review conflicts before replacing customized files with `init --force`.

## From source

```sh
cargo install --path . --locked
```

Run this in a checkout of the [repository](https://github.com/Helix128/hypercoop). Check `command -v hypercoop` if you already have a release installed, so your shell resolves the binary you expect.

## Update

```sh
hypercoop update
hypercoop update --version <TAG>
```

For shared sessions the client and server must be upgraded together; see [Shared sessions](/hyperai/docs/coop/sessions/#upgrades).

## Model and effort per role

Each role has defaults, which you can override in `.hypercoop/config.toml` and apply by running `hypercoop init`. See [Configuration](/hyperai/docs/coop/reference/cli-mcp/#role-settings).
