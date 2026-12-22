---
title: Hypercompact
description: Shorten what your coding agent reads from commands and recover the exact original when it needs it.
order: 1
group: Start
---

Hypercompact shortens repetitive tool output before your coding agent reads it, and keeps the exact original on your disk. The agent, or you, can recover any omitted line without running the command again.

```sh
hypercomp show 0123456789ab --lines 2:249
```

It works with Claude Code, Codex CLI, Antigravity and OpenCode. The command is `hypercomp`.

## What the agent reads

A test run prints 250 passing tests and one failure, and exits with status 1. The command ran through `hypercomp exec`, so the exit line comes last. This is an illustrative view with a made-up recovery ID.

```text
tests/test_calc.py::test_regular_000 PASSED
[hypercompact: omitted 248 passing test lines (original lines 2-249); recover: hypercomp show 0123456789ab --lines 2:249]
tests/test_calc.py::test_regular_249 PASSED
FAILED tests/test_calc.py::test_vip_discount_exact - AssertionError: expected 80 got 100
[hypercompact: exit=1]
```

The failure stays. The passing lines are on disk, so they still describe that run after you change the code.

## How it works

1. A hook or plugin in your client hands the command or its output to `hypercomp`.
2. If the output qualifies and the shorter view saves enough, `hypercomp` saves the original in your user's local state.
3. The agent reads the shorter view, which contains the command that recovers the omitted lines.
4. Output that does not qualify reaches the agent unchanged.

The exact limits are in [what gets shortened](/hyperai/docs/compact/usage/). Shortening runs on your machine. The [security page](/hyperai/docs/compact/security/) lists the cases where data leaves it.

## Where to go next

| You want to | Page |
| --- | --- |
| Install it and set up your clients | [Install](/hyperai/docs/compact/install/) |
| Recover output and check savings | [Daily use](/hyperai/docs/compact/usage/) |
| Know what changes in your client | [Claude Code](/hyperai/docs/compact/clients/claude/), [Codex CLI](/hyperai/docs/compact/clients/codex/), [OpenCode](/hyperai/docs/compact/clients/opencode/), [Antigravity](/hyperai/docs/compact/clients/antigravity/) |
| Look up a command or flag | [Command reference](/hyperai/docs/compact/reference/hooks-cli/) |
| Fix a problem | [Troubleshooting](/hyperai/docs/compact/troubleshooting/) |

Hypercompact works on its own. To plan and review the changes your agent makes, see [Hypercoop](/hyperai/docs/coop/). The source is at [github.com/Helix128/hypercompact](https://github.com/Helix128/hypercompact) under GPL-3.0.
