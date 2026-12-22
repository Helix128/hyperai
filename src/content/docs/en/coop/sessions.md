---
title: Team sessions
description: Join a team session, reserve tasks, report progress and follow the team.
order: 12
group: Guides
---
In a team session, people in separate clones reserve tasks and see each other's progress. It is optional. To run the server or create a session, see [Host a team session](/hyperai/docs/coop/hosting/).

```sh
hypercoop session join --server https://<your-server> --name <session-name> --owner Alice
```

## What you need

- Your own clone with an `origin` remote for the same repository.
- Valid contracts that match the session, in `auto` mode.
- The server address, session name and invitation key from the host. Invitations expire after 24 hours.

The server stores the plan (task descriptions, dependencies, files and criteria text), claims and progress. Code, tests and provider credentials stay on your machine.

## Join

Ask your agent:

> Join a session on https://coop.example.org for this project.

The agent opens a local form in your browser. Check the project and the server address, and cancel if the address is unfamiliar. The form grants no lasting trust to that server. Then enter the session name, your name and the invitation key. Never paste the key in chat. The form lasts three minutes. Keep the agent running on the machine with your browser. If you cancel the form or it expires, ask the agent to start again.

Or run the command above in a terminal and type the key at the hidden prompt. After joining, your browser opens on the dashboard; `--no-browser` skips that. If no browser starts, the link is printed. Without a terminal, and always on Windows, pass `--secret-file <path>`, or the command fails. Your member credential is stored in your user configuration, outside the repository.

Check the link:

```sh
hypercoop ready
```

## Work on a task

```sh
hypercoop claim T001
hypercoop release T001
```

These commands and the matching MCP tools now use the session. A team claim reserves the task but creates no worktree or branch: create your branch and share it through Git as usual. If the server is unreachable, the command fails and nothing is claimed locally.

## Report progress

```sh
hypercoop session progress T001 --subtasks 0,1 --note "validation in review"
hypercoop session progress T002 --percent 40
```

Only the holder of a claim can report. `--subtasks` takes the finished subtasks counted from 0 and replaces the earlier list. `--percent` works only for tasks without subtasks. Notes are at most 140 characters. Progress is cleared when the claim is released, revoked or completed, and when a plan revision changes the subtasks. The dashboard labels these figures as self-reported.

## Follow the work

```sh
hypercoop session open
hypercoop session dashboard
```

`session open` signs you in with a single-use link. `session dashboard` prints your credential, so run it yourself and keep it private. Sign-in lasts 12 hours.

The team dashboard adds the member list, the plan revision history and live updates to the [local views](/hyperai/docs/coop/dashboard/). Live updates reach up to four tabs per member; opening another closes the oldest connection. The Team view shows each member's client, load and completed count. As a member you only read it. The host also gets [member controls](/hyperai/docs/coop/hosting/#manage-members). Claims and completions go through the CLI or MCP.

If it does not open, `session open` prints `reason: not_linked` (join first) or `server_unreachable` (ask whoever runs the server).

## Change the plan

Any member can revise the shared plan. Edit `docs/TASKS.md` and the other contracts, then:

```sh
hypercoop session plan check
hypercoop session plan push
```

`check` lists what would change and writes nothing. `push` applies the whole revision or rejects it. It rejects a plan that:

- has a dependency cycle or more than 200 tasks;
- has a task with more than 20 subtasks;
- removes a task that others depend on;
- changes an integrated task, or marks `[x]` a task the server has not integrated;
- removes a claimed task or changes its scope or dependencies;
- overlaps the files of another active claim;
- is identical to the live plan, is based on an old revision or belongs to another repository.

Only the host can add `--release-claims` to release the affected claims.

From chat, the `session_plan` tool asks you to approve the push in your client's own dialog. The server keeps a history of the last 50 revisions. While your checkout differs from the live plan, `hypercoop ready` prints a notice, and `claim`, `release`, `session progress` and `session complete` fail and name the live revision. Pull the new contracts first.

## Finish a task

After review, the host merges your branch into `main` and records it:

```sh
hypercoop session complete T001 --commit <integrated-sha> --integration-ref refs/heads/main --qa-passed
```

The command checks that the commit is reachable from that ref. `--qa-passed` is a declaration that the review passed. Dependent tasks unlock only after this record. If you lose the connection after merging, record the commit when it returns.

## Private files and trusted servers

The `session_create` and `session_join` tools take a `secret_file` path, like `--secret-file`. For automation, save the invitation key in `<config>/hypercoop/invitation` and pass nothing else; `<config>` is `$XDG_CONFIG_HOME` or `~/.config`, and `%USERPROFILE%\.config` on Windows. With no secret file, these tools return the terminal command for you to run. The secret file must be a regular file that you own, readable only by you (mode 600), up to 4096 bytes. Hypercoop refuses anything else and never prints its content. On Windows, the file must be owned by you or Administrators, and only you, SYSTEM and Administrators may have access; the same applies to the folder where Hypercoop stores credentials. Links, reparse points and volumes without access control lists are refused. Each check takes a few seconds.

Before Hypercoop sends a secret file to a server on another machine, trust that server once:

```sh
hypercoop session trust https://<your-server>
```

If the server is not trusted yet and your client supports dialogs, `session_create` and `session_join` ask you to approve that exact address instead. Only an explicit accept adds it, and you have 120 seconds, during which Hypercoop rejects other requests. Loopback addresses are always trusted. The list is `<config>/hypercoop/trusted-servers`, one origin per line with `#` comments; one malformed line makes Hypercoop refuse the whole file. It can be up to 64 KiB. See [Security](/hyperai/docs/coop/security/) for what this protects.

## Leave

```sh
hypercoop session leave
```

This removes the local link only. Release your claims first, or ask the host to free them.
