---
title: CLI and MCP reference
description: Commands, flags, MCP tools, environment variables and .hypercoop/config.toml keys.
order: 20
group: Reference
---
Run `hypercoop <command> --help` for the usage line of a command. `hypercoop --version` prints the version.

## Setup commands

| Command | Purpose |
| --- | --- |
| `hypercoop init --target <codex\|claude\|agy\|opencode\|all> [--mode <auto\|strict>] [--force] [--with-git-hook]` | Write rules, skills, agent profiles and `.hypercoop/config.toml` in the project. |
| `hypercoop init --global [--target <codex\|claude\|opencode\|all>] [--force]` | Install rules, skills and profiles for all projects. |
| `hypercoop setup [--target <codex\|claude\|agy\|opencode\|all>] [--local\|--global] [--optimize] [--dry-run] [--force]` | Register the MCP server with a client. |
| `hypercoop doctor [--target <codex\|claude\|agy\|opencode\|all>]` | Check registration and profiles. |
| `hypercoop status [--json]` | Report contract and profile state, including modified profiles. |
| `hypercoop update [--version <TAG>]` | Replace the binary with a release. |
| `hypercoop mcp` | Run the MCP server over stdio. Clients start it for you. |

The `all` target is Codex, Claude and Antigravity. OpenCode is opt-in.

## Dispatch and tasks

| Command | Purpose |
| --- | --- |
| `hypercoop validate [--strict]` | Validate PRD, architecture and task graph. Exit code 0 means the work can proceed. |
| `hypercoop approve [--by <name>]` | Human approval of the contracts in strict mode. |
| `hypercoop mode [<auto\|strict>]` | Show or set the workflow mode. |
| `hypercoop dispatch [--client <codex\|claude\|opencode\|agy>] [--client-limit <N>] [--priority <balanced\|time\|quota>] [--impl-max <N>] [--research-max <N>] [--json]` | Recommend a strategy and waves. |
| `hypercoop graph [--format mermaid] [--edges depends,files,ac,state]` | Print the task graph. Default edges: `depends`. |
| `hypercoop ready [--max <N>] [--json]` | List tasks whose dependencies are done. |
| `hypercoop claim <TASK_ID> [--owner <name>] [--no-worktree] [--allow-overlap] [--json]` | Claim a task and create its worktree on `hc/tXXX`. |
| `hypercoop release <TASK_ID> [--force] [--json]` | Release a claim. |
| `hypercoop qa-packet <TASK_ID> [--json]` | Build the review packet. |
| `hypercoop record-qa <TASK_ID> --result <pass\|fail> --summary <text> [--tests <cmd>] [--findings <text>] [--hc-ref <SPEC>]... [--json]` | Record a review verdict. |
| `hypercoop record-usage <TASK_ID> [--role] [--model] [--model-tier] [--effort] [--input-tokens N] [--output-tokens N] [--cache-read-tokens N] [--cache-creation-tokens N] [--usd F] [--quota F] [--json]` | Record measured usage. |
| `hypercoop usage [--task <TASK_ID>] [--json]` | Show recorded usage. |
| `hypercoop complete <TASK_ID> [--no-merge] [--skip-qa] [--test-cmd <CMD>] [--json]` | Run the merge gate and integrate. |
| `hypercoop ab-eval [--save] [--json]` | Record a blind two-order comparison. |
| `hypercoop ab-eval show <DECISION_ID> [--json]` | Show a saved decision. |

## Session and server commands

| Command | Purpose |
| --- | --- |
| `hypercoop serve [--listen <address>] [--db <path>] --admin-token-file <path>` | Run the shared-session server (Linux). |
| `hypercoop session create\|join --server <origin> --name <name> --owner <owner> [--secret-file <path>] [--no-browser]` | Create (Linux) or join a session. |
| `hypercoop session trust <origin>` | Add an HTTPS origin to the trusted list. |
| `hypercoop session leave\|rotate\|dashboard\|open` | Unlink, rotate the invitation, print dashboard credentials, or open the dashboard. |
| `hypercoop session revoke <MEMBER_ID>` | Revoke a member. |
| `hypercoop session plan check\|push [--release-claims] [--json]` | Preview or push a plan revision. |
| `hypercoop session progress <TASK_ID> [--subtasks 1,2] [--percent N] [--note TEXT] [--json]` | Report progress on a held task. |
| `hypercoop session complete <TASK_ID> --commit <SHA> --integration-ref <ref> --qa-passed` | Record an integrated commit. |
| `hypercoop admin list [--json]`, `admin delete <name>`, `admin dashboard`, each with `[--server <origin>] [--secret-file <path>]` | Server-owner commands (Linux). |

