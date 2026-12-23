---
title: Install and set up
description: Install the hypercoop binary, set up your client and check that it works.
order: 2
group: Start
---
This page gets `hypercoop` running with your client, for all your projects or for one.

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercoop/main/scripts/install.sh | sh
```

## What you need

Git, and one of these platforms:

| Platform | Support |
| --- | --- |
| Linux (amd64, arm64) with glibc 2.35 or newer, such as Debian 12 or Ubuntu 22.04 | Everything |
| Windows 11 (amd64) | Local workflow and joining team sessions. It cannot run a server, create a session or administer one. |
| macOS | Not supported |

## Install on Linux

The command above downloads the latest [release](https://github.com/Helix128/hypercoop/releases), checks the archive against its SHA-256 checksum, writes `hypercoop` to `~/.local/bin` and sets up Claude Code, Codex CLI and Antigravity for all projects. It also sets up OpenCode when `opencode` is on your `PATH` or `~/.config/opencode` exists. Add `$HOME/.local/bin` to your `PATH` if needed, then restart your client.

The [environment variables](/hyperai/docs/coop/reference/cli-mcp/#environment-variables) pin a version, change the directory or skip the client setup.

## Install on Windows

Download [`scripts/install.ps1`](https://github.com/Helix128/hypercoop/blob/main/scripts/install.ps1), read it and run it in PowerShell. It checks the checksum, installs to `%LOCALAPPDATA%\Programs\hypercoop` and sets up your clients. Install Git for Windows too.

## Set up one project only

Install the binary without touching your user configuration, then set up the repository. This example uses Codex CLI; use `claude` for Claude Code.

```sh
curl -fsSL https://raw.githubusercontent.com/Helix128/hypercoop/main/scripts/install.sh | HYPERCOOP_SKIP_SETUP=1 sh
export PATH="$HOME/.local/bin:$PATH"
hypercoop init --target codex
hypercoop setup --target codex --local
hypercoop doctor --target codex
```

Antigravity reads rules and skills from the project but registers MCP only for your user. Run `hypercoop init --target agy` in the repository and `hypercoop setup --target agy --global` once.

## Set up all projects again

Use this after a build from source, or to repeat the setup.

```sh
hypercoop setup --global --target all
hypercoop init --global --target all
hypercoop doctor --target all
```

`setup` registers the MCP server. In Claude Code it makes a plugin folder, `~/.claude/skills/hypercoop/`, and adds one line for subagents to `~/.claude/settings.json`. If your version of Claude Code does not list that folder, or `~/.claude/skills` is a link or read-only, it adds an entry to `~/.claude.json` instead. `--in-settings` always does that. In a file you share with other tools, `setup` adds only its own lines and keeps your order, spacing and comments. Before its first change to such a file, it keeps a private copy in `~/.config/hypercoop/backups/`, which it deletes when uninstalling has cleaned the file.

With the plugin folder, the MCP tools are named `mcp__plugin_hypercoop_hypercoop__<tool>`. If a permission rule or hook of yours uses `mcp__hypercoop__<tool>`, `setup` tells you the new name. It does not change your rule.

`init` installs rules, skills and agent profiles; globally it does so for Claude Code and Codex CLI. Restart your client and accept its trust prompts.

## OpenCode

The `all` target covers Claude Code, Codex CLI and Antigravity. Ask for OpenCode by name:

```sh
hypercoop init --target opencode
hypercoop setup --target opencode
hypercoop doctor --target opencode
```

`setup` writes to the project `opencode.jsonc`, or to an existing `opencode.json`. With `--global` it writes under `~/.config/opencode/`. It keeps your comments and other entries, and a different `hypercoop` entry unless you pass `--force`. Global setup also adds `~/.agents/rules/workflow.md` to `instructions`, and global `init` writes that rule and the skills under `~/.agents/`. Global `init` writes no `AGENTS.md`.

Project `init` writes the [OpenCode files](/hyperai/docs/coop/reference/cli-mcp/#files), with one agent per role. No role can start subagents. The worker is the only role that can edit your code, and only the worker and the reviewer can use the shell. `doctor --target opencode` also reports whether the Hypercompact plugin is present.

## Check that it worked

```sh
hypercoop doctor --target all
hypercoop status
```

For each client, `doctor` reports the agent profiles and whether MCP is registered. `status` reports the project files and lists profiles that differ from the shipped ones.

`init` manages only the block between `<!-- BEGIN hypercoop -->` and `<!-- END hypercoop -->` in your instruction files. It keeps files you edited and reports them. `init --force` replaces them, so review them first. The [reference](/hyperai/docs/coop/reference/cli-mcp/#files) lists the files per client.

Setup preserves Hypercompact's MCP entry, hooks and plugins. Broken markers around its entry in the Codex configuration [stop setup](/hyperai/docs/coop/troubleshooting/#setup).

## Build from source

In a checkout of the [repository](https://github.com/Helix128/hypercoop), with a Rust toolchain that supports the 2024 edition:

```sh
cargo install --path . --locked
```

If you also have a release installed, check `command -v hypercoop` to see which one your shell runs.

## Update

```sh
hypercoop update
hypercoop update --version <TAG>
```

`update` replaces the binary and leaves your client setup alone. Afterwards, run `hypercoop setup --global` and `hypercoop init --global` with the `--target` you used the first time, and restart your client. Global files you did not edit are refreshed; the ones you edited stay and are named. In a project with its own setup, run `hypercoop init` again there. The interview skill is now called `hypercoop-discovery`: `hypercoop init --force` removes the old `discovery` skill if you never edited it, and without `--force` `init` tells you it is there. With team sessions, follow [Upgrade](/hyperai/docs/coop/hosting/#upgrade).

On Windows, version 2.0.1 and earlier can't update from PowerShell 7: the command stops with a message about `Get-FileHash` and keeps the program you had. Run that update from Command Prompt or Windows PowerShell. Later versions update from any of them.

## Uninstall

```sh
hypercoop uninstall --dry-run
hypercoop uninstall
```

`--dry-run` shows the plan and changes nothing. Without it, the command lists what it will delete and asks. It removes what Hypercoop installed for your user in the four clients, then the program. Files and entries you edited stay and are named, and your projects are not touched.

| Option | Effect |
| --- | --- |
| `--target <client>` | Clean one client and keep the program. |
| `--force` | Also remove files you edited. |
| `--purge` | Also delete session links and credentials, but never the database of a session you host. |
| `--yes` | Skip the question. |

The [HyperAI installer](/hyperai/) can also update, repair or remove an installed tool. It shows its plan first.

## Next step

[Build your first feature](/hyperai/docs/coop/usage/).
