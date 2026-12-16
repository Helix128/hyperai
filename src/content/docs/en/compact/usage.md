---
title: Daily usage
description: What Hypercompact compacts, how to recover omitted output with hypercomp show, and how to read counters.
order: 3
group: Start
---

After installation the client calls Hypercompact, so you rarely run it by hand. You and the agent use the recovery commands when you need omitted lines.

## What gets compacted

Hypercompact folds repetitive build logs, passing test runs (keeping every failure and stack trace), search results, JSON payloads and web navigation boilerplate.

It leaves non-test failures, diffs, file readers such as `cat` and `sed`, raw-output flags such as `--nocapture` and `--verbose`, and interactive commands untouched. A folded view must save at least 512 bytes and 20%, otherwise the original passes through.

Each compacted view carries a 12-hex recovery reference.

## Recover output

Run recovery commands from the same workspace.

```sh
hypercomp show 0123456789ab
hypercomp show 0123456789ab --lines 2:41
```

`--lines FIRST:LAST` is a 1-based inclusive range. The reference can be any unique prefix of at least 8 hex digits. An ambiguous prefix fails with an error; pass more digits or `--session`.

To inspect an artifact without printing all of it:

```sh
hypercomp facts 0123456789ab
hypercomp search 0123456789ab "FAILED"
hypercomp around 0123456789ab --context 2 "FAILED"
```

Results are JSON with 1-based line ranges. See the [hooks CLI reference](/hyperai/docs/compact/reference/hooks-cli/) for all options.

## Counters

```sh
hypercomp hooks stats
hypercomp hooks stats --agent claude
hypercomp hooks sessions
```

Counters include eligible events, changed events, and bytes before and after.

## Observe mode

`--mode observe` records eligible output and counters without changing what the model reads. The default mode is `compact`.

```sh
hypercomp install --mode observe
```

## Optional features

- Cost-aware router (experimental): set `HC_ROUTER=1`, or pass `--router` to `hypercomp handle` or `hypercomp exec`. Off by default.
- Haiku fallback: in compact mode with the router enabled, `HC_AI_FALLBACK=1` plus `ANTHROPIC_API_KEY` lets eligible output that stayed literal go to Anthropic. The default path stays local.
- Response skill: the repository ships a skill in `skills/hypercompact`. Copy it into `.agents/skills/` (Codex) or `.claude/skills/` (Claude Code) and ask the agent to use it.

## Check your setup

```sh
hypercomp hooks status
hypercomp hooks doctor
```

`doctor` checks that `claude`, `codex`, `agy` and `opencode` are available and reports the state directory.
