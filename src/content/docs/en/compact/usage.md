---
title: Daily use
description: See what gets shortened, recover omitted output and check how much you saved.
order: 3
group: Start
---

Once your client is set up, shortening happens on its own. Use these commands to recover omitted lines and to see what was saved.

```sh
hypercomp show 0123456789ab --lines 2:249
```

## What gets shortened

Typical cases are repetitive build output, passing tests (every failure and stack trace stays), search results and JSON. When a test run fails, the names of the tests that passed are left out so the failures are easy to find. Output qualifies when all of these hold:

- It is valid UTF-8 and between 4 KiB and 1 MiB.
- The shorter view is at least 512 bytes and 20% smaller.
- The command is allowed.

A shell command is left alone when it:

- spans several lines, uses a heredoc, ends with `&`, is longer than 4,096 bytes or mentions `hypercomp`;
- is interactive, such as `vim`, `less`, `top`, `ssh` or `sudo`, or uses `eval`, `exec` or `source`;
- reads files (`cat`, `head`, `tail`, `sed`, `nl`, `bat`, `xxd`, `hexdump`, `base64`), except that a final `| head` or `| tail` with only a line or byte count is fine, as in `npm test 2>&1 | tail -50`;
- shows differences (`diff`, `git diff`, `git show`, `git apply`, `git format-patch`);
- is a test or build run with raw output flags such as `--nocapture`, `--verbose` or `-vv`.

A successful command whose effect stays on disk, such as `npm install`, `cargo build` or `git commit`, shrinks to a status line, its warnings, errors and final line. This applies in every client to a single command: with a pipe, a chain, a redirect, `$`, or a `-v`, `-vv`, `--verbose`, `-n` or `--dry-run` flag, the command does not get this view. The one exception is a final `2>&1` on a command the hook runs directly, such as `npm install 2>&1` or `cargo build 2>&1` in Claude Code, Codex CLI and Antigravity. When a command fails, the view keeps the failures and says `[hypercompact: exit=N]`.

## Recover the original output

Each shortened view carries a 12-character recovery ID. Run these from the same repository; all worktrees of one repository share their saved originals. Outside Git, use the same directory.

```sh
hypercomp show 0123456789ab
hypercomp show 0123456789ab --lines 2:41
```

`--lines FIRST:LAST` counts from 1 and includes both ends. You can type any unique prefix of at least 8 characters.

To look inside a large original without printing it all:

```sh
hypercomp facts 0123456789ab
hypercomp search 0123456789ab "FAILED"
hypercomp around 0123456789ab --context 2 "FAILED"
```

These print JSON. `facts` gives sizes and line counts, `search` returns matching lines and `around` adds the lines near each match. All their options are in the [command reference](/hyperai/docs/compact/reference/hooks-cli/).

Saved originals are temporary. See [how long they are kept](/hyperai/docs/compact/security/).

## See what you saved

```sh
hypercomp stats
hypercomp stats --agent claude
hypercomp sessions
```

`stats` prints JSON. `eligible_stdout_bytes` is what the commands printed and `presented_stdout_bytes` is what the agent read. `sessions` shows the same per session.

## Measure before you change anything

```sh
hypercomp install claude --mode observe
```

In `observe` mode Hypercompact counts eligible output and the agent reads it unchanged. The default mode is `compact`.

## Optional features

Both are off by default.

- **Experimental router.** Set `HC_ROUTER=1` to try additional shorter views and keep one only if it preserves paths, numbers, errors and similar details. Otherwise the output stays as it was.
- **Haiku fallback.** With the router on, in `compact` mode, `HC_AI_FALLBACK=1` plus `ANTHROPIC_API_KEY` sends eligible output that could not be shortened locally to Anthropic (`claude-haiku-5-5`) for a summary. The original stays recoverable. This sends your tool output off your machine.

The [response skill](/hyperai/docs/compact/install/) works on the other side: it asks the agent to write shorter replies.
