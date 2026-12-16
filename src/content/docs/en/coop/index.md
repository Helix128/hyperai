---
title: Hypercoop
description: Contract-driven task planning, isolated worktrees and reviewed merges for coding agents, over MCP or the CLI.
order: 1
group: Start
---
Hypercoop turns a feature request into acceptance criteria, a task graph, isolated Git worktrees and a review packet. It checks the proposed merge before updating `main`. You use it from Claude Code, Codex CLI, Antigravity or OpenCode through MCP, or run the `hypercoop` CLI directly. It is licensed GPL-3.0 and the source is on [GitHub](https://github.com/Helix128/hypercoop).

Hypercoop does not start AI clients. Your client launches the workers and controls their permissions. Hypercoop supplies the plan, the claims, the review input and the merge gate.

## How it works

1. **Contracts.** Discovery writes three files in the project: `docs/PRD.md` with numbered acceptance criteria (`AC-001`, `AC-002`, ...), `docs/ARCHITECTURE.md` with interfaces and boundaries, and `docs/TASKS.md` with a task graph.
2. **Dispatch.** `hypercoop dispatch` and `hypercoop ready` read the graph and recommend what can run in parallel and in which order.
3. **Worktrees.** Each claimed implementation task gets its own Git worktree on a branch named `hc/tXXX` (for example `hc/t001`).
4. **Review.** `hypercoop qa-packet` builds a packet with the criteria, the diff and test hints. A reviewer in a clean context records a verdict.
5. **Merge gate.** `hypercoop complete` checks the proposed merge with `git merge-tree`, optionally runs your test command, and then updates `main`.

See [Workflows](/hyperai/docs/coop/workflows/) for each step in detail.

## Modes

| Mode | Behaviour |
| --- | --- |
| `auto` | Default. Valid contracts proceed without a human approval step. |
| `strict` | A human must run `hypercoop approve` after contracts change. |

Check or change the mode with `hypercoop mode [auto|strict]`. The mode is stored as `mode` in `.hypercoop/config.toml`; see the [reference](/hyperai/docs/coop/reference/cli-mcp/#configuration).

## Where to go next

- [Install](/hyperai/docs/coop/install/): installer, per-project setup, client files.
- [Workflows](/hyperai/docs/coop/workflows/): discovery, dispatch, review and integration.
- [Shared sessions](/hyperai/docs/coop/sessions/): team claims and a dashboard.
- [CLI and MCP reference](/hyperai/docs/coop/reference/cli-mcp/).
- [Architecture](/hyperai/docs/coop/architecture/).

Hypercoop works on its own. If you also use [Hypercompact](/hyperai/docs/compact/), a reviewer can attach a Hypercompact recovery reference to a review with `--hc-ref`. Neither tool requires the other.
