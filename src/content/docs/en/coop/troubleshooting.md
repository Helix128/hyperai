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

**`malformed # BEGIN/END hypercompact-skills MCP markers`.** Setup stopped without writing. In `.codex/config.toml`, leave one `BEGIN` line followed by one `END` line, or neither, and run `setup` again.

## Contracts

**`empty section: Objective` and similar.** `init` creates empty contracts. Run discovery to fill them.

**`criterion AC-003 is not covered by any task`.** Add it to a task's `accepts:` or remove it.

**`request human approval with hypercoop approve`.** The project is in strict mode. Review the contracts and approve them yourself.

## Claims and reviews

**`overlaps files with active task T001`.** Finish or release that task, or pass `--allow-overlap` if you accept the conflict risk.

**`cannot record QA` or `cannot be claimed` with status `escalated`.** The task used all its attempts. Read the findings. With no commits or changes in its worktree, `hypercoop release T001` and claim it again. Otherwise only `release T001 --force` frees it, and that deletes the branch and uncommitted files. Save them on another branch first. Skip the first two lines if there is nothing to commit or the worktree folder is gone.

```sh
git -C .hypercoop/worktrees/T001 add -A
git -C .hypercoop/worktrees/T001 commit -m "Save unfinished work"
git branch saved/T001 hc/t001
hypercoop release T001 --force
hypercoop claim T001
git -C .hypercoop/worktrees/T001 merge saved/T001
```

**`release` fails with `branch ... is not fully merged`.** The task has commits that are not in `main`. The worktree folder is already removed, but the branch and claim remain. To discard the commits, run `hypercoop release T001 --force`. To keep them and continue, run `git worktree add .hypercoop/worktrees/T001 hc/t001`. If the task is `escalated`, follow the entry above instead.

## Merge

**`worktree has uncommitted changes; commit them before completing`.** Commit in the task worktree.

**`main repository has uncommitted changes to tracked files`.** Commit them, or run `git stash`, complete the task and run `git stash pop`, which can conflict if the task changed the same lines. Changes to `docs/TASKS.md`, `docs/LESSONS.md`, `.hypercoop/config.toml` and `.hypercoop/approval.toml` are allowed when the task did not change those files.

**`integration gate failed for T001`.** The test command failed on the merged result and `main` did not change. Fix it in the worktree, commit, have the fix reviewed and run `complete` again.

**`merge conflict completing T001`.** `main` did not change. In the task worktree, run `git merge main`, resolve and commit. Have the result reviewed, record it with `hypercoop record-qa T001 --result pass --summary '<summary>'` and run `hypercoop complete T001` again.

**`cannot record a pass for task T001: its worktree has uncommitted changes`.** Commit them in the task worktree and review the result.

**`branch hc/t001 has commits that are not merged`** or **`the task worktree has commits that are not merged`.** `release` kept everything. Run `hypercoop release T001 --force` only if you want to discard that work.

**`the task worktree is not on the tip of hc/t001`.** The worktree has another commit checked out, so `complete` stopped before merging. Put its commits on `hc/t001`, check that branch out in the worktree and have the result reviewed again if it changed.

## Team sessions

**`shared sessions require the repository to use auto mode`.** Run `hypercoop mode auto`.

**`the session credentials were rejected or expired` when joining.** The invitation [expired](/hyperai/docs/coop/sessions/#what-you-need) or was rotated. The host runs `hypercoop session rotate` in a terminal and sends you the new key.

**The server is not trusted.** Run `hypercoop session trust <origin>`.

**A secret file is refused.** Make it a regular file that you own with mode 600. On Windows, PowerShell constrained language mode blocks the check, and Hypercoop refuses the file.

**The dashboard does not open.** Run `hypercoop session dashboard` in a terminal and sign in by hand.

**Commands fail after an upgrade.** See [Upgrade](/hyperai/docs/coop/hosting/#upgrade).
