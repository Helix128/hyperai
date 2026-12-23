---
title: Workflows
description: The interview, confirmation, task graph, dispatch, worktrees, review and merge check.
order: 10
group: Guides
---
Use this page to steer how your agent plans, builds and reviews work. You mostly talk to the agent; these commands show what it decided.

```sh
hypercoop validate
hypercoop dispatch
```

The behavior under "Before it builds" and the skills are instructions your client loads. `validate` does not check them. After an upgrade, run `hypercoop init` again.

## Before it builds

### Interview

When your request could give two different results, the agent asks first. It reads the code, asks up to four questions at a time with a recommended option, and continues until nothing is unclear. A request with one reasonable reading gets no questions. Names and other internal details are its own decision.

If you use a word with several meanings, such as "smoother" or "faster", the agent offers the precise options in plain words and recommends one.

Say "you decide the rest" to stop. The agent takes its recommended options and records them as assumptions in `.hypercoop/interview/<slug>.md`. Claude Code and OpenCode show the questions in a dialog; Codex CLI shows one in Plan mode and otherwise asks in chat.

The first discovery in a project also asks about budget, preferred models, project type and what would make the result excellent. The answers go to `.hypercoop/interview/project.md`. Edit or delete that file to change them.

### Confirmation

Before it edits, deletes, installs, sends or publishes anything, the agent restates what it will build, what it leaves alone and how it will check the result, then waits for your OK. One OK covers that request; a change of scope needs a new one. Questions and research run directly. Tell the agent to turn the confirmation off and it saves that in `.hypercoop/local/me.md`, a folder ignored by Git.

A small, safe change skips this: when the request is clear, touches a few lines in one place and is easy to undo, the agent makes it directly, without contracts, a worktree or a separate review. Anything about sign-in, payments, data, security, dependencies or releases always takes the full process.

Finished work ends with something to try and an offer to put it back. The agent undoes it with new commits, never by rewriting history.

When a choice depends on look or feel, the agent can offer three throwaway versions. They live in `.hypercoop/local/prototypes/` and are never merged.

### Explanations by area

The first time a request touches an area of your project, the agent asks whether it is new, familiar or well known to you. New areas get short explanations of terms and decisions, familiar ones only of unusual terms, and well-known ones none. No answer counts as familiar.

### Lessons

When you correct something likely to come up again, the lead agent (the one in your main conversation) adds a line to `docs/LESSONS.md`. Commit it so your team gets it. An uncommitted change to it does not block a merge or a research task.

### Glossary

`docs/glossary/` keeps the words your project uses, so you and every agent mean the same thing. `INDEX.md` has one line per term, and a term gets its own page only when it needs more. The agent proposes terms as part of its restatement and saves them after your OK. `hypercoop validate` warns about broken links and repeated terms, without blocking work.

## Plan the work

A task line in `docs/TASKS.md` has an ID, `depends:`, `accepts:` and usually `files:`:

```text
- [ ] T004: Check which limiter supports a test clock | depends: - | accepts: AC-001 | class: research
```

| Optional field | Meaning |
| --- | --- |
| `files:` | Paths the task may change. |
| `class: research` | Read-only investigation. |
| `milestone: app/auth` | Branch of the project's area tree. |
| `boost: 2` | Up to that many challenge rounds, 1 to 3. Implementation only. |
| `subtasks: a; b` | Up to 20 steps of at most 200 characters, without `\|`, used for progress in team sessions. |

Each task should deliver an outcome you can try, with the smallest set of files and its own check. Add a research task when an unknown can change a decision, and make other tasks depend on it only if they must wait. Keep tightly coupled changes under one owner.

`hypercoop validate` checks the dependencies, the criteria references and that every criterion has a task. In `auto` mode, the default, valid contracts proceed once you have confirmed the request. In `strict` mode a person must also run `hypercoop approve` after contracts change. Agents must not approve for you. Switch with `hypercoop mode strict` or `hypercoop mode auto`.

## Dispatch

```sh
hypercoop dispatch
hypercoop ready
```

`dispatch` recommends one worker plus a reviewer for small, dependent or unscoped work, and parallel waves when tasks touch separate files and that shortens the plan. It also lists research caps and model starting points. Your client may allow fewer agents than the plan.

