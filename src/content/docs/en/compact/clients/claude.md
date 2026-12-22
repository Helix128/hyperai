---
title: Claude Code
description: Set up Hypercompact for Claude Code, try it for one session and know what changes.
order: 10
group: Guides
---

Shorten what Claude Code reads from commands, searches, web pages and MCP tools. You need `hypercomp` [installed](/hyperai/docs/compact/install/).

## Set it up

```sh
hypercomp install claude
hypercomp status
```

Add `--scope project` for one repository, or `--mode observe` to measure without changing output. Then open a new session. If Claude Code shows a hook prompt, review it before you accept: the command should run your `hypercomp` with `handle claude`. In `hypercomp status`, the `claude` row shows `yes` under `INSTALLED` and `MCP`. For a project setup, use `hypercomp status --scope project`.

## Try it for one session

```sh
hypercomp claude --mode compact
```

This starts Claude Code with temporary hooks passed through `--settings` and changes no configuration file. `--mode observe` measures only. `--model MODEL` is passed through, as are any further arguments. Without `--mode`, `hypercomp claude` starts Claude Code as usual.

## What changes in your sessions

- Before a shell command runs, the hook rewrites it to run through `hypercomp exec`, so the command that runs is longer than the one the agent wrote. It keeps its exit status.
- After `Grep`, `Glob`, `WebFetch`, `WebSearch` and `mcp__*` tools, the hook can replace the result with a shorter view.
- At session start the agent receives a [short hint](/hyperai/docs/compact/reference/hooks-cli/) about recovery, skills and concise replies.
- Around Claude Code's own context compaction, the hooks ask the summary to keep your decisions and test results, and afterwards give the agent the 8 most recent recovery IDs of the session.

Claude Code still decides permissions and runs the commands. Every event is described in [Claude Code hook events](/hyperai/docs/compact/reference/claude-hooks/).

## Check that it works

Ask the agent to run a long test suite, then:

```sh
hypercomp stats --agent claude
```

`changed_bash_events` above 0 means at least one output was shortened. If it stays at 0, see [troubleshooting](/hyperai/docs/compact/troubleshooting/).

Remove the setup with `hypercomp uninstall claude`.
