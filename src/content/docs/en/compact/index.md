---
title: Hypercompact
description: Overview of Hypercompact, a command-line tool that shortens repetitive tool output for coding agents and keeps the original recoverable.
order: 1
group: Start
---

Hypercompact (`hypercomp`) shortens repetitive tool output for Claude Code, Codex CLI, Antigravity and OpenCode. It saves the exact original on disk, so the agent can recover any omitted line with `hypercomp show`, even after the code has changed.

It works on its own. You can also pair it with Hypercoop; neither tool requires the other.

## How it works

1. The client runs a tool and calls `hypercomp` through a hook or plugin.
2. If the output is eligible and the shorter view saves at least 512 bytes and 20%, Hypercompact writes the original to local state (mode `0600`).
3. The agent reads the shorter view, which ends in a recovery pointer such as `hypercomp show 0123456789ab --lines 2:249`.
4. When the agent needs the omitted lines, it runs the pointer. The output is verified against the saved original.

If the output is not eligible or does not save enough, the original passes through unchanged.

## Illustrative example

A test suite prints 250 passes and one failure. This is an illustrative view, not a measurement.

```text
tests/test_calc.py::test_regular_000 PASSED
[hypercompact: omitted 248 passing test lines (original lines 2-249); recover: hypercomp show 0123456789ab --lines 2:249]
tests/test_calc.py::test_regular_249 PASSED
FAILED tests/test_calc.py::test_vip_discount_exact - AssertionError: expected 80 got 100
```

## Where to go next

| Page | Content |
| --- | --- |
| [Install](/hyperai/docs/compact/install/) | Release installer, scoped setup, Windows, updates, build from source |
| [Usage](/hyperai/docs/compact/usage/) | What gets compacted, recovery commands, counters |
| [Claude Code](/hyperai/docs/compact/clients/claude/) | Hooks and one-run launcher |
| [Codex CLI](/hyperai/docs/compact/clients/codex/) | Command wrapper and optional API relay |
| [OpenCode](/hyperai/docs/compact/clients/opencode/) | Server plugin |
| [Antigravity](/hyperai/docs/compact/clients/antigravity/) | Plugin hooks |
| [Hooks CLI](/hyperai/docs/compact/reference/hooks-cli/) | Commands, flags, state paths |
| [Architecture](/hyperai/docs/compact/architecture/) | Package layout and data flow |
| [Benchmarks](/hyperai/docs/compact/benchmarks/) | Local recovery benchmark and its scope |

Source: [github.com/Helix128/hypercompact](https://github.com/Helix128/hypercompact). Licensed GPL-3.0.
