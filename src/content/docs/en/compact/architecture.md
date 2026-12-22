---
title: How it works
description: Follow a tool result from the client to the shorter view, and see how the code is organized.
order: 30
group: Background
---

Understand where Hypercompact acts so you can predict what your agent reads. One binary, `hypercomp`, serves every client.

```sh
hypercomp doctor
```

## Three ways in

| Path | Clients | When output is shortened |
| --- | --- | --- |
| Command wrapper (`hypercomp exec`) | Claude Code, Codex CLI, Antigravity | As the command finishes |
| Result hook or plugin | Claude Code, OpenCode | After the tool returns |
| [API relay](/hyperai/docs/compact/reference/proxy/) | Codex CLI with an API key | In the outgoing request |

## What happens to one output

```mermaid
flowchart TD
    In["Tool output"] --> Gate{"Allowed and large enough?"}
    Gate -- "No" --> Keep["Unchanged"]
    Gate -- "Yes" --> Fit{"Saves 512 B and 20%?"}
    Fit -- "No" --> Keep
    Fit -- "Yes" --> Save["Save original"]
    Save --> View["Shorter view with recovery ID"]
```

The original is saved before the agent sees the view. If it cannot be saved, the hooks print the original. Views are deterministic, so recovery can check them against the saved original, and a repeated call gets the same bytes. An identical passing test report later in a session can point to the earlier one.

The view depends on the output: repeated progress lines keep the first and last, passing tests are grouped by name, uniform JSON arrays share their column names, search hits are grouped, and `ls -la`, `ps aux` and `kubectl get pods` listings keep the unusual rows.

With `HC_ROUTER=1`, more candidates compete and one is used only if it keeps paths, numbers, errors and exit codes. It is off by default.

A saved original on your disk is not a provider cache hit. Rewriting earlier turns can break the provider's prompt cache, which is why views stay fixed once shown.

## Code layout

| Directory | Holds |
| --- | --- |
| `cmd/hypercomp` | The program's entry point |
| `internal/domain` | Shortening, search, command policy and session rules, with no input or output |
| `internal/application` | Hook, relay and update use cases |
| `internal/adapters` | Client formats, storage, installer, network and command line |

An import test keeps the domain and application layers free of file, process and network access. Contributor details are in the repository's [ARCHITECTURE.md](https://github.com/Helix128/hypercompact/blob/main/ARCHITECTURE.md).
