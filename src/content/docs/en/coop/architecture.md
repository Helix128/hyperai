---
title: How it works
description: How Hypercoop is built, from contracts and dispatch to the merge check and team sessions.
order: 30
group: Background
---
Read this to understand what Hypercoop stores, what it decides and what stays with your client and Git. Hypercoop is one Rust binary with two front ends, a CLI and an MCP server over stdio.

```sh
hypercoop status
```

## Principles

- The contracts are the source of truth for the work.
- Hypercoop plans, tracks and checks. Your client starts the agents.
- Git stays in charge of code. Local state lives under `.hypercoop/`.

## Contracts and dispatch

`validate` checks task dependencies, file scopes and criteria references. The hash used for approval and sessions ignores line endings and checkbox marks, so completing a task does not invalidate it. `dispatch` computes the critical path and the widest set of tasks with separate files.

## Worktrees and claims

A claim records a reservation under `.hypercoop/` and creates a worktree on a branch. It adds Hypercoop's state folders to `.git/info/exclude`. For research tasks it snapshots the working tree, so later changes are detected.

## Merge check

`complete` predicts the merge with `git merge-tree`, runs the test command in a temporary worktree and confirms that neither `main` nor the task branch moved. Only then does it merge the tested commit.

## Team sessions

`hypercoop serve` is an HTTP server with SQLite storage on loopback; a tunnel provides HTTPS. A session holds a repository identity and a validated plan. Each member has their own credential, and the server stores only digests of secrets. A second claim on a held task returns a conflict. Merges happen in the host's clone, and `session complete` records the commit.

## Source layout

| Path | Role |
| --- | --- |
| `src/main.rs`, `src/mcp.rs` | CLI and MCP front ends |
| `src/specs.rs`, `src/contracts.rs` | Task lines and contract validation |
| `src/dispatch.rs`, `src/graph.rs` | Strategy and task graph |
| `src/state.rs`, `src/worktree.rs` | Claims, reviews, merges |
| `src/blueprints.rs`, `src/emitters/` | Skills and profiles per client |
| `src/session_*.rs` | Team sessions |
| `src/local_board.rs`, `src/dashboard/` | Dashboards |

The repository's [ARCHITECTURE.md](https://github.com/Helix128/hypercoop/blob/main/ARCHITECTURE.md) goes further for contributors.