See [Shared sessions](/hyperai/docs/coop/sessions/) for behavior.

## MCP tools

Register the server with `hypercoop setup`. These tools are listed by `hypercoop mcp`:

| Tool | CLI counterpart |
| --- | --- |
| `validate_specs` | `validate` |
| `get_next_task` | next eligible task |
| `get_ready_tasks` | `ready` |
| `dispatch_plan` | `dispatch` |
| `evaluate_ab` | `ab-eval` |
| `claim_task` | `claim` |
| `get_qa_packet` | `qa-packet` |
| `record_qa` | `record-qa` |
| `record_usage` | `record-usage` |
| `complete_task` | `complete` |
| `release_task` | `release` |
| `session_create`, `session_join` | `session create`, `session join` |
| `session_connect` | local browser form for create or join (`action` is `create`, `join` or `status`) |
| `session_plan` | `session plan` |
| `session_progress` | `session progress` |
| `open_dashboard` | `session open` |

With a linked session, `get_ready_tasks`, `claim_task` and `release_task` use shared state.

## Configuration

`init` creates `.hypercoop/config.toml`. Unknown keys are rejected.

```toml
schema_version = 1
mode = "auto"
max_parallel = 6
max_qa_retries = 3
worktree_dir = ".hypercoop/worktrees"
impl_max_parallel = 4
research_max_parallel = 12
dispatch_priority = "balanced"
# client_concurrency_limit = 8
# integration_test_cmd = "cargo test"
```

| Key | Default | Meaning |
| --- | --- | --- |
| `schema_version` | `1` | Must be `1`. |
| `mode` | `auto` | `auto` or `strict`. |
| `max_parallel` | `6` | Legacy ceiling; must be above 0. |
| `max_qa_retries` | `3` | Failed reviews before escalation; must be above 0. |
| `worktree_dir` | `.hypercoop/worktrees` | Relative path for task worktrees; no `..`. |
| `impl_max_parallel` | `4` | Cap for parallel implementation workers, 1 to 4. |
| `research_max_parallel` | `12` | Cap for research workers, 1 to 16. |
| `dispatch_priority` | `balanced` | `balanced`, `time` or `quota`. |
| `client_concurrency_limit` | unset | Active client limit, at least 1. |
| `integration_test_cmd` | unset | Command run by the merge gate; must not be empty. |
| `[dashboard] auto_open` | `true` | Open the dashboard when `hypercoop mcp` starts in a linked project. |

### Role settings

Override model and effort per role and client. Roles are `architect`, `qa-auditor`, `worker`, `product-analyst` and `researcher`; clients are `claude`, `codex` and `opencode`. Both fields are optional. `effort` is `low`, `medium`, `high`, `xhigh` or `max`.

```toml
[roles.worker.claude]
model = "sonnet"
effort = "medium"

[roles.worker.opencode]
model = "anthropic/claude-sonnet-5-5"
effort = "medium"
```

Claude and Codex model names use 1 to 64 ASCII letters, digits, `.`, `-` or `_`. OpenCode models use `provider/model` with at most 96 characters. Invalid values make `init` and `status` fail without writing files. Run project `init` to apply changes. Global `init` ignores project choices.

## Environment variables

| Variable | Used by |
| --- | --- |
| `HYPERCOOP_VERSION`, `HYPERCOOP_INSTALL_DIR`, `HYPERCOOP_SKIP_SETUP` | `scripts/install.sh` |
| `HYPERCOOP_NO_BROWSER` | Skips opening the dashboard automatically. |
| `HYPERCOOP_BROWSER` | Sole browser launcher to try. |
| `XDG_CONFIG_HOME` | Location of `<config>/hypercoop/`; falls back to `~/.config`. |
