---
title: Codex CLI
description: Register Hypercompact hooks for Codex CLI and optionally route API-key sessions through the loopback relay.
order: 11
group: Clients
---

```sh
hypercomp hooks install codex
hypercomp hooks status
```

Add `--scope project` or `--mode observe` as needed. User config is `~/.codex/hooks.json` (or `$CODEX_HOME/hooks.json` when set); project config is `.codex/hooks.json`. Open a new session and review any hook prompts.

## How the hook works

Codex hooks cannot rewrite a shell tool's output after it runs. Instead, the `PreToolUse` hook wraps eligible shell commands with `hypercomp exec`. The wrapper runs the command, saves the original output, and returns a shorter view when the savings threshold is met. If Codex's read-only sandbox blocks the save, it prints the literal output.

The wrapper preserves the exit status and records non-zero exits when local state is writable. After compaction, `SessionStart` with `source: compact` can restore up to eight recovery IDs and eight recorded exits from the same session.

```sh
hypercomp show 0123456789ab
hypercomp hooks stats --agent codex
```

## Optional API relay

For API-key sessions, `hypercomp codex --profile api` starts a loopback relay and points Codex at it for that session. Set `OPENAI_API_KEY`, or pass `--api-key-env VAR`.

Record eligible output and provider usage without changing the request:

```sh
hypercomp codex --profile api --mode observe -- exec "Run cargo test"
```

Shorten successful `cargo build`, `cargo check` and `cargo test` output in the request:

```sh
hypercomp codex --profile api --mode compact -- exec "Run cargo test"
```

Plain `hypercomp codex` launches Codex natively. Hooks and the relay keep separate artifact stores. For relay sessions, use the `SESSION_ID` printed to stderr when the relay starts:

```sh
hypercomp codex show ID --session SESSION_ID
hypercomp codex stats --session SESSION_ID
```

Details: [relay reference](/hyperai/docs/compact/reference/proxy/).
