---
title: Antigravity
description: Install the Hypercompact plugin for the Antigravity CLI (agy).
order: 13
group: Clients
---

```sh
hypercomp install agy
```

Add `--scope project` for the current repository. `hypercomp hooks install agy` is equivalent.

| Scope | Plugin directory |
| --- | --- |
| User | `~/.gemini/config/plugins/hypercompact/` |
| Project | `.agents/plugins/hypercompact/` |

The plugin ships `plugin.json` and `hooks.json`.

## Hook behavior

| Event | Behavior |
| --- | --- |
| `SessionStart` | Injects a recovery hint through `injectSteps`. |
| `PreToolUse` | Wraps eligible `run_command` calls with `hypercomp exec` through `overwrite.CommandLine`, with `"decision": "ask"`. The client may prompt for approval; its permission prompts and sandbox rules stay in force. |
| `PostInvocation` | Reports bytes in an activity badge (`user_markdown`). |

If the client does not pick up the change, check the plugin directory above.

## Recover and measure

`hypercomp agy` launches the unmodified `agy` binary; `agy` must be on `PATH`. Utilities mirror the other clients:

```sh
hypercomp agy status
hypercomp agy show 0123456789ab --lines 2:41
hypercomp agy stats
hypercomp agy sessions
```

Remove with `hypercomp uninstall agy` (add `--scope project` for a project install).
