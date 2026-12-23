---
title: Command reference
description: Every hypercomp command and flag, the skills server, the session hint and the environment variables.
order: 20
group: Reference
---

Look up what each `hypercomp` command takes. The same commands work for all four clients.

```sh
hypercomp status --json
```

## Commands

| Command | Purpose |
| --- | --- |
| `install`, `uninstall` | Add or remove the setup for a client. |
| `status`, `doctor` | Show what is installed and where state is kept. |
| `show`, `search`, `around`, `facts` | Recover and inspect saved originals. |
| `stats`, `sessions` | Counters and recorded sessions. |
| `skills` | Search and load skills; run the MCP server. |
| `update`, `version` | Update, or print the version (`-v`, `--version`). |
| `claude`, `codex`, `agy`, `opencode` | Start a client or run the commands above for it. |
| `proxy` | [Codex API relay](/hyperai/docs/compact/reference/proxy/). |

The integrations call `handle` and `exec`. `hooks` is an alias kept for compatibility: `hypercomp hooks status` is the same as `hypercomp status`.

With no arguments, or with `all`, `uninstall` removes every client and the binary, as described in [install](/hyperai/docs/compact/install/).

## Setup and status

```text
hypercomp install [claude|codex|agy|opencode|all] [--scope user|project] [--dir PATH] [--mode observe|compact] [--skill] [--tui] [--in-settings]
hypercomp uninstall [claude|codex|agy|opencode|all] [--scope user|project] [--dir PATH] [-y|--yes] [--purge]
hypercomp status [--scope user|project] [--dir PATH] [--json]
hypercomp doctor [--json]
hypercomp stats [--session ID] [--agent AGENT] [--dir PATH]
hypercomp sessions [--agent AGENT] [--dir PATH] [--json]
```

| Flag | Meaning |
| --- | --- |
| `--scope` | `user` (default) or `project`. |
| `--dir PATH` | Work on another directory. |
| `--mode` | `compact` (default) shortens. `observe` only counts. Without it, an existing setup keeps its mode. |
| `--in-settings` | In Claude Code, use the settings files instead of the plugin folder. |
| `--skill` | Also install the response skill. |
| `--tui` | Open the install menu. |
| `-y`, `--yes` | Skip the confirmation when uninstalling everything. |
| `--purge` | When uninstalling everything, also delete saved originals and statistics. |
| `--json` | Machine-readable output. |
| `--agent` | `claude`, `codex`, `agy` or `opencode`. |

## Recovery and search

```text
hypercomp show <REF_ID> [--lines FIRST:LAST] [--session ID] [--agent AGENT] [--dir PATH]
hypercomp facts <REF_ID> [--dir PATH] [--session ID] [--agent AGENT]
hypercomp search <REF_ID> [--dir PATH] [--regex|--related] [--kind diagnostics|paths|symbols] [--limit N] [--after LINE] [--] [QUERY]
hypercomp around <REF_ID> [--dir PATH] [--context N] [search options] [--] [QUERY]
```

- `search` matches literal, case-sensitive text. `--regex` uses RE2. `--related` ranks lines by the words of a question. `--kind` without a query lists likely lines of that kind. It guesses from the text of each line, so to find an exact identifier or an unusual format, search for it literally or with `--regex`.
- `around` adds 2 lines on each side; `--context` takes 0 to 20.
- A page holds up to 10 matches (`--limit` 1 to 50) and 8 KiB of text. Pass the returned `next_after` to `--after` for more.
- A line range too big for a page is reported with its bounds; read it with `show --lines`.
- Put `--` before a query that starts with a dash.

## The skills server

Setup registers `hypercompact-skills`, an MCP server with `skill_search` and `skill_open`. It loads only the parts of a skill the agent asks for.

```text
hypercomp skills <sync|list|search|tree|open> [--roots CSV] [--db PATH] [--json]
hypercomp skills mcp [--roots CSV] [--db PATH] [--evidence-workspace DIR]
hypercomp skills vault [--roots CSV] [--keep CSV] [--vault-dir PATH] [--dry-run]
hypercomp skills unvault [--vault-dir PATH]
```

By default it reads `.claude/skills`, `.agents/skills`, `.gemini/skills` and `skills` in the project, and `.claude/skills`, `.agents/skills`, `.gemini/skills` and `.gemini/config/skills` in your home. `search` takes `--limit` (default 5); `open` takes `--nodes` and `--max-tokens`.

`skills vault` **moves** skill directories out of those places into `~/.hypercompact/skills-vault`, so clients no longer list them and the server still finds them. Run it with `--dry-run` first. `skills unvault` moves them back.

With `--evidence-workspace`, the server also offers a read-only `artifact_evidence` tool for that project. It reads the originals saved by hooks and plugins; for relay output, use `hypercomp codex show`, `search`, `around` or `facts`. Pass the recovery ID as `ref`, with optional `query`, `regex`, `related`, `kind`, `context` or `after`.

```sh
hypercomp skills mcp --evidence-workspace /absolute/path/to/project
```

## The session hint

At session start the agent is told how to recover output and to use `skill_search` and `skill_open` for skills, including ones you name, instead of the client's own skill list or reading `SKILL.md`. Claude Code and Codex CLI agents are also asked to lead with the result and keep replies concise.

## Environment variables

| Variable | Effect |
| --- | --- |
| `HC_HOOKS_STATE_DIR` | Where saved originals go. Absolute path. |
| `HC_CODEX_STATE_DIR` | The same for the relay. Absolute path. |
| `XDG_STATE_HOME` | Base of the default state path. |
| `HC_ROUTER` | `1` turns on the experimental router, like `--router`. |
| `HC_AI_FALLBACK` | `1` allows the [Haiku fallback](/hyperai/docs/compact/usage/). |
| `HYPERCOMP_SKILLS_DB` | Skill index file. Default `hypercompact/skills-index.json` in your user cache directory. |
| `HYPERCOMP_SKILLS_VAULT` | Skills vault directory. |
| `HYPERCOMPACT_VERSION`, `HYPERCOMPACT_INSTALL_DIR`, `HYPERCOMPACT_BASE_URL` | Defaults for `update`, as in [install](/hyperai/docs/compact/install/). |
| `HYPERCOMPACT_RELEASES_API_URL` | Releases API used by `update`. |

## Update

```text
hypercomp update [--version TAG | channel stable|nightly] [--dir PATH] [--dry-run]
```

`--version` and `channel` cannot be combined.
