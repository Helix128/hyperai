---
title: Your first feature
description: Take one feature from request to merge with Hypercoop.
order: 3
group: Start
---
Follow this page to plan a rate limit with your agent, build it and merge it after review. You need [Hypercoop installed](/hyperai/docs/coop/install/) and a Git repository with at least one commit. The feature is illustrative.

## Ask for the feature

Open your client in the project and type:

> Use hypercoop-discovery to plan a rate limit for our API. Allow 60 requests per minute per account. Return HTTP 429 on the next request. Include tests and API documentation.

The agent reads the code, asks about what is still open and restates what it will build. Answer, then give your OK.

## Read the plan

The agent writes the three contracts. `docs/TASKS.md` looks like this:

```text
- [ ] T001: Add the limiter and return HTTP 429 | depends: - | accepts: AC-001 | files: src/limiter.rs
- [ ] T002: Wire the limiter into middleware | depends: T001 | accepts: AC-002 | files: src/middleware.rs
- [ ] T003: Document the limits | depends: - | accepts: AC-003 | files: docs/api.md
```

Check the plan and commit it. Each worktree starts from your last commit.

```sh
hypercoop validate
hypercoop dispatch
hypercoop ready
git add docs
git commit -m "Plan the API rate limit"
```

`validate` prints `Contracts are valid (auto mode).`, and `ready` lists T001 and T003. T002 waits for T001.

## Build and review

Your agent runs these steps through MCP. To run one by hand:

```sh
hypercoop claim T001
```

This creates the worktree `.hypercoop/worktrees/T001` on the branch `hc/t001`. The worker edits and commits there. A reviewer then gets the criteria, the real diff and the test output:

```sh
hypercoop qa-packet T001
hypercoop record-qa T001 --result pass --summary "criteria met" --tests "cargo test"
```

## Merge

```sh
hypercoop complete T001 --test-cmd 'cargo test'
```

Use your project's test command. It runs on the merged result before `main` changes.

## Check that it worked

`complete` prints the merge commit and the tasks that became ready, here T002. It removes the worktree and branch and marks T001 as done in `docs/TASKS.md`. Commit that change.

```sh
hypercoop status
```

If a step fails, see [Troubleshooting](/hyperai/docs/coop/troubleshooting/). [Workflows](/hyperai/docs/coop/workflows/) explains each step.
