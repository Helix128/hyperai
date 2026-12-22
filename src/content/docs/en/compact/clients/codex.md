---
title: Codex CLI
description: Set up the Hypercompact hooks for Codex CLI, and use the relay for API-key sessions.
order: 11
group: Guides
---

Shorten what Codex CLI reads from shell commands. You need `hypercomp` [installed](/hyperai/docs/compact/install/).

## Set it up

```sh
hypercomp install codex
hypercomp status
```

Add `--scope project` or `--mode observe` as needed. For a project setup, check it with `hypercomp status --scope project`. Then open a new Codex session, because one that is already running does not load the hooks. If it shows a hook prompt, review it before you accept: the command should run your `hypercomp` with `handle codex`.

## What changes in your sessions

Codex hooks cannot rewrite output after a command runs, so the hook changes the command first. It runs through `hypercomp exec`, which saves the original and prints the shorter view. Exit status is preserved.

The hook also returns an `allow` decision with each command it rewrites. Read [what this means](/hyperai/docs/compact/security/) before using it with approvals.

If Codex's read-only sandbox blocks saving the original, you get the full output. On Windows, only simple commands are wrapped: no quotes, pipes, redirects, variables or `;` and `&`.

The hooks also give the agent and its subagents a [short hint](/hyperai/docs/compact/reference/hooks-cli/), and after context compaction give it the 8 most recent recovery IDs of the session and failed exit codes.

## Check that it works

```sh
hypercomp stats --agent codex
```

`changed_bash_events` above 0 means at least one output was shortened. Recover lines with `hypercomp show`, as in [daily use](/hyperai/docs/compact/usage/).

## Use an API key

If you run Codex with an API key, you can instead route one session through a local relay that records provider token usage and can shorten Cargo output.

```sh
hypercomp codex --profile api --mode observe -- exec "Run cargo test"
```

The relay has its own saved originals. See the [API relay reference](/hyperai/docs/compact/reference/proxy/).

Remove the hooks with `hypercomp uninstall codex`.
