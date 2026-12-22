---
title: Troubleshooting
description: Fix common setup, contract, claim, merge and session problems.
order: 40
group: Help
---
Find the message you got and what to do about it. Start with:

```sh
hypercoop doctor --target all
hypercoop status
```

## Setup

**`hypercoop` is not found.** Add `$HOME/.local/bin` to your `PATH` and restart your client.

**`doctor` says `MCP: not registered or disabled`.** Run `hypercoop setup --target <client>` with `--local` or `--global`, then restart the client.

**`init` keeps a file you expected it to replace.** You edited it. Review it, then run `init --force`.

## Contracts

**`empty section: Objective` and similar.** `init` creates empty contracts. Run discovery to fill them.

**`criterion AC-003 is not covered by any task`.** Add it to a task's `accepts:` or remove it.

**`request human approval with hypercoop approve`.** The project is in strict mode. Review the contracts and approve them yourself.

## Claims and reviews

**`overlaps files with active task T001`.** Finish or release that task, or pass `--allow-overlap` if you accept the conflict risk.

**`cannot record QA ... in status 'escalated'`.** The task used all its attempts. Read the findings, then `hypercoop release T001` and claim it again.

**`release` fails with `branch ... is not fully merged`.** The task has commits that are not in `main`. The worktree folder is already removed, but the branch and claim remain. To discard the commits, run `hypercoop release T001 --force`. To keep them, run `git worktree add .hypercoop/worktrees/T001 hc/t001`.

## Merge

**`worktree has uncommitted changes; commit them before completing`.** Commit in the task worktree.

**`main repository has uncommitted changes to tracked files`.** Commit or stash them. Changes to `docs/TASKS.md`, `docs/LESSONS.md`, `.hypercoop/config.toml` and `.hypercoop/approval.toml` are allowed when the task did not change those files.

**`integration gate failed for T001`.** The test command failed on the merged result and `main` did not change. Fix it in the worktree, commit and run `complete` again.

**`merge conflict completing T001`.** `main` did not change. In the task worktree, run `git merge main`, resolve and commit. Hypercoop cannot record a new review in this state, so have the result reviewed, then run `hypercoop complete T001 --skip-qa --test-cmd '<your tests>'`.

## Team sessions

**`shared sessions require the repository to use auto mode`.** Run `hypercoop mode auto`.

**The invitation is rejected.** It expires after 24 hours or was rotated. Ask the host for a new one.

**The server is not trusted.** Run `hypercoop session trust <origin>`.

**A secret file is refused.** Make it a regular file that you own with mode 600. On Windows, PowerShell constrained language mode blocks the check, and Hypercoop refuses the file.

**The dashboard does not open.** Run `hypercoop session dashboard` in a terminal and sign in by hand.

**Commands fail after an upgrade.** The server and every member need the same release.
