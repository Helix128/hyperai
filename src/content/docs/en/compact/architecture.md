---
title: Architecture
description: Package layout, dependency rules and request flow of Hypercompact hooks and the Codex relay.
order: 30
group: Architecture
---

Hypercompact is one binary, `hypercomp`, with two entry points that share the same compaction and session rules:

- Hooks: the client calls `hypercomp` whenever it emits a lifecycle event.
- Relay: for Codex API-key sessions, `hypercomp proxy` compacts eligible output inside the outgoing Responses API request.

Filesystem, agent protocols and HTTP live in adapters at the edge. The core does no I/O.

## Package layout

| Layer | Package | Role |
| --- | --- | --- |
| Domain | `internal/domain/compact` | Folds recognized output into deterministic, reversible views; versioned `codec/v1/*` codecs, protected invariants, cost policy, replay. |
| | `internal/domain/evidence` | Searches verified originals and builds bounded line-range views. |
| | `internal/domain/policy` | Decides which commands may be compacted or wrapped. |
| | `internal/domain/session` | Session identity, state, projection decisions, history, statistics. |
| | `internal/domain/skills` | Skill definitions served to agents. |
| | `internal/domain/trajectory` | Capacity pressure planning and checkpoints. |
| Application | `internal/application/hooks` | Command wrapping, output projection, events, recovery lookup, statistics. |
| | `internal/application/proxy` | Request and response handling through codec and store interfaces. |
| | `internal/application/update` | Resolves a release, verifies SHA-256, validates the bundle. |
| Adapters | `internal/adapters/storage/fs` | Persists session data. |
| | `internal/adapters/protocol/{claude,codex,agy,opencode}` | Parse each hook format and shape its response. |
| | `internal/adapters/protocol/responses` | Inspects and patches Responses API JSON. |
| | `internal/adapters/protocol/mcp` | MCP server for `hypercompact-skills` and `artifact_evidence`. |
| | `internal/adapters/{runner,installer,release,httpproxy,hookenv}` | Command execution, hook installation, release access, local HTTP relay, session lookup. |
| | `internal/adapters/cli/*` | Dispatcher, hooks, proxy and evidence commands. |
| Entry point | `cmd/hypercomp` | Composition root. |

Domain packages import only other domain packages. Application packages import from the domain and application layers. An import test (`internal/arch_test.go`) enforces both rules and rejects direct imports of `os`, `os/exec`, `syscall` and `net/http` in those layers.

## Claude Code PostToolUse

For a successful Bash result:

1. Claude Code sends the event and tool output to the Claude protocol adapter.
2. The adapter asks `domain/policy` whether the command is eligible.
3. The adapter calls `application/hooks` to project the output.
4. The session store produces a reversible compacted view and saves the original.
5. The adapter returns the view as `updatedToolOutput`.

Other recognized tools take the same projection path once their output has been extracted.

## Codex and Antigravity PreToolUse wrapper

These clients cannot rewrite output after the tool runs. The adapter checks the event, and `application/hooks` plans the command with `domain/policy`. If the command is eligible, the adapter returns an updated command that runs through `hypercomp exec`. The runner executes it, captures output, projects eligible output, persists the decision and prints either the compacted or the original output. Ineligible commands get a neutral response.

## Relay

The local relay authenticates the client, asks the application coordinator to validate and prepare the request JSON, forwards it upstream, then records the response.

1. Codex sends `POST /v1/responses` with the local bearer token.
2. The relay validates host, token, route and body size (limit 64 MiB).
3. The coordinator verifies stored state and the Responses codec patches only the selected output strings.
4. An invalid request or inconsistent session returns a JSON error (bad request or conflict). Otherwise the relay forwards with the upstream API key and streams the response back.
5. The coordinator records calls, boundaries and statistics.

In compact mode, losing the transformed state returns a conflict rather than sending different bytes. The store keeps the session JSON format stable, recovery checks saved views against the original, and relay replay preserves every byte outside the projected fields.

## Router

When `--router` or `HC_ROUTER=1` is set, `CostPolicy` selects among versioned `codec/v1/*` candidates and `VerifyProtectedInvariants` must pass, otherwise the output stays literal. It is off by default. Unknown future codec versions fail closed on replay.

Source: [ARCHITECTURE.md](https://github.com/Helix128/hypercompact/blob/main/ARCHITECTURE.md).
