---
title: Antigravity
description: Install the Hypercompact plugin for the Antigravity CLI and know what it asks you to approve.
order: 13
group: Guides
---

Shorten what Antigravity reads from shell commands. You need `hypercomp` [installed](/hyperai/docs/compact/install/) and, to check it, the `agy` command on `PATH`.

## Set it up

```sh
hypercomp install agy
hypercomp status
```

Add `--scope project` for the current repository. The plugin directory is `~/.gemini/config/plugins/hypercompact/` for your user and `.agents/plugins/hypercompact/` for a project. Start a new session. For a project setup, check it with `hypercomp status --scope project`.

## What changes in your sessions

- Eligible `run_command` calls are rewritten to run through `hypercomp exec`.
- The hook answers `ask` for every `run_command` call, rewritten or not, so the client may prompt you to approve commands. Its sandbox and permission rules stay in force.
- Background (daemon) commands and commands that bypass the sandbox are not rewritten.
- The agent receives a note about recovery and skills, and you see an activity badge with the bytes saved.

## Check that it works

```sh
hypercomp agy stats
hypercomp agy sessions
hypercomp agy show 0123456789ab --lines 2:41
```

After the agent runs a command with long output, `changed_bash_events` above 0 means at least one output was shortened. If it stays at 0, see [troubleshooting](/hyperai/docs/compact/troubleshooting/).

`hypercomp agy` alone starts the unmodified `agy`. If the client does not pick up the plugin, check the directory above.

## Remove it

```sh
hypercomp uninstall agy
```

Add `--scope project` for a project install. Files you added to the plugin directory are kept.
