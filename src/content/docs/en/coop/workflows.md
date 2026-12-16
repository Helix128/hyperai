---
title: Workflows
description: Discovery, task graph, dispatch, worktrees, isolated review and the merge gate.
order: 3
group: Guides
---
This page follows one feature from request to merge. The agent skills below are instructions your client loads; they add no CLI subcommands. After upgrading, run `hypercoop init` again so your client gets them.

## Contracts

Discovery interviews you in short rounds and writes three files:

| File | Content |
| --- | --- |
| `docs/PRD.md` | Numbered acceptance criteria, `AC-001`, `AC-002`, and so on. |
| `docs/ARCHITECTURE.md` | Interfaces and boundaries. |
| `docs/TASKS.md` | One task per line, with dependencies and file scopes. |

A task line looks like this:

```text
- [ ] T001: Add token-bucket limiter | depends: - | accepts: AC-001 | files: src/limiter.rs
- [ ] T002: Wire limiter into middleware | depends: T001 | accepts: AC-002 | files: src/middleware.rs
- [ ] T003: Document limits in the API guide | depends: - | accepts: AC-003 | files: docs/api.md
- [ ] T004: Survey existing limiter crates | depends: - | accepts: AC-001 | class: research
```

Optional fields: `class: research` (read-only task), `milestone: <name>`, `boost: N` (1 to 3, not allowed on research tasks) and `subtasks:` (up to 20 texts separated by `;`).

Run `hypercoop validate` to check the graph and the criteria references. Use `hypercoop validate --strict` to apply strict-mode rules.

## Auto and strict mode

In `auto` mode (the default) valid contracts proceed immediately. In `strict` mode a human must run `hypercoop approve [--by <name>]` when contracts are missing approval or have changed. Agents must not approve on your behalf. Switch with `hypercoop mode strict` or `hypercoop mode auto`.

## Dispatch

```sh
hypercoop dispatch
hypercoop ready
```

`dispatch` classifies the pending tasks and recommends a strategy. Typical output:

```text
priority: balanced | tasks: 4/4 | critical_path: 2 | waves: 2
impl: strategy=parallel_waves, order=producer_to_consumer, cap=4, tasks=3, max_width=2, gain=1
impl_tiers: worker=standard, qa=standard, escalation=strong, worker_effort=medium, qa_effort=medium
research: cap=12, tasks=1, model_tier=cheapest_viable, effort=low, context=fresh_clean, no_heavy_fork=true
```

- Small, coupled or sequential implementation tasks, or tasks with empty `files:`, get one worker plus an isolated reviewer (`s_plus_v`).
- Disjoint-file waves with a real critical-path gain run in parallel (`parallel_waves`), in producer-to-consumer order, capped by `impl_max_parallel` (1 to 4).
- Research tasks run in fresh, clean contexts, capped by `research_max_parallel` (1 to 16).
- `--client`, `--client-limit`, `--priority`, `--impl-max` and `--research-max` adjust the plan; see the [CLI reference](/hyperai/docs/coop/reference/cli-mcp/#dispatch-and-tasks).

Your client may impose tighter limits than the plan recommends.

## Worktrees

```sh
hypercoop claim T001
```

Claiming an implementation task creates a Git worktree under `worktree_dir` (default `.hypercoop/worktrees`) on a branch named `hc/t001`. The worker edits only that worktree and commits there. `--no-worktree` claims without creating one, and `--allow-overlap` permits overlapping file scopes. `hypercoop release T001` gives a task back.

Research tasks use no worktree. Their worker writes findings to `.hypercoop/artifacts/<TASK_ID>.md`. At claim time Hypercoop snapshots the working tree outside `.hypercoop/`, and `complete` rejects the task if other files changed.

## Review

```mermaid
flowchart LR
    Spec["PRD + TASKS (validated)"] --> Disp["dispatch"]
    Disp --> Work["workers (one worktree each)"]
    Work --> QA["QA packet: criteria + diff only"]
    QA -- "fail, up to max_qa_retries" --> Work
    QA -- "pass" --> Gate{"git merge-tree + optional test cmd"}
    Gate -- "clean" --> Main["merge to main, check off task"]
    Gate -- "conflict or red" --> Work
```

```sh
hypercoop qa-packet T001
hypercoop record-qa T001 --result pass --summary "criteria met" --tests "cargo test"
```

The packet contains the acceptance criteria and test hints for the task. Give the reviewer the actual diff (or the research artifact) next to it, in a clean context that does not include the worker's conversation. The reviewer should have the exact test command and its real output; skipped, ignored or mocked checks need justification in the PRD.

`record-qa` takes `--result <pass|fail>`, `--summary`, and optional `--tests`, `--findings` and repeated `--hc-ref`. A failed review returns the task to the worker with the findings. After `max_qa_retries` failures (default 3) the task is escalated to you, while independent tasks continue.

## Merge gate

```sh
hypercoop complete T001 --test-cmd 'cargo test'
```

For worktree tasks, `complete` checks the proposed merge with `git merge-tree`. With `--test-cmd` (or `integration_test_cmd` in the config) it runs the command in a temporary worktree before updating `main`. Without a command the test step is skipped. On success it merges, removes the worktree and branch, and checks the task off in `docs/TASKS.md`. A merge conflict or failing test leaves `main` unchanged. `--no-merge` and `--skip-qa` are available for exceptional cases; see the [reference](/hyperai/docs/coop/reference/cli-mcp/#dispatch-and-tasks).

At each wave boundary the lead writes `.hypercoop/handoff/wave-N.md` (done, decisions, open risks, next wave). The next wave starts from that file.

## Skills

| Skill | Use |
| --- | --- |
| `discovery` | Interview and draft the contracts. Supports a grill mode that logs to `.hypercoop/interview/<slug>.md`. |
| `hypercoop-grill-me` | Settle one design decision at a time. |
| `hypercoop-teamwork` | Take a feature end to end with an independent reviewer. |
| `hypercoop-swarm` | Distribute an existing validated plan across workers. |

Ask for a skill by its full name:

> Use hypercoop-teamwork to implement account-level rate limits, test HTTP 429 responses and update the guide. Have a separate reviewer check the result.

Agent roles shipped with the skills: `architect`, `worker`, `qa-auditor`, `researcher` and `product-analyst`.

## Boost, graph and decisions

- **Boost.** Add `| boost: 2` to an implementation task for up to two challenge rounds. A challenger in a clean context returns an executable reproduction; stop when a round finds no new failing evidence. `boost_tasks` appears in `hypercoop dispatch --json`.
- **Graph.** `hypercoop graph --edges depends,files,ac,state` prints a Mermaid graph. The default is dependencies only.
- **A/B decisions.** `hypercoop ab-eval --save` records a comparison of two positions judged in both presentation orders. A verdict that flips becomes a tie.
- **Usage.** `hypercoop record-usage` stores measured tokens and cost; `hypercoop usage` and `hypercoop status` report totals.

## Background subagents

Some clients, such as OpenCode, run subagents in the background. The lead starts every worker of a wave in one batch, waits for the completion notice instead of polling, and resumes a failed task by continuing the same child session with the review findings. Worker roles deny starting further subagents.
