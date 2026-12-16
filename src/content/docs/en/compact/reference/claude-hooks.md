---
title: Claude Code hook contract
description: Event-by-event behavior of hypercomp handle claude, and the eligibility rules for shell commands.
order: 22
group: Reference
---

Claude Code calls `hypercomp handle claude` for its lifecycle events. A regular session loads the configuration written by `hypercomp hooks install claude`; the one-run launcher passes a smaller set through `--settings`. See the [Claude Code guide](/hyperai/docs/compact/clients/claude/).

## Event contract

| Event | Behavior |
| --- | --- |
| `SessionStart` | On ordinary startup, adds a recovery hint. On `source: compact`, restores up to eight local recovery IDs and eight recorded non-zero shell exits when available. |
| `PreToolUse` for `Bash` | Rewrites an eligible foreground command through `updatedInput.command` so output goes through `hypercomp exec`. Persistent-effect commands stay unwrapped so `PostToolUse` sees the command and exit code. |
| `PostToolUse` for `Bash` | May replace the `stdout` field of an eligible foreground command and keeps stderr and other fields. When `exitCode` is present and non-zero, the folded view starts with `[hypercompact: exit=N]`; codes of 128 and above add `terminated by signal; output may be partial`. |
| `PostToolUse` for `Grep`, `Glob`, `WebFetch`, `WebSearch`, `mcp__*` | Extracts supported text, compacts it if the view meets the thresholds, and returns it in the matching recognized shape. |
| `PostToolUseFailure` | Records the failure and captures a reported `Exit code N` for `Bash`. Restored context omits commands, error text and output. |
| `PreCompact` | Records the event and emits plain-text guidance to keep focus, decisions, constraints and test outcomes. |
| `PostCompact` | Records the event and returns `{}`. |

For malformed or unsupported events the handler returns `{}`. It needs a session ID and a matching working directory before it touches session state. Claude Code keeps control of permissions, execution, authentication and its own compaction.

## Eligibility and safety

Shell output is considered only for foreground calls whose command passes the command policy. The policy rejects:

- multiline commands, heredocs and background jobs;
- interactive tools, file readers and diff commands;
- commands that mention `hypercomp`.

Background calls, interrupted calls and unfamiliar response shapes pass through unchanged. Output stays literal if it falls outside the byte range, contains invalid UTF-8 or does not save enough. Passing-suite grouping and repeat references require a complete green report and empty separate stderr.

A successful persistent-effect command (dependency installs, builds, `git add`, `commit`, `fetch`, `pull`, `push` and similar) folds to one status line plus a recovery pointer, keeping diagnostic and exit-status lines and the final summary. This applies only when `exitCode` is present and 0 and the view keeps every protected invariant; otherwise the regular fold applies.

Every compacted view carries a 12-hex recovery reference. `hypercomp show` verifies and returns the original.
