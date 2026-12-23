---
title: Claude Code
description: Set up Hypercompact for Claude Code, try it for one session and know what changes.
order: 10
group: Guides
---

Shorten what Claude Code reads from commands, searches and MCP tools. You need `hypercomp` [installed](/hyperai/docs/compact/install/).

## Set it up

```sh
hypercomp install claude
hypercomp status
```

Add `--scope project` for one repository, or `--mode observe` to measure without changing output. For your user, this writes one plugin folder, `~/.claude/skills/hypercompact/`, and leaves your settings files alone when Claude Code [can load it](/hyperai/docs/compact/install/#what-setup-writes). Then open a new session. If Claude Code shows a hook prompt, review it before you accept: the command should run your `hypercomp` with `handle claude`. In `hypercomp status`, the `claude` row shows `yes` under `INSTALLED` and `MCP`. For a project setup, use `hypercomp status --scope project`.

## Try it for one session

```sh
hypercomp claude --mode compact
```

This starts Claude Code with temporary hooks passed through `--settings` and changes no configuration file. `--mode observe` measures only. `--model MODEL` is passed through, as are any further arguments. Without `--mode`, `hypercomp claude` starts Claude Code as usual.

## What changes in your sessions

- Before a shell command runs, the hook rewrites it to run through `hypercomp exec`, so the command that runs is longer than the one the agent wrote. It keeps its exit status.
- After `Grep`, `Glob` and `mcp__*` tools, the hook can replace the result with a shorter view. It does so only for an agent that has already used the shell in that session, because recovering the original needs it. Web pages and web searches stay whole.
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

## Permission rules for the MCP tools

With the plugin folder, the MCP tools are named `mcp__plugin_hypercompact_hypercompact-skills__<tool>` instead of `mcp__hypercompact-skills__<tool>`. If a permission rule or hook of yours uses the old name, the install tells you the new one. It does not change your rule.