Both commands measure your computer and say in one line what sets the limit: one worker for each 4 GB of available memory, and as many copies of your build folders as fit with 10 GB of disk left free. In WSL they read the Windows drive that holds the virtual disk. The configured limit and your client's limit also apply, and there is always at least one worker. `--impl-max`, or `ready --max`, replaces the measured and configured limits. Research is not limited by this.

In a client that runs subagents in the background, such as OpenCode, the lead starts a whole wave at once and waits for the completion notice.

## Worktrees and research

`hypercoop claim T001` creates a worktree on a branch `hc/t001`. A claim is refused when its files overlap an active claim, or when either task declares none. It warns you when another task worktree is open and your computer has no room for one more. A worktree costs a build, so small changes that do not touch each other go in one task.

A research task gets no worktree. Its worker writes findings to `.hypercoop/artifacts/<TASK_ID>.md`, and `complete` rejects the task if other files changed outside `.hypercoop/`. Time-box it and record the conclusion, sources, limits and next check.

## Review and merge

```mermaid
flowchart LR
    Spec["PRD + TASKS (validated)"] --> Disp["dispatch"]
    Disp --> Work["workers (one worktree each)"]
    Work --> QA["review: criteria + diff only"]
    QA -- "fail, up to max_qa_retries" --> Work
    QA -- "pass" --> Gate{"merge-tree + optional tests"}
    Gate -- "clean" --> Main["merge to main, check off task"]
    Gate -- "conflict or red" --> Work
```

`hypercoop qa-packet T001` gives the reviewer the criteria and test hints. Add the real diff or research file, the test command and its output, and use a clean context without the worker's conversation. Skipped or mocked checks need a reason in the PRD. If no independent reviewer is available, the task stays open.

`record-qa` records the verdict. On a failure, the lead resumes the same worker session with the findings, unless the review asked for a [step up](#model-and-effort). After `max_qa_retries` failures (default 3) the task is escalated to you, and independent tasks continue.

`hypercoop complete T001 --test-cmd 'cargo test'` checks the merge with `git merge-tree`, runs the command in a temporary worktree and only then updates `main`. In a Cargo project that worktree takes over the task's build cache, so dependencies are not compiled again. The programs you built are left out, so the tests run the merged code. Without `--test-cmd` or `integration_test_cmd`, no tests run.

At each wave boundary the lead writes `.hypercoop/handoff/wave-N.md` with what was done, decisions and risks. The next wave starts from it.

## Model and effort

The lead chooses a model and effort for each task and starts low: a small model for search and mechanical edits, a standard one for implementation and review, a strong one for contract review. It goes one step up only on evidence: `record-qa` returns `step_up: true` (on the second failed review, or earlier when one attempt is left), a verdict is disputed, or the task has a named risk such as a data migration. The next task starts low again. A saved `save` budget starts fully specified work on a small model; `best quality` starts implementation on a strong one.

```sh
hypercoop record-usage T001 --model sonnet --effort high --reason "second failed review"
hypercoop usage --task T001
```

To fix a model for a role, see [role settings](/hyperai/docs/coop/reference/cli-mcp/#role-settings).

## Challenge a change

With `boost: 2`, a second agent in a clean context tries to break the change and returns a test that reproduces the failure. It stops when a round finds nothing new or after two rounds.

## See the graph

`hypercoop graph --format tree` shows progress by area. `hypercoop graph --edges depends,files,ac,state` prints a Mermaid graph with dependencies, shared files, shared criteria and states. Only `depends:` decides the order. The [dashboard](/hyperai/docs/coop/dashboard/) shows the same graph.

## Skills

Ask for a skill by its full name.

| Skill | Use it to |
| --- | --- |
| `hypercoop-discovery` | Run the interview and write the contracts. Ask for grill mode to get one question at a time. |
| `hypercoop-grill-me` | Settle a design one question at a time. |
| `hypercoop-teamwork` | Take a feature from requirements through review. |
| `hypercoop-swarm` | Run a validated plan in parallel. |

> Use hypercoop-grill-me to challenge the design of our rate limit.

> Use hypercoop-swarm on the validated plan. Report what must wait.
