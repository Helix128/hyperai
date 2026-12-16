---
title: Architecture
description: "How Hypercoop is built: contracts, dispatch, worktrees, review, merge gate and shared sessions."
order: 30
group: Architecture
---
Hypercoop is a Rust binary that exposes one set of operations through two front ends: a CLI and an MCP server over stdio. Source is on [GitHub](https://github.com/Helix128/hypercoop).

## Principles

- Contracts are the source of truth: `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/TASKS.md`.
- Hypercoop does not run AI clients. The client starts agents; Hypercoop plans, tracks and gates.
- Git stays authoritative for code. State lives under `.hypercoop/`, and the server of a shared session stores coordination metadata only.

## Modules

| Path | Role |
| --- | --- |
| `src/main.rs`, `src/mcp.rs` | CLI and MCP front ends. |
| `src/specs.rs`, `src/contracts.rs` | Parse task lines, validate the graph, fingerprint contracts. |
| `src/dispatch.rs`, `src/graph.rs` | Strategy, waves and the task graph model. |
| `src/state.rs`, `src/worktree.rs` | Claims, QA records, worktrees on `hc/tXXX`, integration. |
| `src/config.rs`, `src/approval.rs` | `.hypercoop/config.toml` and strict-mode approval. |
| `src/blueprints.rs`, `src/emitters/` | Embedded skills and agent profiles, rendered per client. |
| `src/setup.rs`, `src/doctor.rs`, `src/update.rs` | Client registration, checks, self-update. |
| `src/session_store.rs`, `src/session_server.rs`, `src/session_client.rs` | Shared sessions: state, HTTP server, client binding. |
| `src/dashboard/` | Framework-free HTML, CSS and JavaScript embedded in the binary. |

## Contract-driven flow

Discovery produces the three contracts; `validate` checks that task dependencies, file scopes and `AC-XXX` references are consistent. Strict mode adds a human approval step. Contract hashing normalizes line endings and ignores checkbox marks, so integrating a task does not invalidate a session binding.

## Dispatch

`dispatch` computes the critical path and the widest set of tasks with disjoint `files:`. It selects either one worker plus a reviewer or parallel waves in producer-to-consumer order, bounded by `impl_max_parallel`. Research tasks use a separate, higher cap, cheaper models and fresh contexts. Config entries override the plan's advice.

## Worktrees and claims

`claim` records a reservation and creates a worktree under `worktree_dir` on branch `hc/tXXX`. Overlapping file scopes between active claims are refused unless `--allow-overlap` is passed. Research claims take a working-tree snapshot, and `complete` rejects the task if files outside `.hypercoop/` changed.

## Review and merge gate

The QA packet contains the criteria, the test hints and, for boosted tasks, the challenge plan. The reviewer sees no worker trace. A pass is recorded with `record-qa`; failures return the findings to the worker until `max_qa_retries` is reached, then the task is escalated.

`complete` predicts the merge with `git merge-tree`, runs the optional test command in a temporary worktree, and only then updates `main`. Local integration snapshots both commit IDs under a lock and rechecks the task ref before updating the checkout.

## Shared sessions

`hypercoop serve` runs a single-instance HTTP server with SQLite storage on loopback; HTTPS is provided by a tunnel in front of it. A session has a unique name, a normalized repository identity and a validated task snapshot. Members are host or participant, each with their own credential. Only digests of random secrets are stored. Claims and completions are transactions, and a claim returns a conflict if another machine holds the task.

Merge authority stays in Git: the host integrates locally, then records the commit with `session complete --qa-passed`. The dashboard authenticates with an `HttpOnly`, `SameSite=Strict` cookie obtained by login or a single-use 60 second ticket carried in the URL fragment. The admin dashboard is a separate surface with its own ticket kind and CSRF token. See [Shared sessions](/hyperai/docs/coop/sessions/) for operation.

## Platforms

Linux (amd64 and arm64, glibc 2.35 or newer) is the full platform. Windows 11 on amd64 is a client platform; server and admin commands refuse to run there. macOS is unsupported.

## Next

- [Workflows](/hyperai/docs/coop/workflows/)
- [CLI and MCP reference](/hyperai/docs/coop/reference/cli-mcp/)
