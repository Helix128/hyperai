---
title: Claude Code hook events
description: What hypercomp does on each Claude Code lifecycle event.
order: 22
group: Reference
---

Use this page to know exactly what Hypercompact does inside a Claude Code session. Claude Code calls one command for every event:

```sh
hypercomp handle claude --mode compact
```

## Events

| Event | What happens |
| --- | --- |
| `SessionStart` | Adds the [session hint](/hyperai/docs/compact/reference/hooks-cli/). After compaction it adds only the 8 most recently recorded recovery IDs of the session and recorded failed exit codes. |
| `PreToolUse` (`Bash`) | Rewrites an allowed foreground command to run through `hypercomp exec`. |
| `PostToolUse` (`Bash`) | Shortens `stdout` of an allowed command that was not rewritten. `stderr` and other fields stay. A non-zero exit code adds a `[hypercompact: exit=N]` line first; from 128 up, that line also says `terminated by signal; output may be partial`. |
| `PostToolUse` (`Grep`, `Glob`, `mcp__*`) | Shortens the text result in the same shape, if the same agent has already made a `Bash` call in the session. The main conversation and each subagent count separately. |
| `PostToolUseFailure` | Records the failure and, for `Bash`, the exit code. No command or output text is stored. |
| `PreCompact` | Asks the summary to keep your goal, decisions, constraints, files, next steps and test results. Any focus you give the compaction takes priority. |
| `PostCompact` | Records the event. |

The `--settings` launcher uses the same events, with `SessionStart` only after compaction.

## What passes through unchanged

Results of `WebFetch` and `WebSearch` always stay whole. The hook answers `{}` for unknown or malformed events, events without a session ID, and events from another directory. Background and interrupted calls and unfamiliar result shapes are left alone. Which commands and outputs qualify is in [what gets shortened](/hyperai/docs/compact/usage/).
