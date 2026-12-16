---
title: Claude Code
description: Register Hypercompact hooks for Claude Code, try them for one run, and recover compacted output.
order: 10
group: Clients
---

The default installer registers hooks for installed clients. If you skipped setup:

```sh
hypercomp hooks install claude
hypercomp hooks status
```

Add `--scope project` for one repository or `--mode observe` to measure without changing output. Open a new session and review any hook prompts.

User config is `~/.claude/settings.json`; project config is `.claude/settings.json`.

## What Claude sees

After a tool runs, the `PostToolUse` hook can replace eligible output with a shorter view. For Bash it changes the recognized `stdout` field and leaves stderr alone. It also handles supported `Grep`, `Glob`, `WebFetch`, `WebSearch` and `mcp__*` output. Claude Code keeps control of permissions and execution.

Before native compaction, `PreCompact` adds plain-text guidance to preserve your focus, decisions, constraints and test outcomes. When a session resumes after compaction, `SessionStart` can restore up to eight local recovery IDs and eight recorded non-zero shell exits. `PostCompact` only records the event.

See the [hook contract](/hyperai/docs/compact/reference/claude-hooks/).

## Try the hooks for one run

The launcher passes temporary settings through `--settings` without changing persistent configuration.

```sh
hypercomp claude --mode compact
hypercomp claude --mode observe
```

Plain `hypercomp claude` opens Claude Code as usual. Other launcher options: `--model MODEL`.

## Recover output

```sh
hypercomp show 0123456789ab
hypercomp show 0123456789ab --lines 2:41
hypercomp search 0123456789ab "FAILED"
hypercomp hooks stats --agent claude
```

State paths and permissions: [local state](/hyperai/docs/compact/reference/hooks-cli/#local-state).
