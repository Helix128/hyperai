---
title: Hooks CLI
description: Commands, flags, hook surfaces, state paths and environment variables of the hypercomp hooks CLI.
order: 20
group: Reference
---

`hypercomp hooks` installs and manages the integrations for Claude Code, Codex CLI, Antigravity and OpenCode. Every `hooks` verb is also available at the top level, for example `hypercomp status` and `hypercomp hooks status` are the same command.

## Top-level commands

| Command | Purpose |
| --- | --- |
| `install`, `uninstall` | Add or remove integrations. |
| `status`, `doctor` | Installation status and client/state checks. |
| `show`, `search`, `around`, `facts` | Recover and inspect saved originals. |
| `stats`, `sessions` | Counters and recorded sessions. |
| `skills` | Skill index, search, loader, vault and MCP stdio server (`sync`, `list`, `search`, `tree`, `open`, `mcp`, `vault`, `unvault`). |
| `update` | Update from GitHub Releases. |
| `claude`, `codex`, `agy`, `opencode` | Launch a client or manage its integration. |
| `proxy` | Codex relay subcommands. See [relay reference](/hyperai/docs/compact/reference/proxy/). |
| `version` | Print the version (`-v`, `--version`). |

`handle` and `exec` are internal plumbing called by hooks.

## Hook commands

```text
hypercomp install [claude|codex|agy|opencode|all] [--scope user|project] [--dir PATH] [--mode observe|compact] [--skill] [--tui]
hypercomp uninstall <claude|codex|agy|opencode|all> [--scope user|project] [--dir PATH]
hypercomp status [--scope user|project] [--dir PATH] [--json]
hypercomp doctor [--json]
hypercomp stats [--session ID] [--agent AGENT] [--dir PATH]
hypercomp sessions [--agent AGENT] [--dir PATH] [--json]
```

| Flag | Meaning |
| --- | --- |
| `--scope user\|project` | Write to the account config or to the current checkout. |
| `--dir PATH` | Target a different checkout. |
| `--mode observe\|compact` | `observe` records eligible output without changing it. Default is `compact`. |
| `--skill` | Also install the Hypercompact `SKILL.md` for the target agents. |
| `--tui` | Interactive installer. |
| `--json` | Machine-readable output. |
| `--agent` | One of `claude`, `codex`, `agy`, `opencode`. |

Install and uninstall change only Hypercompact's own entries and keep your existing hooks and settings.

## Supported hook surfaces

| Agent | Events and mechanisms | User / project config |
| --- | --- | --- |
| Claude Code (`claude`) | `SessionStart`, `PreToolUse` for `Bash`, `PostToolUse` (`Bash`, `Grep`, `Glob`, `WebFetch`, `WebSearch`, `mcp__*`), `PostToolUseFailure`, `PreCompact`, `PostCompact` | `~/.claude/settings.json` / `.claude/settings.json` |
| Codex CLI (`codex`) | `SessionStart`, `SubagentStart`, `PreToolUse`, `PreCompact`, `PostCompact` | `~/.codex/hooks.json` (or `$CODEX_HOME/hooks.json`) / `.codex/hooks.json` |
| Antigravity (`agy`) | `SessionStart`, `PreToolUse`, `PostInvocation` | `~/.gemini/config/plugins/hypercompact/` / `.agents/plugins/hypercompact/` |
| OpenCode (`opencode`) | tool `execute.after`, session `context`, session `compaction` | `~/.config/opencode/plugins/hypercompact.js` (or `$XDG_CONFIG_HOME/opencode/...`) / `.opencode/plugins/hypercompact.js` |

For OpenCode, install and uninstall refuse to touch a `hypercompact.js` that Hypercompact did not write.

## Recovery and evidence commands

```text
hypercomp show <REF_ID> [--lines FIRST:LAST] [--session ID] [--agent AGENT] [--dir PATH]
hypercomp facts <REF_ID> [--dir PATH] [--session ID] [--agent AGENT]
hypercomp search <REF_ID> [--dir PATH] [--regex|--related] [--kind diagnostics|paths|symbols] [--limit N] [--after LINE] [--] [QUERY]
hypercomp around <REF_ID> [--dir PATH] [--context N] [search options] [--] [QUERY]
```

- `show` returns the exact original, or an inclusive 1-based line range. `REF_ID` may be any unique prefix of at least 8 hex digits; older 32-hex IDs still work. An ambiguous prefix fails; pass more digits or `--session`.
- `facts` reports byte and line counts and heuristic evidence counts without source text.
- `search` finds exact original lines by literal query, or RE2 with `--regex`. `--related` ranks lines by the words of a natural-language question. `--kind` alone browses candidate evidence. Searches are case-sensitive; use `--` before a query that starts with a dash.
- `around` returns matches with their neighborhoods (two lines either side by default).

Results are JSON with 1-based line ranges. Each page returns up to 10 matches and up to 8 KiB of source text; pass the returned `next_after` as `--after` to continue. Heuristic classifiers index only candidate lines, so use literal or regex search for exact identifiers.

When `hypercomp exec` prints a folded view of a non-zero exit, it ends with `[hypercompact: exit=N]`; codes of 128 and above add `terminated by signal; output may be partial`.

## Evidence over MCP

```sh
hypercomp skills mcp --evidence-workspace /absolute/path/to/project
```

This adds a read-only `artifact_evidence` tool fixed to that workspace. The path may be relative and resolves against the server's working directory. Pass the recovery ID as `ref`; use `query`, `regex: true`, `kind`, `context` and `after` to mirror the CLI. Omit `query` and `kind` for artifact counts. It reads the hook store; relay artifacts are read through `hypercomp proxy`.

## Update

```text
hypercomp update [--version TAG | channel stable|nightly] [--dir PATH] [--dry-run]
```

## Local state

Run recovery commands from the same workspace. The hook store is `$HC_HOOKS_STATE_DIR` if set, otherwise `$XDG_STATE_HOME/hypercompact/hooks` (`~/.local/state/hypercompact/hooks` by default). State is scoped by agent and workspace. Directories use mode `0700`, files `0600`, and closed sessions expire after 24 hours.

## Environment variables

| Variable | Effect |
| --- | --- |
| `HC_HOOKS_STATE_DIR` | Hook state directory. |
| `XDG_STATE_HOME` | Base for the default state path. |
| `HC_ROUTER` | `1` enables the experimental cost-aware router. Same as `--router` on `handle` and `exec`. |
| `HC_AI_FALLBACK` | With `ANTHROPIC_API_KEY`, lets eligible literal output go to Anthropic in compact mode with the router on. |
| `HC_CODEX_STATE_DIR` | Relay state directory (absolute path). See [relay reference](/hyperai/docs/compact/reference/proxy/). |
| `CODEX_HOME` | Overrides the Codex user config directory. |
