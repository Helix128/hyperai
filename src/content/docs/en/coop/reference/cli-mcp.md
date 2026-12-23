---
title: CLI and MCP reference
description: Commands, flags, MCP tools, configuration keys, environment variables and files.
order: 20
group: Reference
---
Look up any command, tool, key or file here. `hypercoop --help` prints the usage lines and `hypercoop --version` the version.

```sh
hypercoop --help
hypercoop session --help
```

## Setup commands

| Command | Purpose |
| --- | --- |
| `init --target <codex\|claude\|agy\|opencode\|all> [--mode <auto\|strict>] [--force] [--with-git-hook]` | Write rules, skills, profiles, starter contracts and config in the project. `--with-git-hook` adds a pre-commit hook that runs `validate`. |
| `init --global [--target <codex\|claude\|opencode\|all>] [--force]` | Install them for all projects. |
| `setup [--target <codex\|claude\|agy\|opencode\|all>] [--local\|--global] [--in-settings] [--optimize] [--dry-run] [--force]` | Register the MCP server. `--in-settings` uses Claude Code's settings files instead of a plugin folder. `--optimize` also prunes stale worktrees and configures build caches it finds. |
| `doctor [--target <codex\|claude\|agy\|opencode\|all>]` | Check registration and profiles. |
| `status [--json]` | Show contracts, profiles and tasks. |
| `update [--version <TAG>]` | Replace the binary with a release. |
| `uninstall [--target <codex\|claude\|agy\|opencode\|all>] [--dry-run] [--yes] [--force] [--purge]` | Remove what Hypercoop installed for your user. See [Uninstall](/hyperai/docs/coop/install/#uninstall). |
| `mcp` | Run the MCP server over stdio. Your client starts it. |

Every command starts with `hypercoop`. The `all` target leaves OpenCode out, except in `uninstall`.

## Task commands

| Command | Purpose |
| --- | --- |
| `validate [--strict]` | Check the contracts. Exit code 0 means work can proceed. |
| `approve [--by <name>]` | A person approves the contracts in strict mode. |
| `mode [<auto\|strict>]` | Show or set the mode. |
| `dispatch [--client <codex\|claude\|opencode\|agy>] [--client-limit <N>] [--priority <balanced\|time\|quota>] [--impl-max <N>] [--research-max <N>] [--json]` | Recommend a strategy and waves. |
| `graph [--format <mermaid\|tree>] [--edges depends,files,ac,state]` | Print the graph. `--edges` applies to Mermaid; the default is `depends`. |
| `ready [--max <N>] [--json]` | List tasks whose dependencies are done. |
| `claim <TASK_ID> [--owner <name>] [--no-worktree] [--allow-overlap] [--json]` | Claim a task and create its worktree. |
| `release <TASK_ID> [--force] [--json]` | Release a claim. It refuses while there is uncommitted or unmerged work; `--force` discards it. |
| `qa-packet <TASK_ID> [--json]` | Build the review input. |
| `record-qa <TASK_ID> --result <pass\|fail> --summary <text> [--tests <cmd>] [--findings <text>] [--hc-ref <SPEC>]... [--json]` | Record a verdict. `SPEC` is a Hypercompact recovery ID, `<id>:<first>:<last>` or JSON. |
| `record-usage <TASK_ID> [--role <name>] [--model <name>] [--model-tier <tier>] [--effort <level>] [--reason <text>] [--input-tokens N] [--output-tokens N] [--cache-read-tokens N] [--cache-creation-tokens N] [--usd F] [--quota F] [--json]` | Record measured usage. |
| `usage [--task <TASK_ID>] [--json]` | Show recorded usage. |
| `complete <TASK_ID> [--no-merge] [--skip-qa] [--test-cmd <CMD>] [--json]` | Check and merge. `--no-merge` only marks the task; `--skip-qa` skips the review requirement. |
| `dashboard [--no-browser]` | Serve the local dashboard. |

## Session and server commands

| Command | Purpose |
| --- | --- |
| `serve [--listen <address>] [--db <path>] --admin-token-file <path>` | Run the server. |
| `session create\|join --server <origin> --name <name> --owner <owner> [--secret-file <path>] [--no-browser]` | Create or join a session. |
| `session trust <origin>` | Trust an HTTPS server. |
| `session leave\|rotate\|dashboard\|open` | Unlink, rotate the invitation, print credentials or open the dashboard. |
| `session revoke <MEMBER_ID>` | Revoke a member. |
| `session plan check\|push [--release-claims] [--json]` | Preview or apply a plan revision. |
| `session progress <TASK_ID> [--subtasks 1,2] [--percent N] [--note TEXT] [--json]` | Report progress. |
| `session complete <TASK_ID> --commit <SHA> --integration-ref <ref> --qa-passed` | Record a merged task. |
| `admin list [--json]`, `admin delete <name>`, `admin dashboard`, with `[--server <origin>] [--secret-file <path>]` | Manage sessions. |

## MCP tools

| Tool | CLI counterpart |
| --- | --- |
| `validate_specs` | `validate` |
| `get_next_task` | progress and the first pending task that can start |
| `get_ready_tasks` | `ready` |
| `dispatch_plan` | `dispatch` |
| `claim_task` | `claim` |
| `get_qa_packet` | `qa-packet` |
| `record_qa` | `record-qa` |
| `record_usage` | `record-usage` |
| `complete_task` | `complete` |
| `release_task` | `release` |
| `open_dashboard` | opens the local dashboard |
| `session_connect` | browser form to create or join (`action`: `create`, `join`, `status`) |
| `session_create`, `session_join` | `session create`, `session join` |
| `session_plan` | `session plan` |
| `session_progress` | `session progress` |

The last three rows appear once the server has seen a linked project. They work when called by name.

## Configuration

`init` creates `.hypercoop/config.toml`. Unknown keys are rejected.

| Key | Default | Meaning |
| --- | --- | --- |
| `schema_version` | `1` | Must be `1`. |
| `mode` | `auto` | `auto` or `strict`. |
| `max_parallel` | `6` | Legacy ceiling, above 0. |
| `max_qa_retries` | `3` | Failed reviews before escalation, above 0. |
| `worktree_dir` | `.hypercoop/worktrees` | Relative path for worktrees, without `..`. |
| `impl_max_parallel` | `3` | Parallel implementation workers, 1 to 4. Your computer can [lower it](/hyperai/docs/coop/workflows/#dispatch). Before 2.1.0 the default was `4`, and existing files keep it. |
| `research_max_parallel` | `12` | Research workers, 1 to 16. |
| `dispatch_priority` | `balanced` | `balanced`, `time` or `quota`. |
| `client_concurrency_limit` | unset | Your client's agent limit, at least 1. |
| `integration_test_cmd` | unset | Test command for the merge check. Uses `cmd` syntax on Windows. |
| `[dashboard] auto_open` | `true` | Accepted, with no effect. |

### Role settings

Roles are `architect`, `qa-auditor`, `worker`, `product-analyst` and `researcher`. Clients are `claude`, `codex` and `opencode`.

```toml
[roles.worker.claude]
model = "sonnet"
effort = "medium"

[roles.worker.codex]
model = "gpt-6.1-terra"
effort = "medium"

[roles.worker.opencode]
model = "anthropic/claude-sonnet-5-6"
effort = "medium"
```

Both fields are optional. `effort` is `low`, `medium`, `high`, `xhigh` or `max`. Claude Code and Codex CLI model names have 1 to 64 letters, digits, `.`, `-` or `_`; OpenCode uses `provider/model`, up to 96 characters. An invalid value anywhere in the file stops the commands that read it, such as `validate`, `ready`, `status` and `init`. Run project `init` to apply changes; global `init` ignores them.

Without settings, profiles for Claude Code and OpenCode start with Opus for `architect`, Haiku for `researcher` and Sonnet for the rest, all at `medium`, and the lead can change them per task. OpenCode writes them as `anthropic/claude-opus-5-6`, `anthropic/claude-haiku-5-5` and `anthropic/claude-sonnet-5-6`. Codex CLI profiles name no model or effort, because Codex applies the profile over the spawn request: a `[roles.<id>.codex]` entry pins it. Codex then uses `agents.default_subagent_model` from its own config, shown by `hypercoop doctor --target codex`, or the session model. That setting is a default for all Codex subagents, not only Hypercoop's, so Hypercoop never writes it. Profiles from older releases may still pin effort; `hypercoop init --target codex --force` replaces them, along with your other edits to Hypercoop files. In OpenCode, `effort` becomes the model variant (`model#effort`) and is ignored without `model`.

## Environment variables

| Variable | Effect |
| --- | --- |
| `HYPERCOOP_VERSION` | Installer: a `v*` release tag. Default: latest. |
| `HYPERCOOP_INSTALL_DIR` | Installer and Linux `update`: destination directory. |
| `HYPERCOOP_SKIP_SETUP` | Installer: install the binary only. |
| `HYPERCOOP_REPO` | Installer: `owner/repo` to download from. |
| `HYPERCOOP_HOME` | Home directory used for global setup. |
| `HYPERCOOP_BROWSER` | The only browser program to try. |
| `XDG_CONFIG_HOME` | Base of `<config>/hypercoop/`. Default: `~/.config`. |

## Files

| Client | Project files | MCP configuration |
| --- | --- | --- |
| Codex CLI | `AGENTS.md`, `.agents/rules/`, `.agents/skills/`, `.codex/agents/` | `.codex/config.toml`; global: `~/.codex/config.toml` |
| Claude Code | `CLAUDE.md`, `.claude/rules/`, `.claude/skills/`, `.claude/agents/`, `.claude/settings.json` | `.mcp.json`; global: `~/.claude/skills/hypercoop/`, or `~/.claude.json` |
| Antigravity | `AGENTS.md`, `.agents/rules/`, `.agents/skills/`, `.agents/agents/` | `~/.gemini/config/mcp_config.json` |
| OpenCode | `AGENTS.md`, `.agents/rules/`, `.agents/skills/`, `.opencode/agents/` | `opencode.jsonc` or `opencode.json` |

Under `.hypercoop/`, `interview/` holds interview notes, `artifacts/` research results, `worktrees/` task worktrees, `handoff/` wave notes and `local/` personal files.
