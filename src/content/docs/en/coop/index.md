---
title: Hypercoop
description: Plan a feature with your coding agent, build it in isolated worktrees and merge it after review.
order: 1
group: Start
---
With Hypercoop you turn a feature request into tasks your coding agents can work on and a reviewer can check. You use it from Claude Code, Codex CLI, Antigravity or OpenCode through MCP, or you run the `hypercoop` CLI yourself.

```sh
hypercoop dispatch
hypercoop ready
```

These two commands show which tasks can start now and how many can run at once.

## How it works

1. Your agent asks what it cannot work out from your code, then writes three project files, the contracts: `docs/PRD.md` with numbered acceptance criteria, `docs/ARCHITECTURE.md` with interfaces, and `docs/TASKS.md` with a task graph.
2. Each implementation task is claimed in its own Git worktree.
3. A reviewer that has not seen the worker's conversation checks the diff against the acceptance criteria.
4. `hypercoop complete` checks the proposed merge, runs your test command if you give one, and updates `main`.

Your client starts the agents and controls their permissions. Hypercoop keeps the plan, the claims, the review input and the merge check. It never starts a client.

Everything works on one machine without a server. A [team session](/hyperai/docs/coop/sessions/) is optional.

Hypercoop is licensed GPL-3.0 and its source is on [GitHub](https://github.com/Helix128/hypercoop). It works on its own. If you also use [Hypercompact](/hyperai/docs/compact/), a review can carry the recovery ID of a saved original.

## Next step

[Install Hypercoop](/hyperai/docs/coop/install/).
